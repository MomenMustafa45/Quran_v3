import { getPageAudioFiles } from '../../src/audio/quranAudioIndex';
import { DiskIndex } from '../../src/services/downloads/DiskIndex';
import { DownloadedPagesRecord } from '../../src/services/downloads/downloadedPagesRecord';
import {
  RECONCILED_KEY,
  reconcileDownloads,
} from '../../src/services/downloads/reconcile';
import { STORAGE_KEYS } from '../../src/constants/storageKeys';
import { FakeFs, MemoryStore } from './helpers/fakeFs';

const page1 = getPageAudioFiles(1).map(f => f.name); // 36 files
const page2 = getPageAudioFiles(2).map(f => f.name);

describe('DiskIndex: page status from one directory listing', () => {
  it('counts complete and partial pages, ignoring empty and foreign files', async () => {
    const fs = new FakeFs();
    page1.forEach(n => fs.addAudio(n, 2000));
    page2.slice(0, 10).forEach(n => fs.addAudio(n, 1000));
    fs.addAudio(page2[10], 0); // empty: counts as missing
    fs.addAudio('001.ttf', 5000); // legacy font copy, not audio
    const readDir = jest.spyOn(fs, 'readDir');

    const index = new DiskIndex(fs);
    await index.load();

    expect(readDir).toHaveBeenCalledTimes(1);
    expect(index.isPageComplete(1)).toBe(true);
    expect(index.isPageComplete(2)).toBe(false);
    expect(index.pagePresentCount(2)).toBe(10);
    expect(index.pageHasAudio(3)).toBe(false);
    expect(index.has(page2[10])).toBe(false);
    expect(index.getEmptyFileCount()).toBe(1);
    expect(index.getCompletePageCount()).toBe(1);
    expect(index.getTotalBytes()).toBe(36 * 2000 + 10 * 1000);
    expect(index.completePageList()).toEqual([1]);
  });

  it('stays current as files are added and removed', async () => {
    const fs = new FakeFs();
    const index = new DiskIndex(fs);
    await index.load();
    page1.forEach(n => index.add(n, 100));
    expect(index.isPageComplete(1)).toBe(true);
    index.add(page1[0], 100); // same file again: no double count
    expect(index.getTotalBytes()).toBe(3600);
    index.remove(page1[0]);
    expect(index.isPageComplete(1)).toBe(false);
    expect(index.getCompletePageCount()).toBe(0);
    expect(index.getTotalBytes()).toBe(3500);
  });

  it('keeps changes made while the scan is running', async () => {
    const fs = new FakeFs();
    fs.addAudio(page1[0]);
    fs.addAudio(page1[1]);
    let release!: () => void;
    const gate = new Promise<void>(resolve => (release = resolve));
    const realReadDir = fs.readDir.bind(fs);
    fs.readDir = async path => {
      const result = await realReadDir(path); // listing taken now
      await gate;
      return result;
    };

    const index = new DiskIndex(fs);
    const loading = index.load();
    index.add(page1[2], 1000); // downloaded during the scan
    index.remove(page1[0]); // deleted during the scan
    release();
    await loading;

    expect(index.has(page1[0])).toBe(false);
    expect(index.has(page1[1])).toBe(true);
    expect(index.has(page1[2])).toBe(true);
    expect(index.pagePresentCount(1)).toBe(2);
  });
});

describe('reconcile on first launch', () => {
  it('rewrites DOWNLOADED_PAGES from the disk and runs only once', async () => {
    const fs = new FakeFs();
    const store = new MemoryStore();
    // Old record: claims 1, 2 and 3. Disk: 1 complete, 2 partial (one empty).
    store.setString(
      STORAGE_KEYS.DOWNLOADED_PAGES,
      JSON.stringify({ 1: true, 2: true, 3: true }),
    );
    page1.forEach(n => fs.addAudio(n));
    page2.forEach((n, i) => fs.addAudio(n, i === 0 ? 0 : 1000));

    const index = new DiskIndex(fs);
    const record = new DownloadedPagesRecord(store);
    const result = await reconcileDownloads({
      diskIndex: index,
      record,
      storage: store,
    });

    expect(result).toEqual({
      completePages: 1,
      partialPages: 1,
      previouslyMarkedIncomplete: 2,
      emptyFiles: 1,
    });
    expect([...record.read()]).toEqual([1]);
    expect(store.getBoolean(RECONCILED_KEY)).toBe(true);
    // Nothing deleted: users keep what they have.
    expect(fs.files.size).toBe(page1.length + page2.length);

    expect(
      await reconcileDownloads({ diskIndex: index, record, storage: store }),
    ).toBeNull();
  });

  it('tries again next launch if the scan fails', async () => {
    const fs = new FakeFs();
    fs.readDir = () => Promise.reject(new Error('EACCES'));
    const store = new MemoryStore();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const result = await reconcileDownloads({
      diskIndex: new DiskIndex(fs),
      record: new DownloadedPagesRecord(store),
      storage: store,
    });
    warn.mockRestore();
    expect(result).toBeNull();
    expect(store.getBoolean(RECONCILED_KEY)).toBeUndefined();
  });

  it('survives a corrupt old record', async () => {
    const store = new MemoryStore();
    store.setString(STORAGE_KEYS.DOWNLOADED_PAGES, '{not json');
    const result = await reconcileDownloads({
      diskIndex: new DiskIndex(new FakeFs()),
      record: new DownloadedPagesRecord(store),
      storage: store,
    });
    expect(result?.completePages).toBe(0);
    expect(store.getString(STORAGE_KEYS.DOWNLOADED_PAGES)).toBe('{}');
  });
});
