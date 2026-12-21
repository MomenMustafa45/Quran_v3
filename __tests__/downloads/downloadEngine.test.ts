import { getPageAudioFiles } from '../../src/audio/quranAudioIndex';
import { DiskIndex } from '../../src/services/downloads/DiskIndex';
import {
  DownloadEngine,
  QUEUE_STORAGE_KEY,
} from '../../src/services/downloads/DownloadEngine';
import { DownloadedPagesRecord } from '../../src/services/downloads/downloadedPagesRecord';
import { FakeFs, MemoryStore, flushAsync } from './helpers/fakeFs';

const namesOf = (page: number) => getPageAudioFiles(page).map(f => f.name);
const PAGE1 = namesOf(1); // 36 files
const PAGE2 = namesOf(2);

async function setup(options: { concurrency?: number; scan?: boolean } = {}) {
  const fs = new FakeFs();
  const store = new MemoryStore();
  const diskIndex = new DiskIndex(fs);
  const record = new DownloadedPagesRecord(store);
  const engine = new DownloadEngine({
    fs,
    diskIndex,
    storage: store,
    record,
    concurrency: options.concurrency ?? 5,
  });
  if (options.scan !== false) await diskIndex.load();
  return { fs, store, diskIndex, record, engine };
}

/** Advances fake time until the queue is empty. */
async function runUntilIdle(engine: DownloadEngine, maxMs = 300_000) {
  for (let t = 0; t <= maxMs; t += 250) {
    await flushAsync();
    engine.flush();
    if (!engine.getSnapshot().hasWork) return;
    jest.advanceTimersByTime(250);
  }
  throw new Error('Queue did not finish');
}

async function tick(ms = 0) {
  await flushAsync();
  if (ms) jest.advanceTimersByTime(ms);
  await flushAsync();
}

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
});
afterEach(() => {
  jest.useRealTimers();
});

describe('downloading a page', () => {
  it('fetches only the missing files, moves them into place, records the page', async () => {
    const { fs, engine, record, diskIndex } = await setup();
    fs.addAudio(PAGE1[0]);
    fs.addAudio(PAGE1[1]);
    diskIndex.invalidate();
    await diskIndex.load();

    expect(engine.enqueue([1], { kind: 'page', id: 1 })).toBe(1);
    await runUntilIdle(engine);

    expect(fs.started).toHaveLength(34);
    expect(PAGE1.every(n => fs.hasAudio(n))).toBe(true);
    expect([...fs.files.keys()].some(p => p.startsWith(fs.tempDir))).toBe(
      false,
    );
    expect([...record.read()]).toEqual([1]);
    expect(diskIndex.isPageComplete(1)).toBe(true);

    const snap = engine.getSnapshot();
    expect(snap.status).toBe('idle');
    expect(snap.session).toMatchObject({
      pagesTotal: 1,
      pagesDone: 1,
      pagesFailed: 0,
      filesTotal: 34,
      filesDone: 34,
      filesFailed: 0,
      bytes: 34 * 1000,
    });
    expect(snap.progress).toBe(1);
    expect(snap.notice).toMatchObject({
      kind: 'completed',
      pagesDone: 1,
      pagesFailed: 0,
    });
  });

  it('works before any directory scan, checking just that page', async () => {
    const { fs, engine } = await setup({ scan: false });
    fs.addAudio(PAGE1[0]);
    engine.enqueue([1], { kind: 'page', id: 1 });
    await runUntilIdle(engine);
    expect(fs.started).toHaveLength(35);
    expect(engine.getSnapshot().session.filesTotal).toBe(35);
  });

  it('skips pages already complete on disk', async () => {
    const { fs, engine, diskIndex } = await setup();
    PAGE1.forEach(n => diskIndex.add(n, 10));
    expect(engine.enqueue([1], { kind: 'page', id: 1 })).toBe(0);
    expect(fs.started).toHaveLength(0);
  });

  it('never runs more files at once than the global limit', async () => {
    const { fs, engine } = await setup({ concurrency: 5 });
    engine.enqueue([1, 2, 3], { kind: 'juz', id: 1 });
    await runUntilIdle(engine);
    expect(fs.maxConcurrent).toBe(5);
    expect(engine.getSnapshot().session.pagesDone).toBe(3);
  });
});

