import {
  getPageJuzs,
  getPageSuras,
  getSuraName,
  isValidPage,
} from '../audio/quranAudioIndex';

export type PageLocation = {
  /** Suras with ayahs on the page, in order (the first is at the top). */
  suraNames: string[];
  /** The juz at the top of the page. */
  juz: number;
};

/** Where a page is in the Mushaf, without touching the database. */
export function getPageLocation(page: number): PageLocation {
  if (!isValidPage(page)) return { suraNames: [], juz: 0 };
  return {
    suraNames: getPageSuras(page).map(getSuraName),
    juz: getPageJuzs(page)[0] ?? 0,
  };
}
