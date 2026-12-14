import { PAGE_COUNT } from '../../audio/quranAudioIndex';
import { DiskIndex } from './DiskIndex';
import { DownloadedPagesRecord } from './downloadedPagesRecord';
import { KeyValueStore } from './types';

export const RECONCILED_KEY = 'audioDownloadsReconciled.v1';

export type ReconcileResult = {
  /** Pages with every audio file on disk. */
  completePages: number;
  /** Pages with some but not all files (shown as partly downloaded). */
  partialPages: number;
  /** Pages the old record called downloaded that are not complete on disk. */
  previouslyMarkedIncomplete: number;
  /** Zero-byte audio files found (treated as missing). */
  emptyFiles: number;
};

/**
 * Runs once, on the first launch of the version with the download manager.
 *
 * Older versions marked pages as downloaded in DOWNLOADED_PAGES without
 * checking HTTP status or file size, so the record may claim pages whose
 * files are missing or empty, and miss pages downloaded file by file. The
 * disk decides: the record is rewritten from what is actually there. Nothing
 * is deleted, so users keep everything they downloaded.
 */
export async function reconcileDownloads(deps: {
  diskIndex: DiskIndex;
  record: DownloadedPagesRecord;
  storage: KeyValueStore;
}): Promise<ReconcileResult | null> {
  const { diskIndex, record, storage } = deps;
  if (storage.getBoolean(RECONCILED_KEY)) return null;

  await diskIndex.load();
  // Leave the flag unset if the scan failed, so the next launch tries again.
  if (!diskIndex.isReady()) return null;

  const previous = record.read();
  const complete = diskIndex.completePageList();
  let partialPages = 0;
  for (let page = 1; page <= PAGE_COUNT; page++) {
    if (diskIndex.pageHasAudio(page) && !diskIndex.isPageComplete(page)) {
      partialPages++;
    }
  }
  let previouslyMarkedIncomplete = 0;
  for (const page of previous) {
    if (!diskIndex.isPageComplete(page)) previouslyMarkedIncomplete++;
  }

  record.write(complete);
  storage.setBoolean(RECONCILED_KEY, true);

  return {
    completePages: complete.length,
    partialPages,
    previouslyMarkedIncomplete,
    emptyFiles: diskIndex.getEmptyFileCount(),
  };
}
