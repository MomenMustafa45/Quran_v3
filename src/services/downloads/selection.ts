import {
  ALL_PAGES,
  getJuzPages,
  getPageJuzs,
  getPageSuras,
  getSuraPages,
} from '../../audio/quranAudioIndex';

/** What the user acts on. Sura and juz actions always cover whole pages. */
export type DownloadSelection =
  | { kind: 'page'; id: number }
  | { kind: 'sura'; id: number }
  | { kind: 'juz'; id: number }
  | { kind: 'all' };

export function pagesOfSelection(selection: DownloadSelection): number[] {
  switch (selection.kind) {
    case 'page':
      return [selection.id];
    case 'sura':
      return getSuraPages(selection.id);
    case 'juz':
      return getJuzPages(selection.id);
    case 'all':
      return [...ALL_PAGES];
  }
}

/** Another sura or juz that loses audio because it shares deleted pages. */
export type SharedLoss = { kind: 'sura' | 'juz'; id: number; pages: number[] };

export type DeleteImpact = {
  /** Pages that have audio on disk and will lose it. */
  pages: number[];
  /** Other suras (for a sura) or juz (for a juz) on those pages. */
  sharedLosses: SharedLoss[];
};

/**
 * What deleting `selection` removes. Only pages that actually hold audio
 * count, so the confirmation never mentions a sura that has nothing to lose.
 */
export function getDeleteImpact(
  selection: DownloadSelection,
  pageHasAudio: (page: number) => boolean,
): DeleteImpact {
  const pages = pagesOfSelection(selection).filter(pageHasAudio);
  if (selection.kind !== 'sura' && selection.kind !== 'juz') {
    return { pages, sharedLosses: [] };
  }

  const neighboursOf = selection.kind === 'sura' ? getPageSuras : getPageJuzs;
  const losses = new Map<number, number[]>();
  for (const page of pages) {
    for (const id of neighboursOf(page)) {
      if (id === selection.id) continue;
      const list = losses.get(id) ?? [];
      list.push(page);
      losses.set(id, list);
    }
  }

  const sharedLosses = [...losses.entries()]
    .sort(([a], [b]) => a - b)
    .map(([id, lossPages]) => ({
      kind: selection.kind as 'sura' | 'juz',
      id,
      pages: lossPages,
    }));
  return { pages, sharedLosses };
}
