/**
 * Finds which words of an ayah a search query refers to.
 *
 * Search runs on the ayah's plain text (Ayats.text_arabic, no diacritics),
 * but the page renders individual Words whose text is Uthmani script. The
 * two spell some words differently (ٱلصَّلَوٰةَ vs الصلاة, يَٰٓأَيُّهَا vs
 * يا ايها) and do not even split words the same way, so the query cannot be
 * matched against words directly.
 *
 * Instead both texts are reduced to a consonant skeleton, the query is found
 * in the plain skeleton, and that skeleton is aligned character by character
 * (edit distance) with the Uthmani one, which maps each matched character to
 * the word it belongs to.
 */

export type SearchableWord = {
  word_id: number;
  text_uthmani: string;
};

const SMALL_HIGH_YEH = /ۧ/g;
// Harakat, tanween, Quranic annotation marks, superscript alef, tatweel.
const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
// Alef is written inconsistently between the two scripts, so drop it.
const ALEFS = /[ٱأإآا]/g;

export const normalizeArabic = (text: string): string =>
  (text || '')
    .replace(SMALL_HIGH_YEH, 'ي')
    .replace(DIACRITICS, '')
    .replace(ALEFS, '')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/\s+/g, '');

/** For each character of `from`, the index of the aligned character in `to`. */
const alignSkeletons = (from: string, to: string): Int32Array => {
  const n = from.length;
  const m = to.length;
  const width = m + 1;
  const dist = new Uint16Array((n + 1) * width);

  for (let i = 0; i <= n; i++) dist[i * width] = i;
  for (let j = 0; j <= m; j++) dist[j] = j;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = from[i - 1] === to[j - 1] ? 0 : 1;
      dist[i * width + j] = Math.min(
        dist[(i - 1) * width + j - 1] + cost,
        dist[(i - 1) * width + j] + 1,
        dist[i * width + j - 1] + 1,
      );
    }
  }

  const map = new Int32Array(n).fill(0);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const cost = from[i - 1] === to[j - 1] ? 0 : 1;
    const here = dist[i * width + j];
    if (here === dist[(i - 1) * width + j - 1] + cost) {
      map[i - 1] = j - 1;
      i--;
      j--;
    } else if (here === dist[(i - 1) * width + j] + 1) {
      map[i - 1] = j - 1;
      i--;
    } else {
      j--;
    }
  }
  return map;
};

export const findSearchWordIds = (
  query: string,
  ayahPlainText: string,
  words: SearchableWord[],
): number[] => {
  const needle = normalizeArabic(query);
  const plain = normalizeArabic(ayahPlainText);
  if (!needle || !plain || words.length === 0) return [];

  let uthmani = '';
  const wordIndexOfChar: number[] = [];
  words.forEach((word, index) => {
    const skeleton = normalizeArabic(word.text_uthmani);
    uthmani += skeleton;
    for (let k = 0; k < skeleton.length; k++) wordIndexOfChar.push(index);
  });
  if (!uthmani) return [];

  const plainToUthmani = alignSkeletons(plain, uthmani);

  const matched = new Set<number>();
  let from = 0;
  let at = plain.indexOf(needle, from);
  while (at !== -1) {
    for (let k = at; k < at + needle.length; k++) {
      matched.add(wordIndexOfChar[plainToUthmani[k]]);
    }
    from = at + 1;
    at = plain.indexOf(needle, from);
  }

  return [...matched].sort((a, b) => a - b).map(index => words[index].word_id);
};
