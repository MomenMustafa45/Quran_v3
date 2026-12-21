import {
  getDeleteImpact,
  pagesOfSelection,
} from '../../src/services/downloads/selection';

const everyPage = () => true;

describe('delete impact of shared pages', () => {
  it('names the neighbouring suras that lose audio', () => {
    // Hud (221-235) shares 221 with Yunus and 235 with Yusuf.
    const impact = getDeleteImpact({ kind: 'sura', id: 11 }, everyPage);
    expect(impact.pages).toHaveLength(15);
    expect(impact.sharedLosses).toEqual([
      { kind: 'sura', id: 10, pages: [221] },
      { kind: 'sura', id: 12, pages: [235] },
    ]);
    expect(
      getDeleteImpact({ kind: 'sura', id: 5 }, everyPage).sharedLosses,
    ).toEqual([{ kind: 'sura', id: 4, pages: [106] }]);
    // Al Imran ends on 76 and an-Nisa starts on 77: nothing shared there.
    expect(
      getDeleteImpact({ kind: 'sura', id: 3 }, everyPage).sharedLosses,
    ).toEqual([]);
  });

  it('only mentions shared pages that actually hold audio', () => {
    const impact = getDeleteImpact(
      { kind: 'sura', id: 11 },
      page => page !== 221,
    );
    expect(impact.pages).toHaveLength(14);
    expect(impact.sharedLosses).toEqual([
      { kind: 'sura', id: 12, pages: [235] },
    ]);
  });

  it('reports nothing to delete when no page has audio', () => {
    const impact = getDeleteImpact({ kind: 'sura', id: 4 }, () => false);
    expect(impact).toEqual({ pages: [], sharedLosses: [] });
  });

  it('lists every other sura on a shared page', () => {
    const impact = getDeleteImpact({ kind: 'sura', id: 113 }, everyPage);
    expect(impact.pages).toEqual([604]);
    expect(impact.sharedLosses.map(l => l.id)).toEqual([112, 114]);
  });

  it('names the neighbouring juz across a boundary page', () => {
    const impact = getDeleteImpact({ kind: 'juz', id: 4 }, everyPage);
    expect(impact.sharedLosses).toEqual([{ kind: 'juz', id: 3, pages: [62] }]);
    const juz3 = getDeleteImpact({ kind: 'juz', id: 3 }, everyPage);
    expect(juz3.sharedLosses).toEqual([{ kind: 'juz', id: 4, pages: [62] }]);
  });

  it('has no shared warning for a juz without boundary pages', () => {
    expect(
      getDeleteImpact({ kind: 'juz', id: 1 }, everyPage).sharedLosses,
    ).toEqual([]);
  });

  it('has no shared warning for a single page or everything', () => {
    expect(getDeleteImpact({ kind: 'page', id: 604 }, everyPage)).toEqual({
      pages: [604],
      sharedLosses: [],
    });
    const all = getDeleteImpact({ kind: 'all' }, everyPage);
    expect(all.pages).toHaveLength(604);
    expect(all.sharedLosses).toEqual([]);
  });

  it('expands selections to whole pages', () => {
    expect(pagesOfSelection({ kind: 'page', id: 9 })).toEqual([9]);
    expect(pagesOfSelection({ kind: 'sura', id: 1 })).toEqual([1]);
    expect(pagesOfSelection({ kind: 'juz', id: 30 })).toHaveLength(23);
    expect(pagesOfSelection({ kind: 'all' })).toHaveLength(604);
  });
});
