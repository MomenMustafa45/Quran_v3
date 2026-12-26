/**
 * Synchronous lookups over the Quran's audio files, built from the generated
 * tables in quranAudioData.ts (see scripts/generate-quran-audio-index.js).
 *
 * A page's audio is every ayah recitation on it ("SSSAAA.mp3") plus every
 * word of those ayahs ("SSS_AAA_WWW.mp3"). No ayah spans two pages, so each
 * file belongs to exactly one page.
 */
import {
  AYAH_AUDIO_URL_PREFIX,
  AYAH_WORD_COUNTS,
  JUZ_FIRST_AYAH,
  PAGE_FIRST_AYAH,
  SURA_AYAH_COUNTS,
  SURA_NAMES,
  WORD_AUDIO_URL_PREFIX,
} from './quranAudioData';

export const PAGE_COUNT = PAGE_FIRST_AYAH.length; // 604
export const SURA_COUNT = SURA_AYAH_COUNTS.length; // 114
export const JUZ_COUNT = JUZ_FIRST_AYAH.length; // 30
const AYAH_COUNT = AYAH_WORD_COUNTS.length; // 6236

export type AudioFile = { name: string; url: string };

// ---------------------------------------------------------------------------
// Derived tables (index 0 unused where 1-based ids are natural)

/** SURA_FIRST_AYAH[s] = ayah id of ayah 1 of sura s. */
const SURA_FIRST_AYAH = new Uint16Array(SURA_COUNT + 2);
/** AYAH_SURA[id], AYAH_NUMBER[id], AYAH_PAGE[id], AYAH_JUZ[id]. */
const AYAH_SURA = new Uint8Array(AYAH_COUNT + 1);
const AYAH_NUMBER = new Uint16Array(AYAH_COUNT + 1);
const AYAH_PAGE = new Uint16Array(AYAH_COUNT + 1);
const AYAH_JUZ = new Uint8Array(AYAH_COUNT + 1);
/** PAGE_FILE_COUNT[p] = number of audio files of page p. */
const PAGE_FILE_COUNT = new Uint16Array(PAGE_COUNT + 1);

(function buildTables() {
  let id = 1;
  for (let s = 1; s <= SURA_COUNT; s++) {
    SURA_FIRST_AYAH[s] = id;
    for (let a = 1; a <= SURA_AYAH_COUNTS[s - 1]; a++, id++) {
      AYAH_SURA[id] = s;
      AYAH_NUMBER[id] = a;
    }
  }
  SURA_FIRST_AYAH[SURA_COUNT + 1] = id;

  for (let p = 1; p <= PAGE_COUNT; p++) {
    const [first, last] = getPageAyahRange(p);
    let files = 0;
    for (let a = first; a <= last; a++) {
      AYAH_PAGE[a] = p;
      files += 1 + AYAH_WORD_COUNTS[a - 1];
    }
    PAGE_FILE_COUNT[p] = files;
  }

  for (let j = 1; j <= JUZ_COUNT; j++) {
    const first = JUZ_FIRST_AYAH[j - 1];
    const last = j < JUZ_COUNT ? JUZ_FIRST_AYAH[j] - 1 : AYAH_COUNT;
    for (let a = first; a <= last; a++) {
      AYAH_JUZ[a] = j;
    }
  }
})();

// ---------------------------------------------------------------------------
// File names and URLs

const pad3 = (n: number) => String(n).padStart(3, '0');

export const ayahFileName = (sura: number, ayah: number) =>
  `${pad3(sura)}${pad3(ayah)}.mp3`;

export const wordFileName = (sura: number, ayah: number, word: number) =>
  `${pad3(sura)}_${pad3(ayah)}_${pad3(word)}.mp3`;

const AYAH_FILE_PATTERN = /^(\d{3})(\d{3})\.mp3$/;
const WORD_FILE_PATTERN = /^(\d{3})_(\d{3})_(\d{3})\.mp3$/;

/** True for the two audio name patterns, the only files downloads own. */
export const isAudioFileName = (name: string) =>
  AYAH_FILE_PATTERN.test(name) || WORD_FILE_PATTERN.test(name);

type ParsedAudioName =
  | { kind: 'ayah'; sura: number; ayah: number }
  | { kind: 'word'; sura: number; ayah: number; word: number };

export function parseAudioFileName(name: string): ParsedAudioName | null {
  const word = WORD_FILE_PATTERN.exec(name);
  if (word) {
    return {
      kind: 'word',
      sura: Number(word[1]),
      ayah: Number(word[2]),
      word: Number(word[3]),
    };
  }
  const ayah = AYAH_FILE_PATTERN.exec(name);
  if (ayah) {
    return { kind: 'ayah', sura: Number(ayah[1]), ayah: Number(ayah[2]) };
  }
  return null;
}

