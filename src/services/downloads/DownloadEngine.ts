import {
  audioUrlForFileName,
  getPageAudioFiles,
  getPageFileCount,
  isValidPage,
  pageOfAudioFile,
} from '../../audio/quranAudioIndex';
import { DiskIndex } from './DiskIndex';
import { DownloadedPagesRecord } from './downloadedPagesRecord';
import { mapLimit } from './mapLimit';
import { DownloadFs, KeyValueStore, Listener } from './types';

// ---------------------------------------------------------------------------
// Public types

/**
 * - idle: nothing to do
 * - running: downloading
 * - paused: the user paused; queued work waits for resume
 * - offline: downloads keep failing for network reasons; retried with backoff
 * - diskFull: not enough free space; waits for the user to resume
 */
export type EngineStatus =
  | 'idle'
  | 'running'
  | 'paused'
  | 'offline'
  | 'diskFull';

export type JobKind =
  | 'page'
  | 'sura'
  | 'juz'
  | 'all'
  | 'retry'
  | 'restored'
  | 'reader';

export type JobInfo = { kind: JobKind; id?: number };

export type DownloadNotice =
  | {
      id: number;
      kind: 'completed';
      job: JobInfo;
      pagesDone: number;
      pagesFailed: number;
    }
  | { id: number; kind: 'diskFull' };

/** Outcome of ensureFile, for the reader to decide whether to play. */
export type EnsureResult = 'ok' | 'offline' | 'diskFull' | 'unavailable';

export type SessionStats = {
  pagesTotal: number;
  pagesDone: number;
  pagesFailed: number;
  filesTotal: number;
  filesDone: number;
  filesFailed: number;
  /** Bytes of files completed in this session. */
  bytes: number;
};

export type DownloadSnapshot = {
  status: EngineStatus;
  hasWork: boolean;
  /** Page being downloaded now (the oldest active page). */
  currentPage: number | null;
  /** Pages waiting their turn (stable reference until the queue changes). */
  queuedPages: ReadonlySet<number>;
  /** Pages downloading now -> percent of their files on disk. */
  activePages: ReadonlyMap<number, number>;
  failedPages: readonly number[];
  session: SessionStats;
  /** Bytes of this session, including files still in flight. */
  sessionBytes: number;
  /** Files settled / files total, 0..1. */
  progress: number;
  /** Bytes per second, averaged over the last few seconds. */
  speedBps: number;
  /** Approximate seconds left, or null while unknown. */
  etaSeconds: number | null;
  notice: DownloadNotice | null;
  /** Set while a delete is running. */
  deleting: { done: number; total: number } | null;
};

export type DownloadEngineOptions = {
  fs: DownloadFs;
  diskIndex: DiskIndex;
  storage: KeyValueStore;
  record: DownloadedPagesRecord;
  concurrency?: number;
  /** Free bytes to keep on the device; below this downloads stop. */
  minFreeBytes?: number;
};

// ---------------------------------------------------------------------------
// Tuning

export const QUEUE_STORAGE_KEY = 'audioDownloadQueue.v1';
const DEFAULT_CONCURRENCY = 5;
const DEFAULT_MIN_FREE_BYTES = 100 * 1024 * 1024;
const MAX_ACTIVE_PAGES = 3;
/** Attempts per file for transient failures (network, 5xx, empty body). */
const MAX_ATTEMPTS = 3;
const PRIORITY_ATTEMPTS = 2;
/** Consecutive network failures (no success between) before going offline. */
const OFFLINE_THRESHOLD = 3;
const OFFLINE_BACKOFF_START_MS = 5_000;
const OFFLINE_BACKOFF_MAX_MS = 60_000;
const PUBLISH_INTERVAL_MS = 300;
const HEARTBEAT_MS = 1_000;
const SPEED_WINDOW_MS = 5_000;
const ETA_MIN_FILES = 10;
const FREE_SPACE_CHECK_MS = 15_000;
const PERSIST_DEBOUNCE_MS = 1_000;
const DELETE_CONCURRENCY = 24;

// ---------------------------------------------------------------------------
// Internal types

type PageRun = {
  page: number;
  total: number;
  /** Files already on disk when the page started. */
  present: number;
  /** Files not started yet. */
  queue: string[];
  /** Files not settled yet (queued, in flight or waiting to retry). */
  pending: Set<string>;
  attempts: Map<string, number>;
  done: number;
  failed: number;
  cancelled: boolean;
};

type FileTask = {
  name: string;
  url: string;
  page: number;
  /** Requested by the reader: ignores pause and is never preempted. */
  priority: boolean;
  jobId: number | null;
  bytes: number;
  aborted: boolean;
  attempts: number;
  waiters: Array<(result: EnsureResult) => void>;
};

