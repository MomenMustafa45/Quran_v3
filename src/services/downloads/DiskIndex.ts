import {
  PAGE_COUNT,
  getPageFileCount,
  isAudioFileName,
  pageOfAudioFile,
} from '../../audio/quranAudioIndex';
import { DownloadFs, Listener } from './types';

export type DiskIndexState = 'unloaded' | 'loading' | 'ready' | 'error';

type Mutation =
  | { op: 'add'; name: string; size: number }
  | { op: 'remove'; name: string };

const NOTIFY_THROTTLE_MS = 300;

/**
 * What audio is on disk, built from ONE directory listing (instead of an
 * exists() call per file) and then kept current as files are downloaded and
 * deleted. Empty files are treated as missing.
 *
 * Per-page counts are maintained incrementally, so page status for all 604
 * pages is a constant-time lookup.
 */
export class DiskIndex {
  private files = new Map<string, number>();
  private pageCounts = new Uint16Array(PAGE_COUNT + 1);
  private pageBytes = new Float64Array(PAGE_COUNT + 1);
  private completePages = 0;
  private bytes = 0;
  private emptyFiles = 0;

  private state: DiskIndexState = 'unloaded';
  private loading: Promise<void> | null = null;
  /** Mutations made while a scan is running, replayed onto its result. */
  private pendingMutations: Mutation[] = [];

  private listeners = new Set<Listener>();
  private notifyTimer: ReturnType<typeof setTimeout> | null = null;
  private lastNotify = 0;
  private version = 0;

  constructor(private readonly fs: DownloadFs) {}

  getState = () => this.state;
  getVersion = () => this.version;
  isReady = () => this.state === 'ready';

  /** Scans the audio directory once; concurrent callers share the scan. */
  load(): Promise<void> {
    if (this.state === 'ready') return Promise.resolve();
    if (this.loading) return this.loading;

    this.state = 'loading';
    this.notify();
    this.loading = (async () => {
      try {
        const entries = await this.fs.readDir(this.fs.audioDir);
        this.resetCounts();
        for (const entry of entries) {
          if (!entry.isFile || !isAudioFileName(entry.name)) continue;
          if (entry.size > 0) {
            this.applyAdd(entry.name, entry.size);
          } else {
            this.emptyFiles++;
          }
        }
        for (const m of this.pendingMutations) {
          if (m.op === 'add') this.applyAdd(m.name, m.size);
          else this.applyRemove(m.name);
        }
        this.state = 'ready';
      } catch (error) {
        console.warn('DiskIndex: scan failed', error);
        this.state = 'error';
      } finally {
        this.pendingMutations = [];
        this.loading = null;
        this.notify(true);
      }
    })();
    return this.loading;
  }

  /** Forgets the scan, e.g. after files were changed outside the index. */
  invalidate() {
    this.resetCounts();
    this.state = 'unloaded';
    this.notify(true);
  }

  has = (name: string) => this.files.has(name);

  add(name: string, size: number) {
    if (size <= 0) return;
    if (this.state === 'loading') {
      this.pendingMutations.push({ op: 'add', name, size });
    }
    this.applyAdd(name, size);
    this.notify();
  }

  remove(name: string) {
    if (this.state === 'loading') {
      this.pendingMutations.push({ op: 'remove', name });
    }
    this.applyRemove(name);
    this.notify();
  }

  /** Files present for a page (only meaningful when ready). */
  pagePresentCount = (page: number) => this.pageCounts[page] ?? 0;
  pageBytesOnDisk = (page: number) => this.pageBytes[page] ?? 0;
  isPageComplete = (page: number) =>
    this.pageCounts[page] === getPageFileCount(page);
  pageHasAudio = (page: number) => (this.pageCounts[page] ?? 0) > 0;

  getCompletePageCount = () => this.completePages;
  getTotalBytes = () => this.bytes;
  getEmptyFileCount = () => this.emptyFiles;

  /** Every audio file name on disk, including ones not mapped to a page. */
  allFileNames = () => [...this.files.keys()];

  completePageList(): number[] {
    const result: number[] = [];
    for (let p = 1; p <= PAGE_COUNT; p++) {
      if (this.isPageComplete(p)) result.push(p);
    }
    return result;
  }

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  // -------------------------------------------------------------------------

  private resetCounts() {
    this.files.clear();
    this.pageCounts.fill(0);
    this.pageBytes.fill(0);
    this.completePages = 0;
    this.bytes = 0;
    this.emptyFiles = 0;
  }

  private applyAdd(name: string, size: number) {
    const previous = this.files.get(name);
    if (previous !== undefined) {
      this.bytes += size - previous;
      const page = pageOfAudioFile(name);
      if (page) this.pageBytes[page] += size - previous;
      this.files.set(name, size);
      return;
    }
    this.files.set(name, size);
    this.bytes += size;
    const page = pageOfAudioFile(name);
    if (page) {
      this.pageCounts[page]++;
      this.pageBytes[page] += size;
      if (this.pageCounts[page] === getPageFileCount(page)) {
        this.completePages++;
      }
    }
  }

  private applyRemove(name: string) {
    const size = this.files.get(name);
    if (size === undefined) return;
    this.files.delete(name);
    this.bytes -= size;
    const page = pageOfAudioFile(name);
    if (page) {
      if (this.pageCounts[page] === getPageFileCount(page)) {
        this.completePages--;
      }
      this.pageCounts[page]--;
      this.pageBytes[page] -= size;
    }
  }

  /** Throttled: downloads add files many times a second. */
  private notify(immediate = false) {
    this.version++;
    if (this.notifyTimer) {
      if (!immediate) return;
      clearTimeout(this.notifyTimer);
      this.notifyTimer = null;
    }
    const wait = immediate
      ? 0
      : Math.max(0, NOTIFY_THROTTLE_MS - (Date.now() - this.lastNotify));
    if (wait === 0) {
      this.flush();
    } else {
      this.notifyTimer = setTimeout(() => {
        this.notifyTimer = null;
        this.flush();
      }, wait);
    }
  }

  private flush() {
    this.lastNotify = Date.now();
    this.listeners.forEach(l => l());
  }
}
