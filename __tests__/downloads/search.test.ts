import {
  cleanQuery,
  matchSuraNames,
  normalizeArabic,
  searchDownloads,
  surasInJuz,
  toWesternDigits,
} from '../../src/screens/Downloads/search';
import {
  getSuraPageRange,
  getJuzPageRange,
} from '../../src/audio/quranAudioIndex';

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('normalizeArabic', () => {
  it('reads Arabic-Indic and Persian digits as Western', () => {
    expect(toWesternDigits('١٨')).toBe('18');
    expect(toWesternDigits('۶۰۴')).toBe('604');
    expect(normalizeArabic('صفحة ٢٥')).toBe('صفحه 25');
  });

  it('removes diacritics and tatweel', () => {
    expect(normalizeArabic('ٱلْبَقَرَةِ')).toBe('البقره');
    expect(normalizeArabic('الكـــهف')).toBe('الكهف');
  });

  it('treats أ إ آ ا (and ٱ) as one letter, ة/ه and ى/ي as the same', () => {
    expect(normalizeArabic('أإآٱا')).toBe('ااااا');
    expect(normalizeArabic('الفاتحة')).toBe(normalizeArabic('الفاتحه'));
    expect(normalizeArabic('الضحى')).toBe(normalizeArabic('الضحي'));
  });

  it('keeps alefs (unlike the word-search normalizer)', () => {
    expect(normalizeArabic('الانسان')).toBe('الانسان');
  });

  it('collapses spaces and punctuation', () => {
    expect(normalizeArabic('  سورة   «الكهف»، ')).toBe('سوره الكهف');
  });
});

describe('cleanQuery', () => {
  it('ignores the word سورة', () => {
    expect(cleanQuery('سورة البقرة', 'suras')).toBe('البقره');
    expect(cleanQuery('سوره ١٨', 'suras')).toBe('18');
  });

  it('ignores the kind word of each tab', () => {
    expect(cleanQuery('الجزء ٣٠', 'juz')).toBe('30');
    expect(cleanQuery('صفحة 50', 'pages')).toBe('50');
  });

  it('keeps ص on the pages tab: it is also a sura name', () => {
    expect(cleanQuery('ص', 'pages')).toBe('ص');
  });
});

describe('matchSuraNames', () => {
  it('matches with or without ال, any hamza form, ة or ه', () => {
    expect(matchSuraNames(cleanQuery('البقرة', 'suras'))).toEqual([2]);
    expect(matchSuraNames(cleanQuery('بقره', 'suras'))).toEqual([2]);
    expect(matchSuraNames(cleanQuery('الاسراء', 'suras'))).toEqual([17]);
    expect(matchSuraNames(cleanQuery('إبراهيم', 'suras'))).toEqual([14]);
    expect(matchSuraNames(cleanQuery('الإنسان', 'suras'))).toEqual([76]);
  });

  it('ranks the exact name first', () => {
    const result = matchSuraNames(cleanQuery('ص', 'suras'));
    expect(result[0]).toBe(38);
    expect(result).toContain(37); // الصافات
    expect(result.length).toBeGreaterThan(1);
  });
});

describe('searchDownloads', () => {
  it('returns null for an empty query (show everything)', () => {
    expect(searchDownloads('', 'pages')).toBeNull();
    expect(searchDownloads('   ', 'suras')).toBeNull();
  });

  it('a query of only noise words shows the whole list', () => {
    expect(searchDownloads('سورة', 'suras')?.ids).toHaveLength(114);
  });

  describe('suras tab', () => {
    it('finds a sura by number, Arabic or Western digits', () => {
      expect(searchDownloads('18', 'suras')?.ids).toEqual([18]);
      expect(searchDownloads('١٨', 'suras')?.ids).toEqual([18]);
      expect(searchDownloads('سورة ١٨', 'suras')?.ids).toEqual([18]);
    });

    it('numbers also match as a prefix while typing', () => {
      expect(searchDownloads('11', 'suras')?.ids).toEqual([
        11, 110, 111, 112, 113, 114,
      ]);
    });

    it('finds a sura by name, ignoring diacritics and "سورة"', () => {
      expect(searchDownloads('سورة الكَهْف', 'suras')?.ids).toEqual([18]);
      expect(searchDownloads('يس', 'suras')?.ids).toContain(36);
    });

    it('returns no ids for unknown text', () => {
      expect(searchDownloads('xyz', 'suras')?.ids).toEqual([]);
      expect(searchDownloads('115', 'suras')?.ids).toEqual([]);
    });
  });

  describe('juz tab', () => {
    it('finds a juz by number', () => {
      expect(searchDownloads('٣٠', 'juz')?.ids).toEqual([30]);
      expect(searchDownloads('الجزء 3', 'juz')?.ids).toEqual([3, 30]);
    });

    it('finds the juz that contain a sura', () => {
      // Al-Baqarah spans juz 1 to 3.
      expect(searchDownloads('البقرة', 'juz')?.ids).toEqual([1, 2, 3]);
      expect(searchDownloads('الكهف', 'juz')?.ids).toEqual([15, 16]);
      expect(searchDownloads('الملك', 'juz')?.ids).toEqual([29]);
    });

    it('knows juz by their opening words', () => {
      // "عم" also matches آل عمران (juz 3-4), which is fine.
      expect(searchDownloads('عم', 'juz')?.ids).toContain(30);
      expect(searchDownloads('تبارك', 'juz')?.ids).toEqual([29]);
    });

    it('surasInJuz names the matched sura of a juz', () => {
      expect(surasInJuz(16, [18])).toEqual([18]);
      expect(surasInJuz(17, [18])).toEqual([]);
    });
  });

  describe('pages tab', () => {
    it('finds a page by number, as a prefix while typing', () => {
      expect(searchDownloads('604', 'pages')?.ids).toEqual([604]);
      expect(searchDownloads('٦٠', 'pages')?.ids).toEqual([
        60, 600, 601, 602, 603, 604,
      ]);
      expect(searchDownloads('605', 'pages')?.ids).toEqual([]);
    });

    it("a sura name shows that sura's pages", () => {
      const [from, to] = getSuraPageRange(18);
      const result = searchDownloads('سورة الكهف', 'pages');
      expect(result?.ids).toEqual(range(from, to));
      expect(result?.viaSuras).toEqual([18]);
    });

    it('pages shared by two matched suras appear once, in order', () => {
      // الفلق and الناس share page 604.
      const result = searchDownloads('ال', 'pages');
      const ids = result?.ids ?? [];
      expect(new Set(ids).size).toBe(ids.length);
      expect([...ids].sort((a, b) => a - b)).toEqual(ids);
    });

    it('works with ص, sura 38', () => {
      const [from, to] = getSuraPageRange(38);
      expect(searchDownloads('ص', 'pages')?.ids).toEqual(
        expect.arrayContaining(range(from, to)),
      );
    });
  });

  it('juz page ranges used by the search are consistent', () => {
    const [from, to] = getJuzPageRange(30);
    expect(to).toBe(604);
    expect(from).toBeLessThan(to);
  });
});
