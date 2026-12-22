import { isValidPage } from '../../audio/quranAudioIndex';

/** A bookmarked page. */
export type FavoritePage = { page: number; addedAt: number };

export type FavoritesPersistence = {
  read: () => string | undefined;
  write: (json: string) => void;
};

export type FavoritesStore = ReturnType<typeof createFavoritesStore>;

/** Keeps only well-formed entries, one per page, newest first. */
export function parseFavorites(json: string | undefined): FavoritePage[] {
  if (!json) return [];
  try {
    const raw: unknown = JSON.parse(json);
    if (!Array.isArray(raw)) return [];
    const seen = new Set<number>();
    const result: FavoritePage[] = [];
    for (const item of raw) {
      const page = Number(item?.page);
      const addedAt = Number(item?.addedAt);
      if (!Number.isInteger(page) || !isValidPage(page) || seen.has(page)) {
        continue;
      }
      seen.add(page);
      result.push({ page, addedAt: Number.isFinite(addedAt) ? addedAt : 0 });
    }
    return result.sort((a, b) => b.addedAt - a.addedAt);
  } catch {
    return [];
  }
}

/**
 * Bookmarked pages, persisted as JSON. A tiny external store: components
 * read it with useSyncExternalStore (see hooks.ts), so only the parts that
 * show favorites re-render when they change.
 */
export function createFavoritesStore(
  persistence: FavoritesPersistence,
  now: () => number = Date.now,
) {
  let favorites: FavoritePage[] | null = null;
  const listeners = new Set<() => void>();

  const load = () => {
    if (favorites === null) favorites = parseFavorites(persistence.read());
    return favorites;
  };

  const commit = (next: FavoritePage[]) => {
    favorites = next;
    persistence.write(JSON.stringify(next));
    listeners.forEach(listener => listener());
  };

  const has = (page: number) => load().some(f => f.page === page);

  /** Newest first. The same array until something changes. */
  const getAll = () => load();

  const add = (page: number) => {
    if (!isValidPage(page) || has(page)) return;
    commit([{ page, addedAt: now() }, ...load()]);
  };

  /** Returns the removed entry, so it can be restored (undo). */
  const remove = (page: number): FavoritePage | null => {
    const entry = load().find(f => f.page === page) ?? null;
    if (entry) commit(load().filter(f => f.page !== page));
    return entry;
  };

  /** Puts a removed entry back where it was (by its original date). */
  const restore = (entry: FavoritePage) => {
    if (!isValidPage(entry.page) || has(entry.page)) return;
    commit([...load(), entry].sort((a, b) => b.addedAt - a.addedAt));
  };

  /** Adds or removes the page; returns true when it is now a favorite. */
  const toggle = (page: number) => {
    if (has(page)) {
      remove(page);
      return false;
    }
    add(page);
    return has(page);
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return { getAll, has, add, remove, restore, toggle, subscribe };
}
