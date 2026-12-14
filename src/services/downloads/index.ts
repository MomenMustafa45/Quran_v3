import { AppState } from 'react-native';
import { storage } from '../../../storage';
import { DiskIndex } from './DiskIndex';
import { DownloadEngine } from './DownloadEngine';
import { DownloadedPagesRecord } from './downloadedPagesRecord';
import { reconcileDownloads } from './reconcile';
import { rnfsAdapter } from './rnfsAdapter';
import { KeyValueStore } from './types';

const kv: KeyValueStore = {
  getString: key => storage.getString(key),
  setString: (key, value) => storage.set(key, value),
  getBoolean: key => storage.getBoolean(key),
  setBoolean: (key, value) => storage.set(key, value),
};

/** The app-wide instances. Nothing here touches the disk until used. */
export const diskIndex = new DiskIndex(rnfsAdapter);
export const downloadedPagesRecord = new DownloadedPagesRecord(kv);
export const downloadEngine = new DownloadEngine({
  fs: rnfsAdapter,
  diskIndex,
  storage: kv,
  record: downloadedPagesRecord,
  concurrency: 5,
});

// ---------------------------------------------------------------------------
// Last known summary, so Settings can show it before any directory scan.

const SUMMARY_KEY = 'audioDownloadSummary.v1';
export type DownloadSummary = { pages: number; bytes: number };

export function getCachedDownloadSummary(): DownloadSummary | null {
  const raw = kv.getString(SUMMARY_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as DownloadSummary;
    return typeof parsed.pages === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

let summaryTimer: ReturnType<typeof setTimeout> | null = null;
function saveSummarySoon() {
  if (summaryTimer || !diskIndex.isReady()) return;
  summaryTimer = setTimeout(() => {
    summaryTimer = null;
    if (!diskIndex.isReady()) return;
    const summary: DownloadSummary = {
      pages: diskIndex.getCompletePageCount(),
      bytes: diskIndex.getTotalBytes(),
    };
    kv.setString(SUMMARY_KEY, JSON.stringify(summary));
  }, 2_000);
}

// ---------------------------------------------------------------------------

/** Delay so startup work never competes with the first page render. */
const STARTUP_DELAY_MS = 3_000;
let started = false;

/**
 * Called once at app startup. Reconciles old downloads on the first launch
 * of this version and resumes a queue left by a previous run.
 */
export function startAudioDownloads() {
  if (started) return;
  started = true;

  diskIndex.subscribe(saveSummarySoon);
  AppState.addEventListener('change', state => {
    if (state === 'active') downloadEngine.onAppForeground();
  });

  setTimeout(async () => {
    try {
      const result = await reconcileDownloads({
        diskIndex,
        record: downloadedPagesRecord,
        storage: kv,
      });
      if (result) {
        console.log('Audio downloads reconciled', result);
      }
    } catch (error) {
      console.warn('Audio downloads: reconcile failed', error);
    }
    downloadEngine.restore();
  }, STARTUP_DELAY_MS);
}

export { DownloadEngine } from './DownloadEngine';
export type {
  DownloadSnapshot,
  EngineStatus,
  EnsureResult,
  JobInfo,
  DownloadNotice,
} from './DownloadEngine';
