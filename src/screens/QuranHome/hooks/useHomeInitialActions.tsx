import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { STORAGE_KEYS } from '../../../constants/storageKeys';
import {
  getBooleanItem,
  getNumberItem,
  getStringItem,
} from '../../../../storage';
import {
  setKeepAwake,
  setNightTheme,
  setSoundColors,
  setThemeMode,
  setWordFontSize,
} from '../../../store/slices/pageSlice';
import { parseSavedTheme } from '../../../constants/themeMode';
import { useAppDispatch } from '../../../store/hooks/storeHooks';
import { QuranSuraType } from '../../../database/types/quranSuras';
import { QuranJuzType } from '../../../database/types/qraunJuz';
import BootSplash from 'react-native-bootsplash';
import { getSuras } from '../../../database/getSuras';
import { getJuzs } from '../../../database/getJuzs';
import { cleanupLegacyFontCopies } from '../../../utils/loadFont';
import { startAudioDownloads } from '../../../services/downloads';

type UseHomeInitialActionsProps = {
  scrollToIndex: (pageNumber: number) => void;
};

const useHomeInitialActions = ({
  scrollToIndex,
}: UseHomeInitialActionsProps) => {
  const [suras, setSuras] = useState<QuranSuraType[]>([]);
  const [juzs, setJuzs] = useState<QuranJuzType[]>([]);

  const dispatch = useAppDispatch();

  const getSavedPaged = useCallback(() => {
    const savedPage = getNumberItem(STORAGE_KEYS.CURRENT_PAGE);
    scrollToIndex(savedPage || 1);
  }, [scrollToIndex]);

  const getSavedPageSettings = useCallback(() => {
    // Font size is written as a string ("16.0") by the Settings screen.
    const fontSizeWord = Number(getStringItem(STORAGE_KEYS.WORD_FONT_SIZE));
    if (Number.isFinite(fontSizeWord) && fontSizeWord > 0) {
      dispatch(setWordFontSize(fontSizeWord));
    }
    const { themeMode, nightTheme } = parseSavedTheme({
      themeMode: getStringItem(STORAGE_KEYS.THEME_MODE),
      legacyIsDarkMode: getBooleanItem(STORAGE_KEYS.IS_DARK_MODE),
      nightTheme: getStringItem(STORAGE_KEYS.NIGHT_THEME),
    });
    dispatch(setThemeMode(themeMode));
    dispatch(setNightTheme(nightTheme));
    const keepAwake = getBooleanItem(STORAGE_KEYS.KEEP_AWAKE);
    if (keepAwake !== undefined) {
      dispatch(setKeepAwake(keepAwake));
    }
    // Highlight colors chosen in Settings (saved by AppColorPick). This used
    // to run when the always-mounted SettingsModal mounted; Settings is now a
    // screen that may never open, so restore them at startup.
    const wordTextColor = getStringItem(STORAGE_KEYS.LISTEN_WORD_COLOR);
    const wordBgColor = getStringItem(STORAGE_KEYS.LISTEN_WORD_BG_COLOR);
    if (wordTextColor || wordBgColor) {
      dispatch(
        setSoundColors({
          ...(wordTextColor ? { wordTextColor } : {}),
          ...(wordBgColor ? { wordBgColor } : {}),
        }),
      );
    }
  }, [dispatch]);

  useLayoutEffect(() => {
    getSavedPageSettings();
    BootSplash.hide({ fade: true });
  }, [getSavedPageSettings]);

  useEffect(() => {
    let cancelled = false;

    const idleHandle = requestIdleCallback(async () => {
      try {
        const [surasData, juzsData] = await Promise.all([
          getSuras(),
          getJuzs(),
        ]);
        if (cancelled) return;
        setSuras(surasData);
        setJuzs(juzsData);
        cleanupLegacyFontCopies();
      } catch (error) {
        console.log('🚀 ~ loadMenuMetadata ~ error:', error);
      }
    });

    return () => {
      cancelled = true;
      cancelIdleCallback(idleHandle);
    };
  }, []);

  useEffect(() => {
    getSavedPaged();
  }, [getSavedPaged]);

  // Reconciles old downloads (first launch of this version only) and resumes
  // a saved queue. Waits a few seconds itself, after the first page renders.
  useEffect(() => {
    startAudioDownloads();
  }, []);

  return { suras, juzs };
};

export default useHomeInitialActions;
