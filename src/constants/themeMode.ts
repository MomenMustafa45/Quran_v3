/**
 * Which palette the app uses, and how the Automatic setting picks one.
 * Pure: no React, no storage, so it can be tested directly.
 */

/** A palette that can be on screen. */
export type ThemeName = 'light' | 'sepia' | 'dark';

/** The theme setting. 'auto' follows the time of day. */
export type ThemeMode = ThemeName | 'auto';

/** The palette Automatic uses at night. */
export type NightTheme = Exclude<ThemeName, 'light'>;

export const THEME_MODES: readonly ThemeMode[] = [
  'light',
  'sepia',
  'dark',
  'auto',
];
export const NIGHT_THEMES: readonly NightTheme[] = ['dark', 'sepia'];

/** Local hours: day runs from DAY_START_HOUR to NIGHT_START_HOUR. */
export const DAY_START_HOUR = 6;
export const NIGHT_START_HOUR = 18;

export const isThemeMode = (value: unknown): value is ThemeMode =>
  typeof value === 'string' && (THEME_MODES as string[]).includes(value);

export const isNightTheme = (value: unknown): value is NightTheme =>
  typeof value === 'string' && (NIGHT_THEMES as string[]).includes(value);

/** True from 18:00 to 05:59 local time. */
export const isNightAt = (date: Date): boolean => {
  const hour = date.getHours();
  return hour < DAY_START_HOUR || hour >= NIGHT_START_HOUR;
};

/** Milliseconds from `date` until the next 06:00 or 18:00 local time. */
export const msUntilNextSwitch = (date: Date): number => {
  const next = new Date(date.getTime());
  next.setMinutes(0, 0, 0);
  const hour = date.getHours();
  if (hour < DAY_START_HOUR) {
    next.setHours(DAY_START_HOUR);
  } else if (hour < NIGHT_START_HOUR) {
    next.setHours(NIGHT_START_HOUR);
  } else {
    // setDate handles month ends; setHours afterwards handles DST days.
    next.setDate(next.getDate() + 1);
    next.setHours(DAY_START_HOUR);
  }
  return Math.max(0, next.getTime() - date.getTime());
};

export const resolveThemeName = (
  mode: ThemeMode,
  nightTheme: NightTheme,
  isNight: boolean,
): ThemeName => {
  if (mode !== 'auto') return mode;
  return isNight ? nightTheme : 'light';
};

type SavedThemeValues = {
  themeMode: string | undefined;
  /** The old boolean setting, used only when no theme mode is saved yet. */
  legacyIsDarkMode: boolean | undefined;
  nightTheme: string | undefined;
};

/** Reads saved settings, carrying the old dark-mode switch over. */
export const parseSavedTheme = ({
  themeMode,
  legacyIsDarkMode,
  nightTheme,
}: SavedThemeValues): { themeMode: ThemeMode; nightTheme: NightTheme } => ({
  themeMode: isThemeMode(themeMode)
    ? themeMode
    : legacyIsDarkMode
    ? 'dark'
    : 'light',
  nightTheme: isNightTheme(nightTheme) ? nightTheme : 'dark',
});
