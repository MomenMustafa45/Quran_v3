import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { getStringItem, setItem } from '../../../storage';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { createKhatmaStore } from './khatmaStore';
import { getProgress, toDayKey } from './khatmaPlan';

export * from './khatmaPlan';
export type { KhatmaEvent } from './khatmaStore';

/** The reader's khatma, saved in MMKV. */
export const khatma = createKhatmaStore({
  read: () => getStringItem(STORAGE_KEYS.KHATMA),
  write: json => setItem(STORAGE_KEYS.KHATMA, json),
});

export const useKhatmaState = () =>
  useSyncExternalStore(khatma.subscribe, khatma.getState);

/** Today's day key; updates when the app comes back after midnight. */
export function useToday() {
  const [today, setToday] = useState(() => toDayKey(new Date()));
  useEffect(() => {
    const sub = AppState.addEventListener('change', status => {
      if (status === 'active') setToday(toDayKey(new Date()));
    });
    return () => sub.remove();
  }, []);
  return today;
}

/** The active plan and where the reader stands in it today. */
export function useKhatmaProgress() {
  const { plan } = useKhatmaState();
  const today = useToday();
  const progress = useMemo(
    () => (plan ? getProgress(plan, today) : null),
    [plan, today],
  );
  return { plan, progress, today };
}
