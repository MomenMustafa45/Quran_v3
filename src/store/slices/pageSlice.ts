import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { I18nManager } from 'react-native';
import { COLORS } from '../../constants/colors';
import { NightTheme, ThemeMode, isNightAt } from '../../constants/themeMode';

export type SoundType = 'word' | 'ayah' | 'page';

export type SoundColorsType = {
  wordTextColor: string;
  wordBgColor: string;
};

const isRtl = I18nManager.isRTL;

export interface PageState {
  currentPage: number;
  soundType: SoundType;
  soundColors: SoundColorsType;
  wordFontSize: number;
  themeMode: ThemeMode;
  /** The palette the Automatic theme uses at night. */
  nightTheme: NightTheme;
  /** Local time of day, kept current by useDayNightClock. */
  isNight: boolean;
  /** Keep the screen on while the reader is focused. */
  keepAwake: boolean;
  /** Words to flash once the page they are on has loaded (from search). */
  searchHighlight: SearchHighlight | null;
}

export type SearchHighlight = {
  pageId: number;
  wordIds: number[];
};

const initialState: PageState = {
  currentPage: isRtl ? 604 : 1,
  soundType: 'word',
  soundColors: {
    wordTextColor: COLORS.white,
    wordBgColor: COLORS.goldAccent,
  },
  wordFontSize: 5.3,
  themeMode: 'light',
  nightTheme: 'dark',
  isNight: isNightAt(new Date()),
  keepAwake: true,
  searchHighlight: null,
};

export const pageSlice = createSlice({
  name: 'page',
  initialState,
  reducers: {
    setCurrentPage: (state, action: PayloadAction<number>) => {
      state.currentPage = action.payload;
    },
    setSoundType: (state, action: PayloadAction<SoundType>) => {
      state.soundType = action.payload;
    },
    setSoundColors: (
      state,
      action: PayloadAction<Partial<SoundColorsType>>,
    ) => {
      state.soundColors = { ...state.soundColors, ...action.payload };
    },
    setWordFontSize: (state, action: PayloadAction<number>) => {
      state.wordFontSize = action.payload;
    },
    setThemeMode: (state, action: PayloadAction<ThemeMode>) => {
      state.themeMode = action.payload;
    },
    setNightTheme: (state, action: PayloadAction<NightTheme>) => {
      state.nightTheme = action.payload;
    },
    setIsNight: (state, action: PayloadAction<boolean>) => {
      state.isNight = action.payload;
    },
    setKeepAwake: (state, action: PayloadAction<boolean>) => {
      state.keepAwake = action.payload;
    },
    setSearchHighlight: (
      state,
      action: PayloadAction<SearchHighlight | null>,
    ) => {
      state.searchHighlight = action.payload;
    },
  },
});

export const {
  setCurrentPage,
  setSoundType,
  setSoundColors,
  setWordFontSize,
  setThemeMode,
  setNightTheme,
  setIsNight,
  setKeepAwake,
  setSearchHighlight,
} = pageSlice.actions;

export default pageSlice.reducer;
