import { COLORS } from './colors';
import { useAppSelector } from '../store/hooks/storeHooks';

/** Semantic colors for app screens (not the Quran page), from COLORS. */
export type AppTheme = {
  isDark: boolean;
  background: string;
  header: string;
  /** Cards and sheets. */
  surface: string;
  /** Fields, neutral buttons and badges on a surface. */
  surfaceAlt: string;
  text: string;
  mutedText: string;
  accent: string;
  onAccent: string;
  /** Tinted backgrounds behind accent icons and states. */
  accentSoft: string;
  border: string;
  track: string;
  danger: string;
  onDanger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  /** Dims the screen behind a sheet. */
  backdrop: string;
  shadow: string;
  /** The Quran page colors, for previews in Settings. */
  readerBackground: string;
  readerText: string;
};

/** '#RRGGBB' + alpha -> 'rgba(...)'. */
export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  const full =
    value.length === 3
      ? value
          .split('')
          .map(c => c + c)
          .join('')
      : value;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const light: AppTheme = {
  isDark: false,
  background: COLORS.whiteGray,
  header: COLORS.backgroundBeige,
  surface: COLORS.lightCream,
  surfaceAlt: COLORS.backgroundBeige,
  text: COLORS.calligraphyBlack,
  mutedText: '#5F5E45',
  accent: COLORS.deepGold,
  onAccent: COLORS.white,
  accentSoft: withAlpha(COLORS.deepGold, 0.16),
  border: COLORS.backgroundBeige,
  track: COLORS.backgroundBeige,
  danger: COLORS.danger,
  onDanger: COLORS.white,
  dangerSoft: withAlpha(COLORS.danger, 0.12),
  success: COLORS.success,
  successSoft: withAlpha(COLORS.success, 0.14),
  backdrop: withAlpha(COLORS.calligraphyBlack, 0.45),
  shadow: COLORS.calligraphyBlack,
  readerBackground: COLORS.whiteGray,
  readerText: COLORS.dark,
};

const dark: AppTheme = {
  isDark: true,
  background: COLORS.dark,
  header: COLORS.calligraphyBlack,
  surface: COLORS.calligraphyBlack,
  surfaceAlt: '#3D3A36',
  text: COLORS.lightCream,
  mutedText: COLORS.backgroundBeige,
  accent: COLORS.goldAccent,
  onAccent: COLORS.calligraphyBlack,
  accentSoft: withAlpha(COLORS.goldAccent, 0.2),
  border: '#45423E',
  track: COLORS.dark,
  danger: COLORS.dangerOnDark,
  onDanger: COLORS.calligraphyBlack,
  dangerSoft: withAlpha(COLORS.dangerOnDark, 0.18),
  success: COLORS.successOnDark,
  successSoft: withAlpha(COLORS.successOnDark, 0.18),
  backdrop: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
  readerBackground: COLORS.dark,
  readerText: COLORS.whiteGray,
};

export const getAppTheme = (isDarkMode: boolean) => (isDarkMode ? dark : light);

export const useAppTheme = () =>
  getAppTheme(useAppSelector(state => state.page.isDarkMode));
