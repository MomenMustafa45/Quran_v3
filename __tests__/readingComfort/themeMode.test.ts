import {
  isNightAt,
  msUntilNextSwitch,
  parseSavedTheme,
  resolveThemeName,
} from '../../src/constants/themeMode';
import { getAppTheme } from '../../src/constants/theme';
import { applyAppearanceScript } from '../../src/utils/buildPageHTML';

// theme.ts also exports a hook; only its palettes are tested here.
jest.mock('../../src/store/hooks/storeHooks', () => ({
  useAppSelector: jest.fn(),
}));

const at = (hour: number, minute = 0) => new Date(2026, 5, 15, hour, minute);
const HOUR = 60 * 60 * 1000;

describe('day and night', () => {
  it('is night from 18:00 to 05:59', () => {
    expect(isNightAt(at(5, 59))).toBe(true);
    expect(isNightAt(at(6, 0))).toBe(false);
    expect(isNightAt(at(17, 59))).toBe(false);
    expect(isNightAt(at(18, 0))).toBe(true);
    expect(isNightAt(at(23, 30))).toBe(true);
    expect(isNightAt(at(0, 0))).toBe(true);
  });

  it('times the next switch to 06:00 or 18:00', () => {
    expect(msUntilNextSwitch(at(5, 30))).toBe(HOUR / 2);
    expect(msUntilNextSwitch(at(6, 0))).toBe(12 * HOUR);
    expect(msUntilNextSwitch(at(17, 0))).toBe(HOUR);
    expect(msUntilNextSwitch(at(22, 0))).toBe(8 * HOUR);
  });

  it('rolls over the end of a month', () => {
    const lastEvening = new Date(2026, 0, 31, 23, 0);
    const next = new Date(
      lastEvening.getTime() + msUntilNextSwitch(lastEvening),
    );
    expect(next.getMonth()).toBe(1);
    expect(next.getDate()).toBe(1);
    expect(next.getHours()).toBe(6);
  });
});

describe('theme resolution', () => {
  it('uses a fixed theme as is', () => {
    expect(resolveThemeName('sepia', 'dark', true)).toBe('sepia');
    expect(resolveThemeName('light', 'dark', true)).toBe('light');
    expect(resolveThemeName('dark', 'sepia', false)).toBe('dark');
  });

  it('follows the time of day in Automatic', () => {
    expect(resolveThemeName('auto', 'dark', false)).toBe('light');
    expect(resolveThemeName('auto', 'dark', true)).toBe('dark');
    expect(resolveThemeName('auto', 'sepia', true)).toBe('sepia');
  });

  it('has a sepia palette with paper and ink for the page', () => {
    const sepia = getAppTheme('sepia');
    expect(sepia.isDark).toBe(false);
    expect(sepia.readerBackground).not.toBe(
      getAppTheme('light').readerBackground,
    );
    expect(
      applyAppearanceScript({
        wordFontSize: 5,
        textColor: sepia.readerText,
        isPortrait: true,
      }),
    ).toContain(sepia.readerText);
  });
});

describe('saved theme', () => {
  it('carries the old dark-mode switch over', () => {
    const base = { themeMode: undefined, nightTheme: undefined };
    expect(parseSavedTheme({ ...base, legacyIsDarkMode: true }).themeMode).toBe(
      'dark',
    );
    expect(
      parseSavedTheme({ ...base, legacyIsDarkMode: false }).themeMode,
    ).toBe('light');
    expect(parseSavedTheme({ ...base, legacyIsDarkMode: undefined })).toEqual({
      themeMode: 'light',
      nightTheme: 'dark',
    });
  });

  it('prefers the new setting and ignores unknown values', () => {
    expect(
      parseSavedTheme({
        themeMode: 'auto',
        legacyIsDarkMode: true,
        nightTheme: 'sepia',
      }),
    ).toEqual({ themeMode: 'auto', nightTheme: 'sepia' });
    expect(
      parseSavedTheme({
        themeMode: 'neon',
        legacyIsDarkMode: true,
        nightTheme: 'light',
      }),
    ).toEqual({ themeMode: 'dark', nightTheme: 'dark' });
  });
});
