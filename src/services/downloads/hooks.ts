import { useEffect, useState, useSyncExternalStore } from 'react';
import { diskIndex, downloadEngine } from './index';
import type { DiskIndex, DiskIndexState } from './DiskIndex';
import type { DownloadSnapshot } from './DownloadEngine';
import { rnfsAdapter } from './rnfsAdapter';

/**
 * Subscribes to one value derived from the download snapshot. The component
 * re-renders only when that value changes, so `selector` must return a
 * primitive or a reference the snapshot already holds.
 */
export function useDownloadSelector<T>(
  selector: (snapshot: DownloadSnapshot) => T,
): T {
  return useSyncExternalStore(downloadEngine.subscribe, () =>
    selector(downloadEngine.getSnapshot()),
  );
}

/** Same as useDownloadSelector, for what is on disk. */
export function useDiskSelector<T>(selector: (index: DiskIndex) => T): T {
  return useSyncExternalStore(diskIndex.subscribe, () => selector(diskIndex));
}

/** Starts the directory scan if needed (after `delayMs`) and tracks it. */
export function useDiskIndexState(delayMs = 0): DiskIndexState {
  useEffect(() => {
    if (diskIndex.isReady()) return;
    const timer = setTimeout(() => {
      diskIndex.load();
    }, delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);
  return useDiskSelector(index => index.getState());
}

/** Free space on the device, refreshed every `intervalMs`. */
export function useFreeSpace(intervalMs = 10_000): number | null {
  const [free, setFree] = useState<number | null>(null);
  // Refresh when the amount on disk changes noticeably (download or delete).
  const bytesBucket = useDiskSelector(index =>
    Math.floor(index.getTotalBytes() / (20 * 1024 * 1024)),
  );
  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      rnfsAdapter.getFreeSpace().then(value => {
        if (!cancelled) setFree(value);
      });
    refresh();
    const timer = setInterval(refresh, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [intervalMs, bytesBucket]);
  return free;
}