type Outcome =
  | { type: 'ok'; size: number }
  | { type: 'aborted' }
  | { type: 'network' }
  | { type: 'server' }
  | { type: 'http' }
  | { type: 'invalid' }
  | { type: 'diskFull' };

type Job = {
  info: JobInfo;
  quiet: boolean;
  remaining: Set<number>;
  done: number;
  failed: number;
};

type PersistedQueue = {
  v: 1;
  pages: number[];
  failed: number[];
  paused: boolean;
};

const DISK_FULL_PATTERN =
  /enospc|no space|not enough space|disk full|out of space|storage full|outofspace|code=640|errno 28/i;

export function classifyError(error: unknown): 'diskFull' | 'network' {
  const text =
    error instanceof Error
      ? `${error.message} ${(error as { code?: unknown }).code ?? ''}`
      : String(error);
  return DISK_FULL_PATTERN.test(text) ? 'diskFull' : 'network';
}

const emptySession = (): SessionStats => ({
  pagesTotal: 0,
  pagesDone: 0,
  pagesFailed: 0,
  filesTotal: 0,
  filesDone: 0,
  filesFailed: 0,
  bytes: 0,
});

/**
 * The app's single audio download queue. Lives outside React, so downloads
 * continue while the user navigates.
 *
 * - Work is queued per page; a page's missing files are worked out when the
 *   page starts. At most `concurrency` files download at once, app-wide, and
 *   a file is never downloaded twice at the same time.
 * - ensureFile() puts one file ahead of everything (the audio the reader just
 *   tapped), preempting a bulk download if every slot is busy.
 * - Each file downloads to a temporary name and is only moved into place
 *   after a 200 status and a non-empty body.
 * - The queue is saved, so it resumes after the app is closed.
 * - Snapshots for the UI are throttled (~3 per second).
 */
export class DownloadEngine {
  private readonly fs: DownloadFs;
  private readonly diskIndex: DiskIndex;
  private readonly storage: KeyValueStore;
  private readonly record: DownloadedPagesRecord;
  private readonly concurrency: number;
  private readonly minFreeBytes: number;

  private status: EngineStatus = 'idle';
  private pending: number[] = [];
  private activating = new Set<number>();
  private activationCancelled = new Set<number>();
  private runs = new Map<number, PageRun>();
  private inFlight = new Map<string, FileTask>();
  private priorityWaiting: FileTask[] = [];
  /** Priority tasks waiting out a short delay before their next attempt. */
  private priorityRetrying = new Map<string, FileTask>();
  private failed = new Set<number>();
  private jobs: Job[] = [];
  /** Pages verified complete since launch: lets the reader skip disk checks. */
  private knownComplete = new Set<number>();

  private session = emptySession();
  /** Files the session counted for a page before it started (estimate). */
  private estimates = new Map<number, number>();
  /** Failed file count per failed page, so a retry keeps totals right. */
  private failedFileCounts = new Map<number, number>();
  /** Every byte received, for speed. */
  private transferred = 0;
  private speedSamples: Array<{ t: number; bytes: number }> = [];

  private consecutiveNetworkErrors = 0;
  private offlineBackoff = OFFLINE_BACKOFF_START_MS;
  private probeTimer: ReturnType<typeof setTimeout> | null = null;
  private lastFreeSpaceCheck = 0;
  private tempDirReady: Promise<void> | null = null;

  private notice: DownloadNotice | null = null;
  private noticeSeq = 0;
  private deleting: { done: number; total: number } | null = null;

