import { useCallback, useEffect, useState } from 'react';
import { createMMKV } from 'react-native-mmkv';
import { getNumberItem, setItem } from '../../../storage';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { createTafsirClient } from './tafsirClient';
import type { TafsirParagraph } from './tafsirText';
import { DEFAULT_TAFSIR_ID, getTafsirSource } from './tafsirSources';

export * from './tafsirSources';
export * from './tafsirText';

// Its own MMKV file, so cached text never mixes with the app's settings.
const cacheStorage = createMMKV({ id: 'tafsir-cache' });

export const tafsirClient = createTafsirClient(
  {
    get: key => cacheStorage.getString(key),
    set: (key, value) => cacheStorage.set(key, value),
  },
  (url, init) => fetch(url, init),
);

/** The tafsir the reader chose last (remembered between sessions). */
export function usePreferredTafsir() {
  const [sourceId, setSourceId] = useState(
    () =>
      getTafsirSource(
        getNumberItem(STORAGE_KEYS.TAFSIR_SOURCE) ?? DEFAULT_TAFSIR_ID,
      ).id,
  );
  const choose = useCallback((id: number) => {
    setItem(STORAGE_KEYS.TAFSIR_SOURCE, id);
    setSourceId(id);
  }, []);
  return [sourceId, choose] as const;
}

export type TafsirState =
  | { status: 'loading' }
  | { status: 'ready'; paragraphs: TafsirParagraph[] }
  | { status: 'error'; reason: 'network' | 'server' };

/** The tafsir of one ayah: from the cache at once, else from the network. */
export function useTafsir(
  sourceId: number,
  sura: number,
  ayah: number,
): { state: TafsirState; retry: () => void } {
  const read = useCallback((): TafsirState => {
    const cached = tafsirClient.getCached(sourceId, sura, ayah);
    return cached
      ? { status: 'ready', paragraphs: cached }
      : { status: 'loading' };
  }, [sourceId, sura, ayah]);

  const [state, setState] = useState<TafsirState>(read);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const initial = read();
    setState(initial);
    if (initial.status === 'ready') return;
    tafsirClient.load(sourceId, sura, ayah).then(result => {
      if (!active) return;
      setState(
        result.ok
          ? { status: 'ready', paragraphs: result.paragraphs }
          : { status: 'error', reason: result.reason },
      );
    });
    return () => {
      active = false;
    };
  }, [read, sourceId, sura, ayah, attempt]);

  const retry = useCallback(() => setAttempt(n => n + 1), []);
  return { state, retry };
}