describe('validating downloads', () => {
  it('never keeps error responses or empty files, and fails the page once', async () => {
    const { fs, engine, record } = await setup();
    const notFound = PAGE1[3];
    const empty = PAGE1[4];
    fs.respond = name =>
      name === notFound
        ? { status: 404, size: 120 }
        : name === empty
        ? { size: 0 }
        : {};

    engine.enqueue([1], { kind: 'page', id: 1 });
    await runUntilIdle(engine);

    expect(fs.hasAudio(notFound)).toBe(false);
    expect(fs.hasAudio(empty)).toBe(false);
    expect([...fs.files.keys()].some(p => p.endsWith('.part'))).toBe(false);
    expect(fs.started.filter(n => n === notFound)).toHaveLength(1); // 4xx: no retry
    expect(fs.started.filter(n => n === empty)).toHaveLength(3); // retried
    expect(record.read().has(1)).toBe(false);

    const snap = engine.getSnapshot();
    expect(snap.failedPages).toEqual([1]);
    expect(snap.session).toMatchObject({
      filesDone: 34,
      filesFailed: 2,
      pagesFailed: 1,
    });
    // One summary for the job, not one message per file.
    expect(snap.notice).toMatchObject({
      kind: 'completed',
      pagesDone: 0,
      pagesFailed: 1,
    });
  });

  it('retries server errors and replaces an old empty file at the destination', async () => {
    const { fs, engine } = await setup();
    fs.addAudio(PAGE1[0], 0); // left by an old version
    let calls = 0;
    fs.respond = name =>
      name === PAGE1[0] && calls++ === 0 ? { status: 503 } : {};
    engine.enqueue([1], { kind: 'page', id: 1 });
    await runUntilIdle(engine);
    expect(fs.files.get(`${fs.audioDir}/${PAGE1[0]}`)).toBe(1000);
    expect(engine.getSnapshot().failedPages).toEqual([]);
  });
});

describe('retry', () => {
  it('re-queues failed pages and keeps the totals coherent', async () => {
    const { fs, engine } = await setup();
    fs.respond = name => (name === PAGE1[5] ? { status: 404 } : {});
    engine.enqueue([1, 2], { kind: 'sura', id: 2 });
    await runUntilIdle(engine);
    expect(engine.getSnapshot().failedPages).toEqual([1]);

    fs.respond = () => ({});
    engine.enqueue([3], { kind: 'page', id: 3 }); // keeps the session alive
    engine.retryFailed();
    await runUntilIdle(engine);

    const snap = engine.getSnapshot();
    expect(snap.failedPages).toEqual([]);
    expect(fs.hasAudio(PAGE1[5])).toBe(true);
  });

  it('counts a retry within one session only once', async () => {
    const { fs, engine } = await setup();
    fs.respond = name => (name === PAGE1[5] ? { status: 404 } : undefined);
    engine.enqueue([1, 2], { kind: 'sura', id: 2 });
    for (
      let i = 0;
      i < 20 && engine.getSnapshot().failedPages.length === 0;
      i++
    ) {
      await tick();
      fs.completeAll();
      engine.flush();
    }
    // Page 1 failed while page 2 is still downloading.
    expect(engine.getSnapshot().failedPages).toEqual([1]);
    fs.respond = () => ({});
    engine.retryFailed([1]);
    fs.completeAll();
    await runUntilIdle(engine);
    expect(engine.getSnapshot().session).toMatchObject({
      pagesTotal: 2,
      pagesDone: 2,
      pagesFailed: 0,
      filesFailed: 0,
    });
    expect(engine.getSnapshot().session.filesDone).toBe(
      engine.getSnapshot().session.filesTotal,
    );
  });
});