  private listeners = new Set<Listener>();
  private snapshot: DownloadSnapshot;
  private publishTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
  private lastPublish = 0;
  private queuedRef: ReadonlySet<number> = new Set();
  private queueDirty = true;
  private failedRef: readonly number[] = [];
  private failedDirty = true;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: DownloadEngineOptions) {
    this.fs = options.fs;
    this.diskIndex = options.diskIndex;
    this.storage = options.storage;
    this.record = options.record;
    this.concurrency = options.concurrency ?? DEFAULT_CONCURRENCY;
    this.minFreeBytes = options.minFreeBytes ?? DEFAULT_MIN_FREE_BYTES;
    this.snapshot = this.buildSnapshot();
  }

  // =========================================================================
  // Subscription

  getSnapshot = () => this.snapshot;

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Publishes now, skipping the throttle (tests and explicit refresh). */
  flush() {
    if (this.publishTimer) {
      clearTimeout(this.publishTimer);
      this.publishTimer = null;
    }
    this.publish();
  }

  // =========================================================================
  // Commands

  /**
   * Queues whole pages. Pages already complete, queued or downloading are
   * skipped (no duplicates). A failed page is retried. Returns pages added.
   */
  enqueue(pages: readonly number[], info: JobInfo, quiet = false): number {
    if (!this.hasWork()) this.resetSession();

    const jobPages = new Set<number>();
    let added = 0;
    for (const page of new Set(pages)) {
      if (!isValidPage(page)) continue;
      if (this.diskIndex.isReady() && this.diskIndex.isPageComplete(page)) {
        this.clearFailure(page);
        continue;
      }
      if (quiet && this.knownComplete.has(page)) continue;

      jobPages.add(page);
      this.clearFailure(page);
      const revived = this.activationCancelled.delete(page);
      if (this.isQueuedOrActive(page) && !revived) continue;

      const estimate = this.diskIndex.isReady()
        ? getPageFileCount(page) - this.diskIndex.pagePresentCount(page)
        : getPageFileCount(page);
      this.estimates.set(page, estimate);
      this.session.filesTotal += estimate;
      this.session.pagesTotal++;
      if (!revived) this.pending.push(page);
      added++;
    }

    if (jobPages.size > 0) {
      this.jobs.push({ info, quiet, remaining: jobPages, done: 0, failed: 0 });
    }
    if (added > 0) {
      this.queueDirty = true;
      if (this.status === 'idle') this.status = 'running';
      this.schedulePersist();
    }
    this.pump();
    this.schedulePublish();
    return added;
  }

  /** Quietly fetches the rest of a page the reader is using. */
  prefetchPage(page: number) {
    if (this.knownComplete.has(page) || this.isQueuedOrActive(page)) return;
    if (this.diskIndex.isReady() && this.diskIndex.isPageComplete(page)) {
      this.knownComplete.add(page);
      return;
    }
    this.enqueue([page], { kind: 'reader', id: page }, true);
  }

  /**
   * Makes one audio file available as soon as possible, ahead of the queue.
   * Resolves when the file is on disk (or cannot be fetched).
   */
  async ensureFile(name: string): Promise<EnsureResult> {
    const url = audioUrlForFileName(name);
    const page = pageOfAudioFile(name);
    if (!url || !page) return 'unavailable';

    if (this.diskIndex.isReady() && this.diskIndex.has(name)) return 'ok';
    const size = await this.fs
      .fileSize(`${this.fs.audioDir}/${name}`)
      .catch(() => null);
    if (size && size > 0) return 'ok';

    return new Promise<EnsureResult>(resolve => {
      const existing = this.findTask(name);
      if (existing) {
        existing.priority = true;
        existing.waiters.push(resolve);
        return;
      }

      // Taken out of its page's queue so it is not started twice; it stays
      // pending there and settles the page when it finishes.
      const run = this.runs.get(page);
      if (run) {
        const index = run.queue.indexOf(name);
        if (index >= 0) run.queue.splice(index, 1);
      }

      this.priorityWaiting.push({
        name,
        url,
        page,
        priority: true,
        jobId: null,
        bytes: 0,
        aborted: false,
        attempts: 0,
        waiters: [resolve],
      });
      if (this.inFlight.size >= this.concurrency) this.preemptOne();
      this.pump();
      this.schedulePublish();
    });
  }

  pause() {
    if (!this.hasWork() || this.status === 'paused') return;
    this.status = 'paused';
    this.clearProbe();
    this.abortBulkInFlight();
    this.persistNow();
    this.schedulePublish();
  }

  resume() {
    if (!this.hasWork()) {
      this.status = 'idle';
      this.schedulePublish();
      return;
    }
    this.status = 'running';
    this.clearProbe();
    this.consecutiveNetworkErrors = 0;
    this.offlineBackoff = OFFLINE_BACKOFF_START_MS;
    this.lastFreeSpaceCheck = 0;
    this.persistNow();
    this.pump();
    this.schedulePublish();
  }

  /** From offline or disk-full: try again now instead of waiting. */
  retryNow() {
    if (this.status === 'offline' || this.status === 'diskFull') this.resume();
  }

  /** The app came back to the foreground: an offline wait is worth a retry. */
  onAppForeground() {
    if (this.status === 'offline') this.resume();
  }

  /** Stops and forgets the given pages (queued, downloading or failed). */
  cancelPages(pages: readonly number[]) {
    for (const page of new Set(pages)) this.cancelPage(page);
    this.queueDirty = true;
    this.failedDirty = true;
    this.afterQueueShrink();
  }

  cancelAll() {
    const pages = [
      ...this.pending,
      ...this.activating,
      ...this.runs.keys(),
      ...this.failed,
    ];
    for (const page of pages) this.cancelPage(page);
    this.jobs = [];
    this.failed.clear();
    this.queueDirty = true;
    this.failedDirty = true;
    this.afterQueueShrink();
  }

  retryFailed(pages?: readonly number[]) {
    const targets = pages ?? [...this.failed];
    if (targets.length > 0) this.enqueue(targets, { kind: 'retry' });
  }

  dismissNotice(id: number) {
    if (this.notice?.id === id) {
      this.notice = null;
      this.schedulePublish();
    }
  }

  /**
   * Deletes the audio of whole pages (after cancelling their downloads) and
   * returns how many files were removed.
   */
  async deletePages(pages: readonly number[]): Promise<number> {
    const unique = [...new Set(pages)].filter(isValidPage);
    this.cancelPages(unique);
    await this.diskIndex.load();

    const names: string[] = [];
    for (const page of unique) {
      for (const file of getPageAudioFiles(page)) {
        if (!this.diskIndex.isReady() || this.diskIndex.has(file.name)) {
          names.push(file.name);
        }
      }
    }
    const removed = await this.unlinkAll(names);
    for (const page of unique) this.knownComplete.delete(page);
    this.record.remove(unique);
    return removed;
  }

  /** Deletes every downloaded audio file (only the two audio name patterns). */
  async deleteAllAudio(): Promise<number> {
    this.cancelAll();
    await this.diskIndex.load();
    if (!this.diskIndex.isReady()) {
      throw new Error('Could not read the downloaded files');
    }
    const removed = await this.unlinkAll(this.diskIndex.allFileNames());
    this.knownComplete.clear();
    this.record.write([]);
    return removed;
  }

  /** Restores the queue saved by a previous run of the app. */
  restore() {
    const raw = this.storage.getString(QUEUE_STORAGE_KEY);
    if (!raw) return;
    let saved: PersistedQueue;
    try {
      saved = JSON.parse(raw);
    } catch {
      return;
    }
    if (saved?.v !== 1) return;

    for (const page of saved.failed ?? []) {
      if (isValidPage(page)) this.failed.add(page);
    }
    this.failedDirty = true;
    const pages = (saved.pages ?? []).filter(isValidPage);
    if (pages.length > 0) {
      this.enqueue(pages, { kind: 'restored' });
      if (saved.paused) this.pause();
    }
    this.schedulePublish();
  }

  /** True when the page is known to be fully downloaded this session. */
  isKnownComplete = (page: number) => this.knownComplete.has(page);

  // =========================================================================
  // Scheduling

  private hasWork() {
    return (
      this.pending.length > 0 ||
      this.activating.size > 0 ||
      this.runs.size > 0 ||
      this.inFlight.size > 0 ||
      this.priorityWaiting.length > 0 ||
      this.priorityRetrying.size > 0
    );
  }

  /** The live task for a file, wherever it is (no duplicate downloads). */
  private findTask(name: string): FileTask | undefined {
    return (
      this.inFlight.get(name) ??
      this.priorityRetrying.get(name) ??
      this.priorityWaiting.find(task => task.name === name)
    );
  }

  private isQueuedOrActive(page: number) {
    return (
      this.runs.has(page) ||
      this.activating.has(page) ||
      this.pending.includes(page)
    );
  }

  private pump() {
    while (this.inFlight.size < this.concurrency) {
      const task =
        this.priorityWaiting.shift() ??
        (this.status === 'running' ? this.takeBulkTask() : undefined);
      if (!task) break;
      this.start(task);
    }
    if (this.status === 'running') this.maybeActivatePage();
    this.updateIdle();
  }

  private takeBulkTask(): FileTask | undefined {
    for (const run of this.runs.values()) {
      let name = run.queue.shift();
      // A file the reader is fetching settles the page itself.
      while (name && this.findTask(name)) name = run.queue.shift();
      if (name) {
        return {
          name,
          url: audioUrlForFileName(name)!,
          page: run.page,
          priority: false,
          jobId: null,
          bytes: 0,
          aborted: false,
          attempts: run.attempts.get(name) ?? 0,
          waiters: [],
        };
      }
    }
    return undefined;
  }

  /** Starts the next page early, so slots stay busy across page boundaries. */
  private maybeActivatePage() {
    if (this.activating.size > 0 || this.pending.length === 0) return;
    if (this.runs.size >= MAX_ACTIVE_PAGES) return;
    let queuedFiles = 0;
    for (const run of this.runs.values()) queuedFiles += run.queue.length;
    if (queuedFiles >= this.concurrency) return;

    const page = this.pending.shift()!;
    this.activating.add(page);
    this.queueDirty = true;
    this.activate(page).catch(error => {
      console.warn('DownloadEngine: could not start page', page, error);
      this.activating.delete(page);
      if (this.activationCancelled.delete(page)) return;
      const files = getPageFileCount(page);
      this.session.filesTotal += files - (this.estimates.get(page) ?? 0);
      this.session.filesFailed += files;
      this.estimates.delete(page);
      this.markPageFailed(page, files);
      this.pump();
      this.schedulePublish();
    });
  }

  private async activate(page: number) {
    if (Date.now() - this.lastFreeSpaceCheck > FREE_SPACE_CHECK_MS) {
      this.lastFreeSpaceCheck = Date.now();
      const free = await this.fs.getFreeSpace().catch(() => null);
      if (free !== null && free < this.minFreeBytes) {
        this.activating.delete(page);
        if (!this.activationCancelled.delete(page)) {
          this.pending.unshift(page);
        }
        this.queueDirty = true;
        this.enterDiskFull();
        return;
      }
    }

    const files = getPageAudioFiles(page);
    let missing: string[];
    if (this.diskIndex.isReady()) {
      missing = files.filter(f => !this.diskIndex.has(f.name)).map(f => f.name);
    } else {
      // No directory scan yet: check this page's files only (~140 stats).
      const sizes = await mapLimit(files, 16, f =>
        this.fs.fileSize(`${this.fs.audioDir}/${f.name}`).catch(() => null),
      );
      missing = files.filter((_, i) => !(sizes[i]! > 0)).map(f => f.name);
    }

    this.activating.delete(page);
    this.queueDirty = true;
    if (this.activationCancelled.delete(page)) {
      this.pump();
      return;
    }

    const estimate = this.estimates.get(page) ?? missing.length;
    this.session.filesTotal += missing.length - estimate;
    this.estimates.delete(page);

    const run: PageRun = {
      page,
      total: files.length,
      present: files.length - missing.length,
      queue: [],
      pending: new Set(missing),
      attempts: new Map(),
      done: 0,
      failed: 0,
      cancelled: false,
    };
    for (const name of missing) {
      if (!this.findTask(name)) run.queue.push(name);
    }
    this.runs.set(page, run);
    if (run.pending.size === 0) this.finalizePage(run);
    this.pump();
    this.schedulePublish();
  }

  private start(task: FileTask) {
    this.inFlight.set(task.name, task);
    this.download(task).then(outcome => {
      this.inFlight.delete(task.name);
      this.settle(task, outcome);
      this.pump();
      this.schedulePublish();
    });
  }

  /** Never throws: every failure becomes an Outcome. */
  private async download(task: FileTask): Promise<Outcome> {
    const temp = `${this.fs.tempDir}/${task.name}.part`;
    const dest = `${this.fs.audioDir}/${task.name}`;
    try {
      await this.ensureTempDir();
    } catch (error) {
      return {
        type: classifyError(error) === 'diskFull' ? 'diskFull' : 'invalid',
      };
    }
    if (task.aborted) return { type: 'aborted' };

    let result: { statusCode: number; bytesWritten: number };
    try {
      const handle = this.fs.downloadFile({
        fromUrl: task.url,
        toFile: temp,
        onProgress: bytes => this.onTaskBytes(task, bytes),
      });
      task.jobId = handle.jobId;
      if (task.aborted) this.fs.stopDownload(handle.jobId);
      result = await handle.promise;
    } catch (error) {
      await this.safeUnlink(temp);
      if (task.aborted) return { type: 'aborted' };
      return { type: classifyError(error) };
    }

    if (task.aborted) {
      await this.safeUnlink(temp);
      return { type: 'aborted' };
    }
    this.onTaskBytes(task, result.bytesWritten);

    if (result.statusCode !== 200) {
      await this.safeUnlink(temp);
      const code = result.statusCode;
      return {
        type: code >= 500 || code === 408 || code === 429 ? 'server' : 'http',
      };
    }

    const size = await this.fs.fileSize(temp).catch(() => null);
    if (!size || size <= 0 || result.bytesWritten <= 0) {
      await this.safeUnlink(temp);
      return { type: 'invalid' };
    }

    try {
      // An old empty or partial file may sit at the destination.
      if ((await this.fs.fileSize(dest).catch(() => null)) !== null) {
        await this.fs.unlink(dest);
      }
      await this.fs.moveFile(temp, dest);
    } catch (error) {
      await this.safeUnlink(temp);
      return {
        type: classifyError(error) === 'diskFull' ? 'diskFull' : 'invalid',
      };
    }
    return { type: 'ok', size };
  }

  private settle(task: FileTask, outcome: Outcome) {
    const run = this.runs.get(task.page);
    const counted = !!run && !run.cancelled && run.pending.has(task.name);

    switch (outcome.type) {
      case 'ok': {
        this.diskIndex.add(task.name, outcome.size);
        this.consecutiveNetworkErrors = 0;
        this.offlineBackoff = OFFLINE_BACKOFF_START_MS;
        if (this.status === 'offline') this.status = 'running';
        this.resolveWaiters(task, 'ok');
        if (counted) {
          run!.pending.delete(task.name);
          run!.done++;
          this.session.filesDone++;
          this.session.bytes += outcome.size;
          if (run!.pending.size === 0) this.finalizePage(run!);
        }
        return;
      }

      case 'aborted':
        this.resolveWaiters(task, 'unavailable');
        if (counted) run!.queue.unshift(task.name);
        return;

      case 'diskFull':
        this.resolveWaiters(task, 'diskFull');
        if (counted) run!.queue.unshift(task.name);
        this.enterDiskFull();
        return;

      case 'network':
        this.consecutiveNetworkErrors++;
        if (task.priority) {
          if (++task.attempts < PRIORITY_ATTEMPTS) {
            this.retryPriorityLater(task);
            return;
          }
          this.resolveWaiters(task, 'offline');
          if (counted) run!.queue.unshift(task.name);
          return;
        }
        if (this.consecutiveNetworkErrors >= OFFLINE_THRESHOLD) {
          // Likely offline: no file is blamed; the queue waits and probes.
          if (counted) run!.queue.unshift(task.name);
          this.enterOffline();
          return;
        }
        if (counted) this.retryOrFail(run!, task.name);
        return;

      case 'server':
      case 'invalid':
        if (task.priority) {
          if (++task.attempts < PRIORITY_ATTEMPTS) {
            this.retryPriorityLater(task);
            return;
          }
          this.resolveWaiters(task, 'unavailable');
          if (counted) this.failFile(run!, task.name);
          return;
        }
        if (counted) this.retryOrFail(run!, task.name);
        return;

      case 'http':
        this.resolveWaiters(task, 'unavailable');
        if (counted) this.failFile(run!, task.name);
        return;
    }
  }

  private retryOrFail(run: PageRun, name: string) {
    const attempts = (run.attempts.get(name) ?? 0) + 1;
    run.attempts.set(name, attempts);
    if (attempts >= MAX_ATTEMPTS) {
      this.failFile(run, name);
      return;
    }
    setTimeout(() => {
      if (this.runs.get(run.page) !== run || run.cancelled) return;
      if (!run.pending.has(name) || this.findTask(name)) return;
      run.queue.unshift(name);
      this.pump();
    }, 1000 * 2 ** attempts);
  }

  private retryPriorityLater(task: FileTask) {
    this.priorityRetrying.set(task.name, task);
    setTimeout(() => {
      this.priorityRetrying.delete(task.name);
      this.priorityWaiting.unshift(task);
      if (this.inFlight.size >= this.concurrency) this.preemptOne();
      this.pump();
    }, 500);
  }

  private failFile(run: PageRun, name: string) {
    run.pending.delete(name);
    run.failed++;
    this.session.filesFailed++;
    if (run.pending.size === 0) this.finalizePage(run);
  }

  private finalizePage(run: PageRun) {
    this.runs.delete(run.page);
    const ok = run.failed === 0;
    if (ok) {
      this.knownComplete.add(run.page);
      this.record.add(run.page);
      this.session.pagesDone++;
    } else {
      this.markPageFailed(run.page, run.failed, false);
    }

    for (const job of [...this.jobs]) {
      if (!job.remaining.delete(run.page)) continue;
      if (ok) job.done++;
      else job.failed++;
      if (job.remaining.size === 0) this.completeJob(job);
    }
    this.queueDirty = true;
    this.schedulePersist();
  }

  private markPageFailed(page: number, failedFiles: number, updateJobs = true) {
    this.failed.add(page);
    this.failedDirty = true;
    this.failedFileCounts.set(page, failedFiles);
    this.session.pagesFailed++;
    if (updateJobs) {
      for (const job of [...this.jobs]) {
        if (!job.remaining.delete(page)) continue;
        job.failed++;
        if (job.remaining.size === 0) this.completeJob(job);
      }
      this.schedulePersist();
    }
  }

  private completeJob(job: Job) {
    this.jobs = this.jobs.filter(j => j !== job);
    if (job.quiet) return;
    this.notice = {
      id: ++this.noticeSeq,
      kind: 'completed',
      job: job.info,
      pagesDone: job.done,
      pagesFailed: job.failed,
    };
  }

  /** A failed page queued again: take its failure out of the session. */
  private clearFailure(page: number) {
    if (!this.failed.delete(page)) return;
    this.failedDirty = true;
    const files = this.failedFileCounts.get(page);
    if (files !== undefined) {
      this.failedFileCounts.delete(page);
      this.session.pagesFailed--;
      this.session.pagesTotal--;
      this.session.filesFailed -= files;
      this.session.filesTotal -= files;
    }
  }

  private cancelPage(page: number) {
    const pendingIndex = this.pending.indexOf(page);
    if (pendingIndex >= 0) {
      this.pending.splice(pendingIndex, 1);
      this.dropEstimate(page);
    }
    if (this.activating.has(page)) {
      this.activationCancelled.add(page);
      this.dropEstimate(page);
    }
    const run = this.runs.get(page);
    if (run) {
      run.cancelled = true;
      this.runs.delete(page);
      this.session.pagesTotal--;
      this.session.filesTotal -= run.pending.size;
      for (const task of this.inFlight.values()) {
        if (task.page === page && !task.priority) this.abort(task);
      }
    }
    if (this.failed.has(page)) {
      this.clearFailure(page);
    }
    for (const job of [...this.jobs]) {
      job.remaining.delete(page);
      if (job.remaining.size === 0) {
        this.jobs = this.jobs.filter(j => j !== job);
      }
    }
  }

  private dropEstimate(page: number) {
    this.session.pagesTotal--;
    this.session.filesTotal -= this.estimates.get(page) ?? 0;
    this.estimates.delete(page);
  }

  private afterQueueShrink() {
    if (!this.hasWork()) {
      this.status = 'idle';
      this.clearProbe();
      this.resetSession();
    }
    this.persistNow();
    this.pump();
    this.schedulePublish();
  }

  private updateIdle() {
    if (!this.hasWork() && this.status !== 'idle') {
      this.status = 'idle';
      this.clearProbe();
      this.persistNow();
    }
  }

  private preemptOne() {
    let victim: FileTask | null = null;
    for (const task of this.inFlight.values()) {
      if (task.priority || task.aborted) continue;
      if (!victim || task.bytes < victim.bytes) victim = task;
    }
    if (victim) this.abort(victim);
  }

  private abortBulkInFlight() {
    for (const task of this.inFlight.values()) {
      if (!task.priority) this.abort(task);
    }
  }

  private abort(task: FileTask) {
    if (task.aborted) return;
    task.aborted = true;
    if (task.jobId !== null) {
      try {
        this.fs.stopDownload(task.jobId);
      } catch {
        // already finished
      }
    }
  }

  private enterOffline() {
    if (this.status !== 'running') return;
    this.status = 'offline';
    this.clearProbe();
    const wait = this.offlineBackoff;
    this.offlineBackoff = Math.min(wait * 2, OFFLINE_BACKOFF_MAX_MS);
    this.probeTimer = setTimeout(() => {
      this.probeTimer = null;
      if (this.status !== 'offline') return;
      this.status = 'running';
      // One more network failure goes straight back to offline.
      this.consecutiveNetworkErrors = OFFLINE_THRESHOLD - 1;
      this.pump();
      this.schedulePublish();
    }, wait);
  }

  private enterDiskFull() {
    if (this.status === 'diskFull') return;
    this.status = 'diskFull';
    this.clearProbe();
    this.abortBulkInFlight();
    this.notice = { id: ++this.noticeSeq, kind: 'diskFull' };
    this.persistNow();
    this.schedulePublish();
  }

  private clearProbe() {
    if (this.probeTimer) {
      clearTimeout(this.probeTimer);
      this.probeTimer = null;
    }
  }

  private resolveWaiters(task: FileTask, result: EnsureResult) {
    const waiters = task.waiters;
    task.waiters = [];
    waiters.forEach(resolve => resolve(result));
  }

  private resetSession() {
    this.session = emptySession();
    this.estimates.clear();
    this.failedFileCounts.clear();
    this.speedSamples = [];
  }

  private onTaskBytes(task: FileTask, bytesWritten: number) {
    const delta = bytesWritten - task.bytes;
    if (delta <= 0) return;
    task.bytes = bytesWritten;
    this.transferred += delta;
    this.schedulePublish();
  }

  // =========================================================================
  // File helpers

  private ensureTempDir() {
    if (!this.tempDirReady) {
      this.tempDirReady = (async () => {
        await this.fs.mkdir(this.fs.tempDir);
        // Leftovers of downloads interrupted when the app was killed. Runs
        // before this process writes any temp file, so nothing live is hit.
        const leftovers = await this.fs
          .readDir(this.fs.tempDir)
          .catch(() => []);
        await Promise.all(
          leftovers.map(entry =>
            this.safeUnlink(`${this.fs.tempDir}/${entry.name}`),
          ),
        );
      })().catch(error => {
        this.tempDirReady = null;
        throw error;
      });
    }
    return this.tempDirReady;
  }

  private async safeUnlink(path: string) {
    try {
      await this.fs.unlink(path);
    } catch {
      // not there
    }
  }

  private async unlinkAll(names: string[]): Promise<number> {
    let removed = 0;
    this.deleting = { done: 0, total: names.length };
    this.schedulePublish();
    try {
      await mapLimit(names, DELETE_CONCURRENCY, async name => {
        try {
          await this.fs.unlink(`${this.fs.audioDir}/${name}`);
          removed++;
        } catch {
          // already gone
        }
        this.diskIndex.remove(name);
        this.deleting = { done: this.deleting!.done + 1, total: names.length };
        this.schedulePublish();
      });
    } finally {
      this.deleting = null;
      this.flush();
    }
    return removed;
  }

  // =========================================================================
  // Persistence

  private schedulePersist() {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persistNow();
    }, PERSIST_DEBOUNCE_MS);
  }

  private persistNow() {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    const saved: PersistedQueue = {
      v: 1,
      pages: [...this.runs.keys(), ...this.activating, ...this.pending],
      failed: [...this.failed],
      paused: this.status === 'paused',
    };
    this.storage.setString(QUEUE_STORAGE_KEY, JSON.stringify(saved));
  }

  // =========================================================================
  // Snapshot

  private schedulePublish() {
    if (this.publishTimer) return;
    const wait = Math.max(
      0,
      PUBLISH_INTERVAL_MS - (Date.now() - this.lastPublish),
    );
    this.publishTimer = setTimeout(() => {
      this.publishTimer = null;
      this.publish();
    }, wait);
  }

  private publish() {
    this.lastPublish = Date.now();
    this.snapshot = this.buildSnapshot();
    this.listeners.forEach(listener => listener());
    // Keeps speed and time-left current while bytes are not flowing.
    if (this.heartbeatTimer) {
      clearTimeout(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    // Only while bytes may flow: a paused or offline queue stays quiet.
    if (this.status === 'running' || this.inFlight.size > 0) {
      this.heartbeatTimer = setTimeout(() => {
        this.heartbeatTimer = null;
        this.publish();
      }, HEARTBEAT_MS);
    }
  }

  private buildSnapshot(): DownloadSnapshot {
    if (this.queueDirty) {
      this.queuedRef = new Set([...this.activating, ...this.pending]);
      this.queueDirty = false;
    }
    if (this.failedDirty) {
      this.failedRef = [...this.failed].sort((a, b) => a - b);
      this.failedDirty = false;
    }

    const activePages = new Map<number, number>();
    for (const run of this.runs.values()) {
      activePages.set(
        run.page,
        Math.floor(((run.present + run.done) / run.total) * 100),
      );
    }

    let inFlightBytes = 0;
    for (const task of this.inFlight.values()) inFlightBytes += task.bytes;

    const session = { ...this.session };
    const settled = session.filesDone + session.filesFailed;
    const progress =
      session.filesTotal > 0 ? Math.min(1, settled / session.filesTotal) : 0;

    const speedBps = this.sampleSpeed();
    let etaSeconds: number | null = null;
    if (
      this.status === 'running' &&
      session.filesDone >= ETA_MIN_FILES &&
      speedBps > 0
    ) {
      const remainingFiles = Math.max(0, session.filesTotal - settled);
      const averageFileBytes = session.bytes / session.filesDone;
      etaSeconds = Math.round((remainingFiles * averageFileBytes) / speedBps);
    }

    const firstRun = this.runs.values().next();
    return {
      status: this.status,
      hasWork: this.hasWork(),
      currentPage: firstRun.done
        ? this.activating.values().next().value ?? null
        : firstRun.value.page,
      queuedPages: this.queuedRef,
      activePages,
      failedPages: this.failedRef,
      session,
      sessionBytes: session.bytes + inFlightBytes,
      progress,
      speedBps,
      etaSeconds,
      notice: this.notice,
      deleting: this.deleting,
    };
  }

  private sampleSpeed(): number {
    const now = Date.now();
    if (this.inFlight.size === 0 && this.status !== 'running') {
      this.speedSamples = [];
      return 0;
    }
    this.speedSamples.push({ t: now, bytes: this.transferred });
    // Keep one sample older than the window as the baseline.
    while (
      this.speedSamples.length > 2 &&
      now - this.speedSamples[1].t >= SPEED_WINDOW_MS
    ) {
      this.speedSamples.shift();
    }
    const first = this.speedSamples[0];
    const elapsed = (now - first.t) / 1000;
    if (elapsed < 1) return this.snapshot?.speedBps ?? 0;
    return Math.max(0, (this.transferred - first.bytes) / elapsed);
  }
}
