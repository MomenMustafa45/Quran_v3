import { StyleSheet } from 'react-native';
import { flexDirectionRow } from '../../constants/desingSystem';
import { HIT, RADIUS, SPACE, TYPE } from '../../constants/uiTokens';

/** Content never stretches wider than this (tablets, landscape). */
const CONTENT_MAX_WIDTH = 640;
const BADGE = 52;

const row = { flexDirection: flexDirectionRow, alignItems: 'center' } as const;

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { flex: 1 },
  listContent: {
    padding: SPACE.lg,
    rowGap: SPACE.sm + 2,
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  listContentEmpty: { flexGrow: 1, justifyContent: 'center' },
  sort: { marginBottom: SPACE.xs },
  card: {
    ...row,
    columnGap: SPACE.md,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.md,
  },
  pageBadge: {
    width: BADGE,
    height: BADGE,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xxs,
  },
  pageNumber: { fontSize: TYPE.title },
  pageWord: { fontSize: 11, marginTop: -2 },
  rowText: { flex: 1, rowGap: SPACE.xxs },
  title: { fontSize: TYPE.title },
  meta: { fontSize: TYPE.caption },
  currentRow: { ...row, columnGap: SPACE.xs },
  currentDot: { width: 6, height: 6, borderRadius: 3 },
  removeButton: {
    width: HIT,
    height: HIT,
    borderRadius: HIT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: SPACE.xl,
    rowGap: SPACE.sm,
  },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.sm,
  },
  emptyTitle: { fontSize: TYPE.headline },
  emptyText: { fontSize: TYPE.body, lineHeight: 24 },
  snackbar: {
    ...row,
    position: 'absolute',
    left: SPACE.lg,
    right: SPACE.lg,
    borderRadius: RADIUS.md,
    paddingVertical: SPACE.xs,
    paddingHorizontal: SPACE.md,
    columnGap: SPACE.md,
    minHeight: 52,
  },
  snackbarText: { flex: 1, fontSize: TYPE.body, textAlign: 'right' },
  snackbarButton: {
    minHeight: HIT,
    justifyContent: 'center',
    paddingHorizontal: SPACE.sm,
  },
  snackbarAction: { fontSize: TYPE.body },
});
