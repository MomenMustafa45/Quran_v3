import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AppText from '../../../components/AppText/AppText';
import AppIcon from '../../../components/AppIcon/AppIcon';
import PressableFeedback from '../../../components/PressableFeedback/PressableFeedback';
import { useAppTheme } from '../../../constants/theme';
import { uiStyles } from '../../../constants/uiTokens';
import { flexDirectionRow } from '../../../constants/desingSystem';
import { openPageActions } from '../downloadActions';
import { pageStatusLook, usePageStatus } from '../downloadStatus';
import { styles } from '../styles';

type PageCellProps = { page: number; width: number };

/**
 * One page: number, state icon on a soft tint of the state color, and a
 * percent while partial or downloading. Re-renders only on its own state.
 */
const PageCell = ({ page, width }: PageCellProps) => {
  const theme = useAppTheme();
  const status = usePageStatus(page);
  const look = pageStatusLook(status);
  const color = look.color(theme);

  const onPress = useCallback(
    () => openPageActions(page, status, look),
    // look is derived from status
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page, status.kind, status.percent],
  );

  return (
    <PressableFeedback
      accessibilityRole="button"
      accessibilityLabel={`صفحة ${page}، ${look.a11y}`}
      accessibilityHint="يعرض خيارات التحميل والحذف"
      disabled={status.kind === 'loading'}
      onPress={onPress}
      style={[styles.pageCell, { width, backgroundColor: look.soft(theme) }]}
    >
      <Text
        style={[uiStyles.numeric, styles.pageNumber, { color: theme.text }]}
      >
        {page}
      </Text>
      <View style={styles.cellStatus}>
        <AppIcon
          name={look.icon}
          type="MaterialCommunityIcons"
          size={14}
          color={color}
        />
        {look.cellText && (
          <AppText
            numberOfLines={1}
            style={[uiStyles.numeric, styles.cellStatusText, { color }]}
          >
            {look.cellText}
          </AppText>
        )}
      </View>
      {status.kind === 'downloading' && (
        <View
          style={[
            styles.cellProgress,
            local.track,
            { backgroundColor: theme.track },
          ]}
        >
          <View
            style={[
              local.fill,
              { width: `${status.percent}%`, backgroundColor: theme.accent },
            ]}
          />
        </View>
      )}
    </PressableFeedback>
  );
};

const local = StyleSheet.create({
  track: { flexDirection: flexDirectionRow },
  fill: { height: '100%' },
});

export default React.memo(PageCell);
