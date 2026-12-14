import React from 'react';
import { Text, View } from 'react-native';
import AppText from '../../../components/AppText/AppText';
import AppIcon from '../../../components/AppIcon/AppIcon';
import ProgressBar from '../../../components/ProgressBar/ProgressBar';
import PressableFeedback from '../../../components/PressableFeedback/PressableFeedback';
import { useAppTheme } from '../../../constants/theme';
import { cardElevation, uiStyles } from '../../../constants/uiTokens';
import { DownloadSelection } from '../../../services/downloads/selection';
import {
  cancelSelection,
  confirmDelete,
  downloadSelection,
} from '../downloadActions';
import { rangeStatusLook, useRangeStatus } from '../downloadStatus';
import { styles } from '../styles';

type RangeRowProps = {
  /** The number in the badge (sura or juz number). */
  number: number;
  title: string;
  /** e.g. "الصفحات 2–49" */
  subtitle: string;
  /** Why it matched a search, e.g. "فيه سورة الكهف". */
  note?: string;
  from: number;
  to: number;
  selection: Exclude<DownloadSelection, { kind: 'all' } | { kind: 'page' }>;
};

/**
 * A sura or juz: number badge, name, page range, state in words and an
 * icon, a thin progress line, one main action, and delete as secondary.
 */
const RangeRow = ({
  number,
  title,
  subtitle,
  note,
  from,
  to,
  selection,
}: RangeRowProps) => {
  const theme = useAppTheme();
  const status = useRangeStatus(from, to);
  const look = rangeStatusLook(status);
  const statusColor = look.color(theme);
  const loading = status.kind === 'loading';
  const busy = status.queued + status.active > 0;
  const canDownload = !loading && status.done < status.total && !busy;
  const canDelete = !loading && status.withAudio > 0;
  const showProgress =
    !loading && status.done > 0 && status.done < status.total;
  const label = selection.kind === 'sura' ? `سورة ${title}` : title;

  let main: React.ReactNode;
  if (busy) {
    main = (
      <PressableFeedback
        accessibilityRole="button"
        accessibilityLabel={`إلغاء تحميل ${label}`}
        onPress={() => cancelSelection(selection)}
        style={[styles.mainAction, { backgroundColor: theme.surfaceAlt }]}
      >
        <AppIcon
          name="close"
          type="MaterialCommunityIcons"
          size={22}
          color={theme.text}
        />
      </PressableFeedback>
    );
  } else if (status.kind === 'done') {
    // Nothing to download: a calm check instead of a button.
    main = (
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={[styles.mainAction, { backgroundColor: theme.successSoft }]}
      >
        <AppIcon
          name="check"
          type="MaterialCommunityIcons"
          size={22}
          color={theme.success}
        />
      </View>
    );
  } else {
    const retry = status.kind === 'failed';
    main = (
      <PressableFeedback
        accessibilityRole="button"
        accessibilityLabel={
          retry ? `إعادة محاولة تحميل ${label}` : `تحميل ${label}`
        }
        accessibilityState={{ disabled: !canDownload }}
        disabled={!canDownload}
        onPress={() => downloadSelection(selection)}
        style={[
          styles.mainAction,
          { backgroundColor: theme.accent },
          !canDownload && uiStyles.disabled,
        ]}
      >
        <AppIcon
          name={retry ? 'refresh' : 'download'}
          type="MaterialCommunityIcons"
          size={22}
          color={theme.onAccent}
        />
      </PressableFeedback>
    );
  }

  return (
    <View
      style={[
        styles.rangeRow,
        { backgroundColor: theme.surface },
        cardElevation(theme),
      ]}
    >
      <View
        style={[styles.rangeBadge, { backgroundColor: look.soft(theme) }]}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <Text
          style={[
            uiStyles.numeric,
            styles.rangeBadgeText,
            { color: theme.text },
          ]}
        >
          {number}
        </Text>
      </View>

      <View
        style={styles.rangeInfo}
        accessible
        accessibilityLabel={`${label}، ${subtitle}${note ? `، ${note}` : ''}، ${
          look.a11y
        }`}
      >
        <AppText
          numberOfLines={1}
          style={[styles.title, uiStyles.textRight, { color: theme.text }]}
        >
          {title}
        </AppText>
        <AppText
          numberOfLines={1}
          style={[
            styles.caption,
            uiStyles.textRight,
            { color: theme.mutedText },
          ]}
        >
          {note ? `${subtitle} · ${note}` : subtitle}
        </AppText>
        <View style={[styles.row, styles.gapXs]}>
          <AppIcon
            name={look.icon}
            type="MaterialCommunityIcons"
            size={14}
            color={statusColor}
          />
          <AppText
            numberOfLines={1}
            style={[
              styles.caption,
              uiStyles.textRight,
              styles.shrink,
              { color: statusColor },
            ]}
          >
            {look.text}
          </AppText>
        </View>
        {showProgress && (
          <ProgressBar
            value={status.done / status.total}
            color={statusColor}
            track={theme.track}
            height={3}
            style={styles.rangeProgress}
          />
        )}
      </View>

      <View style={styles.rangeActions}>
        {main}
        <PressableFeedback
          accessibilityRole="button"
          accessibilityLabel={`حذف صوتيات ${label}`}
          accessibilityState={{ disabled: !canDelete }}
          disabled={!canDelete}
          onPress={() => confirmDelete(selection)}
          style={[styles.secondaryAction, !canDelete && uiStyles.disabled]}
        >
          <AppIcon
            name="trash-can-outline"
            type="MaterialCommunityIcons"
            size={21}
            color={canDelete ? theme.danger : theme.mutedText}
          />
        </PressableFeedback>
      </View>
    </View>
  );
};

export default React.memo(RangeRow);
