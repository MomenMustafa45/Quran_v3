import {
  createFavoritesStore,
  parseFavorites,
} from '../../src/services/favorites/favoritesStore';
import { formatAddedAt } from '../../src/screens/Favorites/formatAddedAt';

const makeStore = (initial?: string) => {
  let saved = initial;
  let clock = 1000;
  const store = createFavoritesStore(
    { read: () => saved, write: json => (saved = json) },
    () => clock++,
  );
  return { store, saved: () => saved };
};

describe('favorites store', () => {
  it('toggles a page and persists it', () => {
    const { store, saved } = makeStore();
    expect(store.toggle(12)).toBe(true);
    expect(store.has(12)).toBe(true);
    expect(JSON.parse(saved()!)).toEqual([{ page: 12, addedAt: 1000 }]);
    expect(store.toggle(12)).toBe(false);
    expect(store.getAll()).toEqual([]);
  });

  it('keeps newest first and ignores duplicates and invalid pages', () => {
    const { store } = makeStore();
    store.add(1);
    store.add(300);
    store.add(1);
    store.add(0);
    store.add(605);
    expect(store.getAll().map(f => f.page)).toEqual([300, 1]);
  });

  it('restores a removed entry in its original place', () => {
    const { store } = makeStore();
    store.add(5);
    store.add(6);
    store.add(7);
    const removed = store.remove(6)!;
    expect(store.getAll().map(f => f.page)).toEqual([7, 5]);
    store.restore(removed);
    expect(store.getAll().map(f => f.page)).toEqual([7, 6, 5]);
  });

  it('notifies subscribers and keeps the same array when unchanged', () => {
    const { store } = makeStore();
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    const before = store.getAll();
    store.remove(42);
    expect(store.getAll()).toBe(before);
    store.add(42);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.add(43);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('survives corrupt or hand-edited storage', () => {
    expect(parseFavorites('not json')).toEqual([]);
    expect(parseFavorites('{"page":1}')).toEqual([]);
    expect(
      parseFavorites(
        JSON.stringify([
          { page: 3, addedAt: 1 },
          { page: 3, addedAt: 9 },
          { page: 'x' },
          { page: 10, addedAt: 5 },
        ]),
      ),
    ).toEqual([
      { page: 10, addedAt: 5 },
      { page: 3, addedAt: 1 },
    ]);
  });
});

describe('formatAddedAt', () => {
  const now = new Date(2026, 11, 21, 15, 0).getTime();
  const daysAgo = (n: number) => new Date(2026, 11, 21 - n, 9, 0).getTime();

  it('reads naturally', () => {
    expect(formatAddedAt(daysAgo(0), now)).toBe('أُضيفت اليوم');
    expect(formatAddedAt(daysAgo(1), now)).toBe('أُضيفت أمس');
    expect(formatAddedAt(daysAgo(2), now)).toBe('أُضيفت منذ يومين');
    expect(formatAddedAt(daysAgo(4), now)).toBe('أُضيفت منذ 4 أيام');
    expect(formatAddedAt(daysAgo(30), now)).toBe('أُضيفت 21/11/2026');
  });
});
