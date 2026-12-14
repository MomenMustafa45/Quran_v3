import { StyleSheet } from 'react-native';
import { flexDirectionRow } from '../../constants/desingSystem';
import { HIT, RADIUS, SPACE, TYPE } from '../../constants/uiTokens';

export const PAGE_CELL_MIN_WIDTH = 72;
export const PAGE_CELL_HEIGHT = 64;
export const CELL_GAP = SPACE.sm;
export const LIST_PADDING = SPACE.lg;
/** Width of the controls column in landscape. */
export const SIDE_PANE_MIN = 300;
export const SIDE_PANE_MAX = 380;

const row = {
  flexDirection: flexDirectionRow,
  alignItems: 'center',
} as const;

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex1: { flex: 1 },
  shrink: { flexShrink: 1 },
  row,
  rowSpread: { ...row, justifyContent: 'space-between' },
  gapXs: { columnGap: SPACE.xs },
  gapSm: { columnGap: SPACE.sm },

  // layout
  landscapeBody: { flex: 1, flexDirection: flexDirectionRow },
  sidePane: { flexGrow: 0 },
  sidePaneContent: {
    padding: LIST_PADDING,
    paddingTop: SPACE.md,
    rowGap: SPACE.md,
  },
  pinned: {
    paddingHorizontal: LIST_PADDING,
    paddingTop: SPACE.md,
    rowGap: SPACE.md,
  },
  listContent: {
    paddingHorizontal: LIST_PADDING - CELL_GAP / 2,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.xxl,
  },
  rangeListContent: {
    paddingHorizontal: LIST_PADDING,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.xxl,
  },
  listHeader: {
    rowGap: SPACE.md,
    marginBottom: SPACE.md,
  },
  gridHeader: { paddingHorizontal: CELL_GAP / 2 },

  // text
  caption: { fontSize: TYPE.caption },
  body: { fontSize: TYPE.body },
  title: { fontSize: TYPE.title },

  // summary
  summaryTop: { ...row, justifyContent: 'space-between' },
  summaryCount: { ...row, alignItems: 'baseline', columnGap: SPACE.xs },
  summaryValue: { fontSize: TYPE.display - 2 },
  summaryPercent: { fontSize: TYPE.title },
  summaryBar: { marginTop: SPACE.sm, marginBottom: SPACE.md },
  summaryStats: {
    ...row,
    columnGap: SPACE.lg,
    flexWrap: 'wrap',
    rowGap: SPACE.xs,
  },
  summaryStat: { ...row, columnGap: SPACE.xs },
  summaryError: { rowGap: SPACE.sm },

  // bars
  barTrack: {
    flexDirection: flexDirectionRow,
    overflow: 'hidden',
    borderRadius: RADIUS.pill,
  },
  barFill: { height: '100%', borderRadius: RADIUS.pill },

  // segmented control
  segmented: {
    flexDirection: flexDirectionRow,
    borderRadius: RADIUS.md,
    padding: 3,
    minHeight: HIT,
  },
  segmentIndicatorTrack: {
    flexDirection: flexDirectionRow,
    padding: 3,
  },
  segmentIndicator: { height: '100%', borderRadius: RADIUS.md - 3 },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: HIT - 6,
  },

  // search
  search: {
    ...row,
    columnGap: SPACE.sm,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md,
    minHeight: HIT,
  },
  searchInput: {
    flex: 1,
    fontSize: TYPE.body,
    paddingVertical: SPACE.sm,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  searchClear: {
    width: HIT - 8,
    height: HIT - 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultCount: {
    fontSize: TYPE.caption,
    marginTop: -SPACE.xs,
  },

  // bulk actions
  bulkRow: { flexDirection: flexDirectionRow, columnGap: SPACE.sm },
  bulkButton: {
    flex: 1,
    ...row,
    justifyContent: 'center',
    columnGap: SPACE.xs + 2,
    borderRadius: RADIUS.md,
    minHeight: HIT + 4,
    paddingHorizontal: SPACE.md,
  },

  // legend
  legend: {
    flexDirection: flexDirectionRow,
    flexWrap: 'wrap',
    columnGap: SPACE.md,
    rowGap: SPACE.xs + 2,
  },
  legendItem: { ...row, columnGap: SPACE.xs },
  legendDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // page grid
  pageCell: {
    height: PAGE_CELL_HEIGHT,
    margin: CELL_GAP / 2,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    rowGap: SPACE.xxs,
    overflow: 'hidden',
  },
  pageNumber: { fontSize: TYPE.title },
  cellStatus: { ...row, columnGap: 2, minHeight: 16 },
  cellStatusText: { fontSize: 11 },
  cellProgress: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },

  // sura / juz rows
  rangeRow: {
    ...row,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.md,
    marginBottom: SPACE.sm,
    columnGap: SPACE.md,
  },
  rangeBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeBadgeText: { fontSize: TYPE.body },
  rangeInfo: { flex: 1, rowGap: SPACE.xxs },
  rangeTitleRow: { ...row, columnGap: SPACE.sm },
  rangeProgress: { height: 3, marginTop: SPACE.xs },
  rangeActions: { ...row, columnGap: SPACE.xxs },
  mainAction: {
    width: HIT,
    height: HIT,
    borderRadius: HIT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryAction: {
    width: HIT,
    height: HIT,
    borderRadius: HIT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // empty state
  empty: {
    alignItems: 'center',
    paddingVertical: SPACE.xxl,
    paddingHorizontal: SPACE.xl,
    rowGap: SPACE.sm,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.xs,
  },
  emptyButton: {
    marginTop: SPACE.sm,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.xl,
    minHeight: HIT,
    justifyContent: 'center',
  },

  // progress panel
  panel: {
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.md,
    rowGap: SPACE.sm,
  },
  panelHeader: { ...row, columnGap: SPACE.sm },
  panelIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitleBlock: { flex: 1, rowGap: 2 },
  panelTitle: { fontSize: TYPE.body },
  metrics: { ...row, columnGap: SPACE.sm },
  metricPercent: { fontSize: TYPE.body, minWidth: 40 },
  metricSpeed: { fontSize: TYPE.caption, minWidth: 82 },
  metricEta: { fontSize: TYPE.caption, flex: 1 },
  panelIconButton: {
    width: HIT,
    height: HIT,
    borderRadius: HIT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelBar: { height: 6 },
  details: { rowGap: SPACE.sm, paddingTop: SPACE.xs },
  detailGrid: {
    flexDirection: flexDirectionRow,
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  detailCell: {
    flexGrow: 1,
    flexBasis: '30%',
    borderRadius: RADIUS.md,
    paddingVertical: SPACE.sm,
    paddingHorizontal: SPACE.sm + 2,
    rowGap: 2,
  },
  detailValue: { fontSize: TYPE.body },
  noticeRow: { ...row, columnGap: SPACE.sm },
  chips: {
    flexDirection: flexDirectionRow,
    flexWrap: 'wrap',
    gap: SPACE.xs + 2,
  },
  chip: {
    ...row,
    columnGap: SPACE.xs,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.md,
    minHeight: 36,
  },
  panelButtons: { flexDirection: flexDirectionRow, columnGap: SPACE.sm },
  panelButton: {
    flex: 1,
    ...row,
    justifyContent: 'center',
    columnGap: SPACE.xs + 2,
    borderRadius: RADIUS.md,
    minHeight: HIT,
    paddingHorizontal: SPACE.md,
  },
});
