import { useCallback, useSyncExternalStore } from 'react';
import { getStringItem, setItem } from '../../../storage';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { createFavoritesStore } from './favoritesStore';

export type { FavoritePage } from './favoritesStore';

/** The app's bookmarked pages, saved in MMKV. */
export const favorites = createFavoritesStore({
  read: () => getStringItem(STORAGE_KEYS.FAVORITE_PAGES),
  write: json => setItem(STORAGE_KEYS.FAVORITE_PAGES, json),
});

/** All favorites, newest first. */
export const useFavorites = () =>
  useSyncExternalStore(favorites.subscribe, favorites.getAll);

/** Whether `page` is bookmarked; re-renders only when that answer changes. */
export const useIsFavoritePage = (page: number) =>
  useSyncExternalStore(
    favorites.subscribe,
    useCallback(() => favorites.has(page), [page]),
  );
