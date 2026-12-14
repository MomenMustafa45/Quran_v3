import { Platform, StyleSheet } from 'react-native';
import type { AppTheme } from './theme';

/**
 * One spacing, radius and type scale for the app screens (Settings,
 * Downloads, sheets). The Quran page keeps its own sizes.
 */
export const SPACE = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const TYPE = {
  caption: 13,
  body: 15,
  title: 17,
  headline: 20,
  display: 28,
} as const;

/** Minimum touch target (Apple HIG / Material). */
export const HIT = 44;

export const uiStyles = StyleSheet.create({
  /**
   * Figures that change while you watch (percent, speed, page numbers):
   * the system font has tabular digits, so values never jitter.
   */
  numeric: {
    fontFamily: Platform.select({ ios: 'System', default: 'sans-serif' }),
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  textRight: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  textCenter: {
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  disabled: { opacity: 0.38 },
});

/** Soft elevation for cards: a shadow in light mode, none in dark. */
export const cardElevation = (theme: AppTheme) =>
  theme.isDark
    ? null
    : {
        shadowColor: theme.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 1,
      };