describe('no duplicate jobs', () => {
  it('ignores a page that is already queued or downloading', async () => {
    const { fs, engine } = await setup();
    fs.respond = null; // keep downloads open
    expect(engine.enqueue([1], { kind: 'page', id: 1 })).toBe(1);
    await tick();
    expect(engine.enqueue([1], { kind: 'page', id: 1 })).toBe(0);
    expect(engine.enqueue([1, 2], { kind: 'sura', id: 2 })).toBe(1);
    fs.respond = () => ({});
    fs.completeAll();
    await runUntilIdle(engine);
    expect(new Set(fs.started).size).toBe(fs.started.length);
    expect(engine.getSnapshot().session.pagesTotal).toBe(2);
  });

  it('shares an in-flight download with a tap on the same file', async () => {
    const { fs, engine } = await setup();
    fs.respond = null;
    engine.enqueue([1], { kind: 'page', id: 1 });
    await tick();
    const inFlight = fs.activeNames()[0];
    const result = engine.ensureFile(inFlight);
    await tick();
    expect(fs.started.filter(n => n === inFlight)).toHaveLength(1);
    fs.complete(inFlight);
    await expect(result).resolves.toBe('ok');
  });

  it('does not download a tapped file again when its page starts', async () => {
    const { fs, engine } = await setup();
    fs.respond = null;
    const tapped = PAGE1[10];
    const result = engine.ensureFile(tapped);
    await tick();
    engine.prefetchPage(1); // the reader fetches the rest of the page
    await tick();
    fs.respond = () => ({});
    fs.completeAll();
    await runUntilIdle(engine);
    await expect(result).resolves.toBe('ok');
    expect(fs.started.filter(n => n === tapped)).toHaveLength(1);
    expect(engine.getSnapshot().session.filesDone).toBe(36);
    expect(engine.getSnapshot().notice).toBeNull(); // reader downloads are quiet
  });
});

describe('a tapped file goes first', () => {
  it('starts at once, preempting a bulk download when every slot is busy', async () => {
    const { fs, engine } = await setup({ concurrency: 5 });
    fs.respond = null;
    engine.enqueue([2], { kind: 'page', id: 2 });
    await tick();
    expect(fs.active.size).toBe(5);

    const tapped = PAGE1[0];
    const result = engine.ensureFile(tapped);
    await tick();
    expect(fs.stopped).toHaveLength(1);
    expect(fs.activeNames()).toContain(tapped);
    expect(fs.active.size).toBe(5);

    fs.complete(tapped);
    await expect(result).resolves.toBe('ok');

    // The preempted file is fetched later, not lost.
    fs.respond = () => ({});
    fs.completeAll();
    await runUntilIdle(engine);
    expect(PAGE2.every(n => fs.hasAudio(n))).toBe(true);
  });

  it('reports offline when the tapped audio cannot be fetched', async () => {
    const { fs, engine } = await setup();
    fs.respond = () =>
      new Error('The Internet connection appears to be offline.');
    const result = engine.ensureFile(PAGE1[0]);
    await tick(600);
    await tick(600);
    await expect(result).resolves.toBe('offline');
  });

  it('is ok at once when the file is already on disk', async () => {
    const { fs, engine } = await setup({ scan: false });
    fs.addAudio(PAGE1[0]);
    await expect(engine.ensureFile(PAGE1[0])).resolves.toBe('ok');
    expect(fs.started).toHaveLength(0);
    await expect(engine.ensureFile('nope.mp3')).resolves.toBe('unavailable');
  });

  it('still downloads while the queue is paused', async () => {
    const { fs, engine } = await setup();
    fs.respond = null;
    engine.enqueue([2], { kind: 'page', id: 2 });
    await tick();
    engine.pause();
    const result = engine.ensureFile(PAGE1[0]);
    await tick();
    expect(fs.activeNames()).toEqual([PAGE1[0]]);
    fs.complete(PAGE1[0]);
    await expect(result).resolves.toBe('ok');
  });
});

describe('pause and resume', () => {
  it('stops in-flight jobs, starts nothing while paused, then finishes', async () => {
    const { fs, engine, store } = await setup();
    fs.respond = null;
    engine.enqueue([1], { kind: 'page', id: 1 });
    await tick();
    expect(fs.active.size).toBe(5);

    engine.pause();
    await tick();
    engine.flush();
    expect(engine.getSnapshot().status).toBe('paused');
    expect(fs.active.size).toBe(0);
    expect(fs.stopped).toHaveLength(5);
    expect(JSON.parse(store.getString(QUEUE_STORAGE_KEY)!)).toMatchObject({
      pages: [1],
      paused: true,
    });

    const startedBefore = fs.started.length;
    await tick(60_000);
    expect(fs.started.length).toBe(startedBefore);

    fs.respond = () => ({});
    engine.resume();
    await runUntilIdle(engine);
    expect(PAGE1.every(n => fs.hasAudio(n))).toBe(true);
    expect(engine.getSnapshot().session.filesDone).toBe(36);
  });
});

