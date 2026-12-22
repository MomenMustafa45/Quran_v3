import { StyleSheet } from 'react-native';
import { flexDirectionRow } from '../../../../constants/desingSystem';
import { RADIUS, SPACE, TYPE } from '../../../../constants/uiTokens';

export const HEADER_HEIGHT = 48;
const HEADER_HEIGHT_LANDSCAPE = 40;
const ICON_BUTTON = 40;

export const styles = StyleSheet.create({
  container: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    height: HEADER_HEIGHT,
    paddingHorizontal: SPACE.sm,
    columnGap: SPACE.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  containerLandscape: { height: HEADER_HEIGHT_LANDSCAPE },
  location: {
    flex: 1,
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    columnGap: SPACE.sm,
    minWidth: 0,
  },
  suraButton: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    columnGap: SPACE.xxs,
    flexShrink: 1,
    paddingHorizontal: SPACE.xs,
    minHeight: ICON_BUTTON,
  },
  suraName: {
    fontSize: TYPE.headline,
    writingDirection: 'rtl',
  },
  chip: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.sm + 2,
    height: 28,
    justifyContent: 'center',
  },
  chipText: { fontSize: TYPE.body, writingDirection: 'rtl' },
  actions: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
  },
  iconButton: {
    width: ICON_BUTTON,
    height: ICON_BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ICON_BUTTON / 2,
  },
});
