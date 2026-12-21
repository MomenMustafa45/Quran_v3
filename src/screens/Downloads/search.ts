import {
  JUZ_COUNT,
  PAGE_COUNT,
  SURA_COUNT,
  getJuzPageRange,
  getSuraName,
  getSuraPageRange,
} from '../../audio/quranAudioIndex';

/**
 * Search for the Downloads lists. Pure, so it is unit tested.
 *
 * Arabic is normalized for matching only: diacritics and tatweel are
 * removed, أ إ آ ٱ become ا, ة becomes ه and ى becomes ي. Alefs are kept
 * (unlike the Quran word search normalizer), so "الانسان" still matches.
 * Arabic-Indic and Persian digits are read as Western digits.
 */

// Tashkeel, Quranic annotation marks, superscript alef, tatweel.
const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
const ARABIC_DIGITS = /[٠-٩]/g;
const PERSIAN_DIGITS = /[۰-۹]/g;
const PUNCTUATION = /[.,،:;؛\-–—_()«»"'!?؟/\\]/g;

export function toWesternDigits(text: string): string {
  return text
    .replace(ARABIC_DIGITS, d => String(d.charCodeAt(0) - 0x0660))
    .replace(PERSIAN_DIGITS, d => String(d.charCodeAt(0) - 0x06f0));
}

export function normalizeArabic(text: string): string {
  return toWesternDigits(text)
    .replace(DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(PUNCTUATION, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Words that only name the kind of thing searched for ("سورة 18"). */
const NOISE_WORDS: Record<SearchTab, string[]> = {
  suras: ['سوره', 'سور', 'رقم'],
  juz: ['الجزء', 'جزء', 'الاجزاء', 'اجزاء', 'رقم', 'سوره'],
  // Not "ص": it is also the name of sura 38.
  pages: ['الصفحه', 'صفحه', 'الصفحات', 'صفحات', 'رقم', 'سوره'],
};

export type SearchTab = 'pages' | 'juz' | 'suras';

/** Normalized query without the noise words of its tab. */
export function cleanQuery(query: string, tab: SearchTab): string {
  const noise = NOISE_WORDS[tab];
  return normalizeArabic(query)
    .split(' ')
    .filter(word => word && !noise.includes(word))
    .join(' ');
}

const SURA_KEYS: string[] = Array.from({ length: SURA_COUNT }, (_, i) =>
  normalizeArabic(getSuraName(i + 1)),
);

/** Numbers 1..max that equal or start with `digits` ("6" -> 6, 60-69, 600-604). */
function numbersStartingWith(digits: string, max: number): number[] {
  const out: number[] = [];
  for (let n = 1; n <= max; n++) {
    if (String(n).startsWith(digits)) out.push(n);
  }
  return out;
}

const isNumberQuery = (q: string) => /^\d+$/.test(q);

const withoutAl = (word: string) => word.replace(/^ال/, '');

/**
 * Suras whose name contains the query (as typed, or without "ال"), best
 * first: exact name, then names that start with it, then the rest.
 */
export function matchSuraNames(query: string): number[] {
  if (!query) return [];
  const bare = withoutAl(query);
  const ranked: Array<[number, number]> = [];
  SURA_KEYS.forEach((key, i) => {
    const keyBare = withoutAl(key);
    let rank = -1;
    if (key === query || keyBare === bare) rank = 0;
    else if (key.startsWith(query) || (bare && keyBare.startsWith(bare)))
      rank = 1;
    else if (key.includes(query) || (bare && key.includes(bare))) rank = 2;
    if (rank >= 0) ranked.push([rank, i + 1]);
  });
  return ranked.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(r => r[1]);
}

/** Juz known by their opening words. */
const JUZ_ALIASES: Record<number, string> = {
  28: normalizeArabic('قد سمع'),
  29: normalizeArabic('تبارك'),
  30: normalizeArabic('عم'),
};

export type SearchResult = {
  /** Sura, juz or page numbers, in list order. */
  ids: number[];
  /** Sura matches that explain the results, e.g. pages of سورة الكهف. */
  viaSuras: number[];
};

const ALL = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/** null when the query is empty (show everything). */
export function searchDownloads(
  rawQuery: string,
  tab: SearchTab,
): SearchResult | null {
  const query = cleanQuery(rawQuery, tab);
  if (!query) {
    // Only noise words ("سورة"): the full list, not "no results".
    return normalizeArabic(rawQuery)
      ? { ids: ALL(countOf(tab)), viaSuras: [] }
      : null;
  }

  if (isNumberQuery(query)) {
    return { ids: numbersStartingWith(query, countOf(tab)), viaSuras: [] };
  }

  const suras = matchSuraNames(query);
  switch (tab) {
    case 'suras':
      return { ids: suras, viaSuras: [] };
    case 'juz': {
      const ids = ALL(JUZ_COUNT).filter(
        juz => JUZ_ALIASES[juz] === query || surasInJuz(juz, suras).length > 0,
      );
      return { ids, viaSuras: suras };
    }
    case 'pages': {
      const pages = new Set<number>();
      for (const sura of suras) {
        const [from, to] = getSuraPageRange(sura);
        for (let p = from; p <= to; p++) pages.add(p);
      }
      return { ids: [...pages].sort((a, b) => a - b), viaSuras: suras };
    }
  }
}

function countOf(tab: SearchTab) {
  switch (tab) {
    case 'suras':
      return SURA_COUNT;
    case 'juz':
      return JUZ_COUNT;
    case 'pages':
      return PAGE_COUNT;
  }
}

/** The suras of `viaSuras` that lie in a juz, for "فيه سورة الكهف". */
export function surasInJuz(juz: number, suras: number[]): number[] {
  const [from, to] = getJuzPageRange(juz);
  return suras.filter(sura => {
    const [sFrom, sTo] = getSuraPageRange(sura);
    return sFrom <= to && sTo >= from;
  });
}