describe('cancel', () => {
  it('cancels one page, then everything', async () => {
    const { fs, engine, store } = await setup();
    fs.respond = null;
    engine.enqueue([1, 2, 3], { kind: 'juz', id: 1 });
    await tick();
    const page1Active = fs.activeNames().filter(n => PAGE1.includes(n));
    expect(page1Active.length).toBeGreaterThan(0);

    engine.cancelPages([1]);
    await tick();
    expect(fs.stopped).toEqual(expect.arrayContaining(page1Active));
    engine.flush();
    expect(engine.getSnapshot().activePages.has(1)).toBe(false);
    expect(engine.getSnapshot().session.pagesTotal).toBe(2);

    engine.cancelAll();
    await tick();
    engine.flush();
    const snap = engine.getSnapshot();
    expect(snap.status).toBe('idle');
    expect(snap.hasWork).toBe(false);
    expect(snap.queuedPages.size).toBe(0);
    expect(fs.active.size).toBe(0);
    expect(JSON.parse(store.getString(QUEUE_STORAGE_KEY)!).pages).toEqual([]);
    expect([...fs.files.keys()].some(p => p.endsWith('.part'))).toBe(false);
  });
});

describe('offline and disk full', () => {
  it('waits and probes when offline instead of failing files', async () => {
    const { fs, engine } = await setup();
    fs.respond = () =>
      new Error('The Internet connection appears to be offline.');
    engine.enqueue([1], { kind: 'page', id: 1 });
    await tick();
    engine.flush();
    expect(engine.getSnapshot().status).toBe('offline');
    expect(engine.getSnapshot().session.filesFailed).toBe(0);
    expect(engine.getSnapshot().failedPages).toEqual([]);

    const startedWhileOffline = fs.started.length;
    await tick(4_000);
    expect(fs.started.length).toBe(startedWhileOffline);

    fs.respond = () => ({}); // back online
    await runUntilIdle(engine);
    expect(engine.getSnapshot().session.pagesDone).toBe(1);
    expect(engine.getSnapshot().failedPages).toEqual([]);
  });

  it('retries at once when the app returns to the foreground', async () => {
    const { fs, engine } = await setup();
    fs.respond = () => new Error('timeout');
    engine.enqueue([1], { kind: 'page', id: 1 });
    await tick();
    engine.flush();
    expect(engine.getSnapshot().status).toBe('offline');
    fs.respond = () => ({});
    engine.onAppForeground();
    await tick();
    engine.flush();
    expect(engine.getSnapshot().status).not.toBe('offline');
  });

  it('stops before filling the disk', async () => {
    const { fs, engine } = await setup();
    fs.freeSpace = 10 * 1024 * 1024;
    engine.enqueue([1], { kind: 'page', id: 1 });
    await tick();
    engine.flush();
    expect(engine.getSnapshot().status).toBe('diskFull');
    expect(engine.getSnapshot().notice).toMatchObject({ kind: 'diskFull' });
    expect(fs.started).toHaveLength(0);
    expect(engine.getSnapshot().queuedPages.has(1)).toBe(true);
  });

  it('stops when a write fails for lack of space, without failing files', async () => {
    const { fs, engine } = await setup();
    fs.respond = () => new Error('ENOSPC: no space left on device');
    engine.enqueue([1], { kind: 'page', id: 1 });
    await tick();
    engine.flush();
    const snap = engine.getSnapshot();
    expect(snap.status).toBe('diskFull');
    expect(snap.session.filesFailed).toBe(0);
    expect(snap.failedPages).toEqual([]);
  });
});