/** Global ayah id of a parsed name, or null if it names no real file. */
function ayahIdOf(parsed: ParsedAudioName): number | null {
  const { sura, ayah } = parsed;
  if (sura < 1 || sura > SURA_COUNT) return null;
  if (ayah < 1 || ayah > SURA_AYAH_COUNTS[sura - 1]) return null;
  const id = SURA_FIRST_AYAH[sura] + ayah - 1;
  if (
    parsed.kind === 'word' &&
    (parsed.word < 1 || parsed.word > AYAH_WORD_COUNTS[id - 1])
  ) {
    return null;
  }
  return id;
}

/** Page an audio file belongs to, or null if the name is not a Quran file. */
export function pageOfAudioFile(name: string): number | null {
  const parsed = parseAudioFileName(name);
  if (!parsed) return null;
  const id = ayahIdOf(parsed);
  return id === null ? null : AYAH_PAGE[id];
}

/** Remote URL of an audio file name, or null if it names no real file. */
export function audioUrlForFileName(name: string): string | null {
  const parsed = parseAudioFileName(name);
  if (!parsed || ayahIdOf(parsed) === null) return null;
  return parsed.kind === 'ayah'
    ? `${AYAH_AUDIO_URL_PREFIX}${name}`
    : `${WORD_AUDIO_URL_PREFIX}${name}`;
}

// ---------------------------------------------------------------------------
// Pages

export const isValidPage = (page: number) =>
  Number.isInteger(page) && page >= 1 && page <= PAGE_COUNT;

/** [first, last] global ayah ids on a page. */
export function getPageAyahRange(page: number): [number, number] {
  const first = PAGE_FIRST_AYAH[page - 1];
  const last = page < PAGE_COUNT ? PAGE_FIRST_AYAH[page] - 1 : AYAH_COUNT;
  return [first, last];
}

export const getPageFileCount = (page: number) => PAGE_FILE_COUNT[page];

/** Every audio file of a page, each ayah's recitation followed by its words. */
export function getPageAudioFiles(page: number): AudioFile[] {
  const files: AudioFile[] = [];
  const [first, last] = getPageAyahRange(page);
  for (let id = first; id <= last; id++) {
    const sura = AYAH_SURA[id];
    const ayah = AYAH_NUMBER[id];
    const ayahName = ayahFileName(sura, ayah);
    files.push({ name: ayahName, url: `${AYAH_AUDIO_URL_PREFIX}${ayahName}` });
    const words = AYAH_WORD_COUNTS[id - 1];
    for (let w = 1; w <= words; w++) {
      const name = wordFileName(sura, ayah, w);
      files.push({ name, url: `${WORD_AUDIO_URL_PREFIX}${name}` });
    }
  }
  return files;
}

/** Suras with at least one ayah on the page, in order. */
export function getPageSuras(page: number): number[] {
  const [first, last] = getPageAyahRange(page);
  const result: number[] = [];
  for (let s = AYAH_SURA[first]; s <= AYAH_SURA[last]; s++) result.push(s);
  return result;
}

/** Juz with at least one ayah on the page, in order. */
export function getPageJuzs(page: number): number[] {
  const [first, last] = getPageAyahRange(page);
  const result: number[] = [];
  for (let j = AYAH_JUZ[first]; j <= AYAH_JUZ[last]; j++) result.push(j);
  return result;
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

// ---------------------------------------------------------------------------
// Suras and juz: every page that holds any part of them

export function getSuraPageRange(sura: number): [number, number] {
  const first = SURA_FIRST_AYAH[sura];
  const last = SURA_FIRST_AYAH[sura + 1] - 1;
  return [AYAH_PAGE[first], AYAH_PAGE[last]];
}

export const getSuraPages = (sura: number) => range(...getSuraPageRange(sura));

export function getJuzPageRange(juz: number): [number, number] {
  const first = JUZ_FIRST_AYAH[juz - 1];
  const last = juz < JUZ_COUNT ? JUZ_FIRST_AYAH[juz] - 1 : AYAH_COUNT;
  return [AYAH_PAGE[first], AYAH_PAGE[last]];
}

export const getJuzPages = (juz: number) => range(...getJuzPageRange(juz));

export const getSuraName = (sura: number) => SURA_NAMES[sura - 1] ?? '';

export const AYAH_TOTAL = AYAH_COUNT;

export type AyahLocation = { sura: number; ayah: number; page: number };

/** Sura, ayah number and page of an ayah id (1..6236); null if invalid. */
export function getAyahLocation(id: number): AyahLocation | null {
  if (!Number.isInteger(id) || id < 1 || id > AYAH_COUNT) return null;
  return { sura: AYAH_SURA[id], ayah: AYAH_NUMBER[id], page: AYAH_PAGE[id] };
}

export const ALL_PAGES: readonly number[] = range(1, PAGE_COUNT);
