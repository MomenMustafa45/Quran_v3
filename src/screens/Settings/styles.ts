import { StyleSheet } from 'react-native';
import { flexDirectionRow } from '../../constants/desingSystem';
import { HIT, RADIUS, SPACE, TYPE } from '../../constants/uiTokens';

/** Settings content never stretches wider than this (tablets, landscape). */
export const CONTENT_MAX_WIDTH = 640;
export const SWATCH = HIT;

const row = { flexDirection: flexDirectionRow, alignItems: 'center' } as const;

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: {
    padding: SPACE.lg,
    paddingBottom: SPACE.xxl + SPACE.lg,
    rowGap: SPACE.sm,
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  sectionTitle: {
    ...row,
    columnGap: SPACE.xs + 2,
    marginTop: SPACE.md,
    marginBottom: SPACE.xxs,
    paddingHorizontal: SPACE.xs,
  },
  sectionTitleText: { fontSize: TYPE.caption + 1 },
  card: { rowGap: SPACE.lg },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: -SPACE.lg },
  row,
  rowSpread: { ...row, justifyContent: 'space-between' },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, rowGap: SPACE.xxs },
  gapMd: { columnGap: SPACE.md },
  label: { fontSize: TYPE.title, textAlign: 'right' },
  caption: { fontSize: TYPE.caption, textAlign: 'right' },
  valueBadge: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xs,
    minWidth: 52,
    alignItems: 'center',
  },
  valueText: { fontSize: TYPE.body },
  preview: {
    borderRadius: RADIUS.md,
    paddingVertical: SPACE.lg,
    paddingHorizontal: SPACE.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewCaption: { fontSize: 11, textAlign: 'center', marginTop: SPACE.sm },
  previewText: { textAlign: 'center', writingDirection: 'rtl' },
  previewLine: {
    flexDirection: flexDirectionRow,
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: SPACE.xs + 2,
    rowGap: SPACE.xs,
  },
  previewWord: { fontSize: 26, textAlign: 'center' },
  highlightedWord: { borderRadius: RADIUS.sm, paddingHorizontal: SPACE.xs + 2 },
  sliderRow: { ...row, columnGap: SPACE.sm },
  slider: { flex: 1, height: HIT },
  sliderEndSmall: { fontSize: TYPE.caption },
  sliderEndLarge: { fontSize: TYPE.headline },
  swatchBlock: { rowGap: SPACE.sm },
  swatches: { ...row, columnGap: SPACE.md, flexWrap: 'wrap', rowGap: SPACE.sm },
  swatchRing: {
    width: SWATCH + 6,
    height: SWATCH + 6,
    borderRadius: (SWATCH + 6) / 2,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: SWATCH - 4,
    height: SWATCH - 4,
    borderRadius: (SWATCH - 4) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  navCard: { borderRadius: RADIUS.lg, padding: SPACE.lg },
  navRow: { ...row, columnGap: SPACE.md },
  navBar: { marginTop: SPACE.xs },
});
