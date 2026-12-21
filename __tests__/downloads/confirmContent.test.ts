import {
  DiskFacts,
  cancelAllFacts,
  deleteConfirmationText,
  downloadAllFacts,
} from '../../src/screens/Downloads/confirmContent';
import { getSuraPages } from '../../src/audio/quranAudioIndex';

const MB = 1024 * 1024;

/** Disk where the given pages have audio, 2 MB each. */
const diskWith = (pages: number[]): DiskFacts => {
  const set = new Set(pages);
  return {
    pageHasAudio: p => set.has(p),
    pageBytes: p => (set.has(p) ? 2 * MB : 0),
    totalBytes: set.size * 2 * MB,
  };
};

describe('deleteConfirmationText', () => {
  it('returns null when there is nothing to delete', () => {
    expect(
      deleteConfirmationText({ kind: 'sura', id: 18 }, diskWith([])),
    ).toBeNull();
    expect(deleteConfirmationText({ kind: 'all' }, diskWith([]))).toBeNull();
  });

  it('a sura: title, page count, bytes, and the page numbers when few', () => {
    const text = deleteConfirmationText(
      { kind: 'sura', id: 113 },
      diskWith([604]),
    )!;
    expect(text.title).toBe('حذف صوتيات سورة الفلق؟');
    expect(text.impact.pages).toEqual([604]);
    const values = text.facts.map(f => f.value);
    expect(values).toContain('صفحة واحدة');
    expect(values).toContain('2.0 MB');
    expect(values).toContain('604');
  });

  it('names the suras that share a page, with their pages', () => {
    // Sura 11 shares page 221 with sura 10 and page 235 with sura 12.
    const text = deleteConfirmationText(
      { kind: 'sura', id: 11 },
      diskWith(getSuraPages(11)),
    )!;
    expect(text.losses).not.toBeNull();
    expect(text.losses!.title).toContain('سور أخرى');
    expect(text.losses!.items).toEqual([
      { title: 'سورة يونس', detail: 'صفحة 221' },
      { title: 'سورة يوسف', detail: 'صفحة 235' },
    ]);
  });

  it('only warns about shared pages that actually have audio', () => {
    const pages = getSuraPages(11).filter(p => p !== 221);
    const text = deleteConfirmationText(
      { kind: 'sura', id: 11 },
      diskWith(pages),
    )!;
    expect(text.losses!.items.map(i => i.title)).toEqual(['سورة يوسف']);
  });

  it('a juz names the other juz on its shared page', () => {
    const text = deleteConfirmationText(
      { kind: 'juz', id: 4 },
      diskWith([62, 63]),
    )!;
    expect(text.losses!.title).toContain('أجزاء أخرى');
    expect(text.losses!.items).toEqual([
      { title: 'الجزء 3', detail: 'صفحة 62' },
    ]);
  });

  it('a page shows its size only, no losses list', () => {
    const text = deleteConfirmationText(
      { kind: 'page', id: 50 },
      diskWith([50]),
    )!;
    expect(text.title).toBe('حذف صوتيات صفحة 50؟');
    expect(text.facts).toHaveLength(1);
    expect(text.facts[0].value).toBe('2.0 MB');
    expect(text.losses).toBeNull();
  });

  it('delete all uses the total bytes on disk and counts pages', () => {
    const disk = { ...diskWith([1, 2, 3]), totalBytes: 3 * 1024 * MB };
    const text = deleteConfirmationText({ kind: 'all' }, disk)!;
    expect(text.title).toBe('حذف صوتيات المصحف كاملًا؟');
    const values = text.facts.map(f => f.value);
    expect(values).toContain('3 صفحات');
    expect(values).toContain('3.00 GB');
    expect(text.impact.pages).toEqual([1, 2, 3]);
  });

  it('always says the Quran text stays', () => {
    const text = deleteConfirmationText(
      { kind: 'page', id: 1 },
      diskWith([1]),
    )!;
    expect(text.message).toContain('نص المصحف');
  });
});

describe('downloadAllFacts / cancelAllFacts', () => {
  it('download all gives remaining pages and files, no invented size', () => {
    const facts = downloadAllFacts(604, 83665);
    expect(facts.map(f => f.value)).toEqual(['604 صفحات', '83,665 ملفًا']);
  });

  it('cancel all gives pages left, and saved files when any', () => {
    expect(cancelAllFacts(3, 0).map(f => f.value)).toEqual(['3 صفحات']);
    expect(cancelAllFacts(1, 120)).toHaveLength(2);
  });
});
