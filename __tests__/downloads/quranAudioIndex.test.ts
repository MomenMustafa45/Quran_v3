import {
  ALL_PAGES,
  JUZ_COUNT,
  PAGE_COUNT,
  SURA_COUNT,
  audioUrlForFileName,
  getJuzPages,
  getPageAudioFiles,
  getPageFileCount,
  getPageJuzs,
  getPageSuras,
  getSuraName,
  getSuraPages,
  isAudioFileName,
  pageOfAudioFile,
} from '../../src/audio/quranAudioIndex';
import { TOTAL_AUDIO_FILES } from '../../src/audio/quranAudioData';

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('page audio files', () => {
  it('covers all 83,665 files exactly once across the 604 pages', () => {
    expect(PAGE_COUNT).toBe(604);
    const names = new Set<string>();
    let total = 0;
    for (const page of ALL_PAGES) {
      const files = getPageAudioFiles(page);
      expect(files).toHaveLength(getPageFileCount(page));
      files.forEach(f => names.add(f.name));
      total += files.length;
    }
    expect(total).toBe(TOTAL_AUDIO_FILES);
    expect(total).toBe(83665);
    expect(names.size).toBe(total);
  });

  it('lists page 1 (al-Fatiha) as ayah files plus their words', () => {
    const files = getPageAudioFiles(1);
    expect(files).toHaveLength(36);
    expect(files[0]).toEqual({
      name: '001001.mp3',
      url: 'https://verses.quran.foundation/Alafasy/mp3/001001.mp3',
    });
    expect(files[1]).toEqual({
      name: '001_001_001.mp3',
      url: 'https://verses.quran.foundation/wbw/001_001_001.mp3',
    });
    expect(getPageFileCount(604)).toBe(73);
  });

  it('maps every file back to its page', () => {
    for (const page of [1, 2, 42, 300, 604]) {
      for (const file of getPageAudioFiles(page)) {
        expect(pageOfAudioFile(file.name)).toBe(page);
        expect(audioUrlForFileName(file.name)).toBe(file.url);
      }
    }
    expect(pageOfAudioFile('002255.mp3')).toBe(42); // Ayat al-Kursi
  });

  it('rejects names that are not Quran audio', () => {
    expect(isAudioFileName('001.ttf')).toBe(false);
    expect(isAudioFileName('001001.mp3')).toBe(true);
    expect(isAudioFileName('001_001_001.mp3')).toBe(true);
    expect(isAudioFileName('001001.mp3.part')).toBe(false);
    expect(pageOfAudioFile('115001.mp3')).toBeNull(); // no sura 115
    expect(pageOfAudioFile('001008.mp3')).toBeNull(); // al-Fatiha has 7
    expect(pageOfAudioFile('001_001_099.mp3')).toBeNull(); // no such word
    expect(audioUrlForFileName('readme.txt')).toBeNull();
  });
});

describe('pages of a sura', () => {
  it('includes every page holding any part of the sura', () => {
    expect(getSuraPages(1)).toEqual([1]);
    expect(getSuraPages(2)).toEqual(range(2, 49));
    expect(getSuraPages(3)).toEqual(range(50, 76));
    expect(getSuraPages(4)).toEqual(range(77, 106));
    expect(getSuraPages(5)).toEqual(range(106, 127)); // shares 106 with an-Nisa
    expect(getSuraPages(114)).toEqual([604]);
    expect(getSuraName(2)).toBe('البقرة');
  });

  it('covers the whole Quran, with 54 pages shared by several suras', () => {
    const covered = new Set<number>();
    for (let s = 1; s <= SURA_COUNT; s++)
      getSuraPages(s).forEach(p => covered.add(p));
    expect(covered.size).toBe(604);
    expect(ALL_PAGES.filter(p => getPageSuras(p).length > 1)).toHaveLength(54);
    expect(getPageSuras(604)).toEqual([112, 113, 114]);
  });
});

describe('pages of a juz', () => {
  it('includes every page holding any part of the juz', () => {
    expect(getJuzPages(1)).toEqual(range(1, 21));
    expect(getJuzPages(2)).toEqual(range(22, 41));
    expect(getJuzPages(30)).toEqual(range(582, 604));
  });

  it('finds the 4 pages that cross a juz boundary', () => {
    const shared = ALL_PAGES.filter(p => getPageJuzs(p).length > 1);
    expect(shared).toEqual([62, 121, 201, 502]);
    expect(getPageJuzs(62)).toEqual([3, 4]);
    expect(getJuzPages(3)).toContain(62);
    expect(getJuzPages(4)).toContain(62);
    const covered = new Set<number>();
    for (let j = 1; j <= JUZ_COUNT; j++)
      getJuzPages(j).forEach(p => covered.add(p));
    expect(covered.size).toBe(604);
  });
});
