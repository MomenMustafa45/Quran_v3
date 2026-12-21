import { useCallback, useEffect } from 'react';
import {
  useAppDispatch,
  useAppSelector,
} from '../../../store/hooks/storeHooks';
import { setSoundType, SoundType } from '../../../store/slices/pageSlice';
import { getStringItem, setItem } from '../../../../storage';
import { STORAGE_KEYS } from '../../../constants/storageKeys';

const SOUND_TYPES: readonly SoundType[] = ['word', 'ayah', 'page'];

const useHeaderActions = () => {
  const currentPage = useAppSelector(state => state.page.currentPage);
  const soundType = useAppSelector(state => state.page.soundType);
  const dispatch = useAppDispatch();

  const changeSoundType = useCallback(
    (next: SoundType) => {
      setItem(STORAGE_KEYS.SOUND_TYPE, next);
      dispatch(setSoundType(next));
    },
    [dispatch],
  );

  useEffect(() => {
    const saved = getStringItem(STORAGE_KEYS.SOUND_TYPE);
    if (saved && SOUND_TYPES.includes(saved as SoundType)) {
      dispatch(setSoundType(saved as SoundType));
    }
  }, [dispatch]);

  return { soundType, changeSoundType, currentPage };
};

export default useHeaderActions;