describe('persistence', () => {
  it('resumes the saved queue in a new session', async () => {
    const first = await setup();
    first.fs.respond = null;
    first.engine.enqueue([1, 2], { kind: 'sura', id: 2 });
    await tick(1_500);
    const saved = JSON.parse(first.store.getString(QUEUE_STORAGE_KEY)!);
    expect(saved.pages).toEqual([1, 2]);

    // App killed: a new engine over the same disk and storage.
    const fs = first.fs;
    fs.active.clear();
    fs.respond = () => ({});
    const engine = new DownloadEngine({
      fs,
      diskIndex: new DiskIndex(fs),
      storage: first.store,
      record: new DownloadedPagesRecord(first.store),
    });
    engine.restore();
    await runUntilIdle(engine);
    expect(PAGE1.every(n => fs.hasAudio(n))).toBe(true);
    expect(PAGE2.every(n => fs.hasAudio(n))).toBe(true);
    expect(JSON.parse(first.store.getString(QUEUE_STORAGE_KEY)!).pages).toEqual(
      [],
    );
  });

  it('restores a paused queue as paused', async () => {
    const { store } = await setup();
    store.setString(
      QUEUE_STORAGE_KEY,
      JSON.stringify({ v: 1, pages: [5], failed: [9], paused: true }),
    );
    const fs = new FakeFs();
    const engine = new DownloadEngine({
      fs,
      diskIndex: new DiskIndex(fs),
      storage: store,
      record: new DownloadedPagesRecord(store),
    });
    engine.restore();
    await tick(1_000);
    engine.flush();
    expect(engine.getSnapshot().status).toBe('paused');
    expect(engine.getSnapshot().failedPages).toEqual([9]);
    expect(fs.started).toHaveLength(0);
  });
});

describe('deleting', () => {
  it('cancels the pages, then removes only their audio files', async () => {
    const { fs, engine, diskIndex, record } = await setup();
    PAGE1.forEach(n => fs.addAudio(n));
    PAGE2.forEach(n => fs.addAudio(n));
    fs.files.set(`${fs.audioDir}/001.ttf`, 10);
    diskIndex.invalidate();
    await diskIndex.load();
    record.write([1, 2]);

    const removed = await engine.deletePages([1]);
    expect(removed).toBe(36);
    expect(PAGE1.some(n => fs.hasAudio(n))).toBe(false);
    expect(PAGE2.every(n => fs.hasAudio(n))).toBe(true);
    expect([...record.read()]).toEqual([2]);
    expect(diskIndex.pageHasAudio(1)).toBe(false);

    await engine.deleteAllAudio();
    expect(fs.files.has(`${fs.audioDir}/001.ttf`)).toBe(true);
    expect(fs.files.size).toBe(1);
    expect(record.read().size).toBe(0);
  });
});

describe('progress reporting', () => {
  it('throttles snapshots to a few per second', async () => {
    const { fs, engine } = await setup();
    fs.respond = null;
    const listener = jest.fn();
    engine.subscribe(listener);
    engine.enqueue([1], { kind: 'page', id: 1 });
    await tick();
    listener.mockClear();
    for (let i = 0; i < 20; i++) {
      // 20 file completions within one second
      if (fs.active.size) fs.complete(fs.activeNames()[0]);
      await flushAsync(3);
      jest.advanceTimersByTime(50);
    }
    expect(listener.mock.calls.length).toBeLessThanOrEqual(5);
    expect(listener.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('measures speed from bytes received and estimates time left', async () => {
    const { fs, engine } = await setup({ concurrency: 1 });
    fs.respond = null;
    engine.enqueue([1], { kind: 'page', id: 1 });
    await tick();
    expect(engine.getSnapshot().etaSeconds).toBeNull();
    for (let i = 0; i < 12; i++) {
      jest.advanceTimersByTime(1_000);
      fs.complete(fs.activeNames()[0], { size: 50_000 }); // 50 KB per second
      await flushAsync();
    }
    engine.flush();
    const snap = engine.getSnapshot();
    expect(snap.speedBps).toBeGreaterThan(40_000);
    // Discrete test steps can count one extra file in the 5 s window.
    expect(snap.speedBps).toBeLessThanOrEqual(60_000);
    expect(snap.sessionBytes).toBe(12 * 50_000);
    // 24 files left at ~50 KB each, ~50 KB/s: about 24 seconds.
    expect(snap.etaSeconds).toBeGreaterThan(18);
    expect(snap.etaSeconds).toBeLessThan(32);
  });
});
