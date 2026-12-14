import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import AppText from '../../../components/AppText/AppText';
import AppIcon from '../../../components/AppIcon/AppIcon';
import SurfaceCard from '../../../components/SurfaceCard/SurfaceCard';
import ProgressBar from '../../../components/ProgressBar/ProgressBar';
import PressableFeedback from '../../../components/PressableFeedback/PressableFeedback';
import { useAppTheme } from '../../../constants/theme';
import { uiStyles } from '../../../constants/uiTokens';
import { PAGE_COUNT } from '../../../audio/quranAudioIndex';
import { diskIndex } from '../../../services/downloads';
import {
  useDiskSelector,
  useFreeSpace,
} from '../../../services/downloads/hooks';
import {
  formatBytes,
  formatNumber,
  formatPercent,
} from '../../../utils/downloadFormat';
import { styles } from '../styles';

const Stat = ({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string;
}) => {
  const theme = useAppTheme();
  return (
    <View
      style={styles.summaryStat}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <AppIcon
        name={icon}
        type="MaterialCommunityIcons"
        size={16}
        color={theme.mutedText}
      />
      <AppText style={[styles.caption, { color: theme.mutedText }]}>
        {label}
      </AppText>
      <Text style={[uiStyles.numeric, styles.caption, { color: theme.text }]}>
        {value}
      </Text>
    </View>
  );
};

/** Pages downloaded out of 604 with a bar, space used, free space. */
const SummaryCard = () => {
  const theme = useAppTheme();
  const state = useDiskSelector(index => index.getState());
  const pages = useDiskSelector(index => index.getCompletePageCount());
  const bytes = useDiskSelector(index => index.getTotalBytes());
  const free = useFreeSpace();

  if (state === 'error') {
    return (
      <SurfaceCard style={styles.summaryError}>
        <View style={[styles.row, styles.gapSm]}>
          <AppIcon
            name="alert-circle-outline"
            type="MaterialCommunityIcons"
            size={20}
            color={theme.danger}
          />
          <AppText
            style={[
              styles.body,
              uiStyles.textRight,
              styles.flex1,
              { color: theme.danger },
            ]}
          >
            تعذّر قراءة الملفات المحمّلة.
          </AppText>
        </View>
        <PressableFeedback
          accessibilityRole="button"
          onPress={() => diskIndex.load()}
          style={[styles.bulkButton, { backgroundColor: theme.accentSoft }]}
        >
          <AppIcon
            name="refresh"
            type="MaterialCommunityIcons"
            size={18}
            color={theme.accent}
          />
          <AppText style={[styles.body, { color: theme.accent }]}>
            إعادة المحاولة
          </AppText>
        </PressableFeedback>
      </SurfaceCard>
    );
  }

  const ready = state === 'ready';
  const fraction = ready ? pages / PAGE_COUNT : 0;
  return (
    <SurfaceCard>
      <View
        style={styles.summaryTop}
        accessible
        accessibilityLabel={
          ready
            ? `الصفحات المحمّلة: ${pages} من ${PAGE_COUNT}`
            : 'جارٍ فحص الملفات المحمّلة'
        }
      >
        <View style={styles.summaryCount}>
          <Text
            style={[
              uiStyles.numeric,
              styles.summaryValue,
              { color: theme.text },
            ]}
          >
            {ready ? formatNumber(pages) : '—'}
          </Text>
          <AppText style={[styles.body, { color: theme.mutedText }]}>
            من {PAGE_COUNT} صفحة محمّلة
          </AppText>
        </View>
        {ready ? (
          <Text
            style={[
              uiStyles.numeric,
              styles.summaryPercent,
              { color: theme.accent },
            ]}
          >
            {formatPercent(fraction)}
          </Text>
        ) : (
          <ActivityIndicator size="small" color={theme.accent} />
        )}
      </View>
      <ProgressBar
        value={fraction}
        color={theme.accent}
        track={theme.track}
        height={8}
        style={styles.summaryBar}
      />
      <View style={styles.summaryStats}>
        <Stat
          icon="folder-music-outline"
          label="المستخدمة"
          value={ready ? formatBytes(bytes) : '…'}
        />
        <Stat
          icon="harddisk"
          label="المتاحة"
          value={free === null ? '—' : formatBytes(free)}
        />
      </View>
    </SurfaceCard>
  );
};

export default React.memo(SummaryCard);
