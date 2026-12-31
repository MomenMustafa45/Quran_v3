import { useEffect } from 'react';
import { AppState } from 'react-native';
import { isNightAt, msUntilNextSwitch } from '../constants/themeMode';
import { setIsNight } from '../store/slices/pageSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks/storeHooks';

/**
 * Keeps `isNight` in the store current while the Automatic theme is chosen:
 * a timer for the next 06:00 / 18:00, and a check whenever the app comes back
 * to the foreground (timers do not run while it is suspended).
 */
const useDayNightClock = () => {
  const dispatch = useAppDispatch();
  const isAuto = useAppSelector(state => state.page.themeMode === 'auto');

  useEffect(() => {
    if (!isAuto) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      const now = new Date();
      dispatch(setIsNight(isNightAt(now)));
      // A second late, so the next check is past the switch time.
      timer = setTimeout(update, msUntilNextSwitch(now) + 1000);
    };

    update();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') update();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [isAuto, dispatch]);
};

export default useDayNightClock;
