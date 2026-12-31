import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useAppSelector } from '../../../store/hooks/storeHooks';
import { setScreenKeepAwake } from '../../../utils/keepAwake';

/**
 * Keeps the screen on while the reader is the focused screen and the setting
 * is on. Leaving the reader (Settings, Downloads...) lets the phone sleep.
 */
const useReaderKeepAwake = () => {
  const keepAwake = useAppSelector(state => state.page.keepAwake);

  useFocusEffect(
    useCallback(() => {
      if (!keepAwake) return;
      setScreenKeepAwake(true);
      return () => setScreenKeepAwake(false);
    }, [keepAwake]),
  );
};

export default useReaderKeepAwake;
