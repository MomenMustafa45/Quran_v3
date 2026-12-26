import { parseTafsirHtml, TafsirParagraph } from './tafsirText';

export const TAFSIR_API = 'https://api.quran.com/api/v4/tafsirs';
const TIMEOUT_MS = 15000;

export type TafsirCache = {
  get: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
};

export type TafsirFetch = (
  url: string,
  init: { signal: AbortSignal; headers: Record<string, string> },
) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;

export type TafsirResult =
  | { ok: true; paragraphs: TafsirParagraph[] }
  | { ok: false; reason: 'network' | 'server' };

export type TafsirClient = ReturnType<typeof createTafsirClient>;

const cacheKey = (sourceId: number, sura: number, ayah: number) =>
  `${sourceId}/${sura}:${ayah}`;

/**
 * Loads a tafsir of one ayah from Quran.com and keeps it, so an ayah read
 * once is there offline afterwards. Requests for the same ayah share one
 * network call.
 */
export function createTafsirClient(cache: TafsirCache, doFetch: TafsirFetch) {
  const inFlight = new Map<string, Promise<TafsirResult>>();

  /** The saved tafsir, if this ayah was read before. */
  const getCached = (
    sourceId: number,
    sura: number,
    ayah: number,
  ): TafsirParagraph[] | null => {
    const html = cache.get(cacheKey(sourceId, sura, ayah));
    return html === undefined ? null : parseTafsirHtml(html);
  };

  const download = async (
    sourceId: number,
    sura: number,
    ayah: number,
  ): Promise<TafsirResult> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await doFetch(
        `${TAFSIR_API}/${sourceId}/by_ayah/${sura}:${ayah}`,
        { signal: controller.signal, headers: { Accept: 'application/json' } },
      );
      if (!response.ok) return { ok: false, reason: 'server' };
      const body = await response.json();
      const html = body?.tafsir?.text;
      if (typeof html !== 'string') return { ok: false, reason: 'server' };
      cache.set(cacheKey(sourceId, sura, ayah), html);
      return { ok: true, paragraphs: parseTafsirHtml(html) };
    } catch {
      // Offline, timed out, or the connection dropped.
      return { ok: false, reason: 'network' };
    } finally {
      clearTimeout(timer);
    }
  };

  const load = (
    sourceId: number,
    sura: number,
    ayah: number,
  ): Promise<TafsirResult> => {
    const cached = getCached(sourceId, sura, ayah);
    if (cached) return Promise.resolve({ ok: true, paragraphs: cached });
    const key = cacheKey(sourceId, sura, ayah);
    let request = inFlight.get(key);
    if (!request) {
      request = download(sourceId, sura, ayah).finally(() =>
        inFlight.delete(key),
      );
      inFlight.set(key, request);
    }
    return request;
  };

  return { getCached, load };
}
