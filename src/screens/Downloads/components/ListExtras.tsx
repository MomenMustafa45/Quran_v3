import React from 'react';
import { View } from 'react-native';
import AppText from '../../../components/AppText/AppText';
import AppIcon from '../../../components/AppIcon/AppIcon';
import PressableFeedback from '../../../components/PressableFeedback/PressableFeedback';
import { useAppTheme } from '../../../constants/theme';
import { uiStyles } from '../../../constants/uiTokens';
import { useDiskSelector } from '../../../services/downloads/hooks';
import { confirmDelete, downloadSelection } from '../downloadActions';
import { ItemStatusKind, pageStatusLook } from '../downloadStatus';
import { styles } from '../styles';

/** "تحميل الكل" and "حذف الكل": always everything, never search results. */
function BulkActionsView() {
  const theme = useAppTheme();
  const ready = useDiskSelector(index => index.isReady());
  const hasAudio = useDiskSelector(index => index.getTotalBytes() > 0);
  const canDelete = ready && hasAudio;
  return (
    <View style={styles.bulkRow}>
      <PressableFeedback
        accessibilityRole="button"
        accessibilityLabel="تحميل المصحف كاملًا"
        accessibilityState={{ disabled: !ready }}
        disabled={!ready}
        onPress={() => downloadSelection({ kind: 'all' })}
        style={[
          styles.bulkButton,
          { backgroundColor: theme.accent },
          !ready && uiStyles.disabled,
        ]}
      >
        <AppIcon
          name="cloud-download-outline"
          type="MaterialCommunityIcons"
          size={20}
          color={theme.onAccent}
        />
        <AppText style={[styles.body, { color: theme.onAccent }]}>
          تحميل الكل
        </AppText>
      </PressableFeedback>
      <PressableFeedback
        accessibilityRole="button"
        accessibilityLabel="حذف جميع الصوتيات"
        accessibilityState={{ disabled: !canDelete }}
        disabled={!canDelete}
        onPress={() => confirmDelete({ kind: 'all' })}
        style={[
          styles.bulkButton,
          { backgroundColor: theme.dangerSoft },
          !canDelete && uiStyles.disabled,
        ]}
      >
        <AppIcon
          name="trash-can-outline"
          type="MaterialCommunityIcons"
          size={20}
          color={theme.danger}
        />
        <AppText style={[styles.body, { color: theme.danger }]}>
          حذف الكل
        </AppText>
      </PressableFeedback>
    </View>
  );
}
export const BulkActions = React.memo(BulkActionsView);

const LEGEND: ReadonlyArray<{ kind: ItemStatusKind; label: string }> = [
  { kind: 'done', label: 'محمّلة' },
  { kind: 'partial', label: 'جزئية' },
  { kind: 'downloading', label: 'جارٍ التحميل' },
  { kind: 'queued', label: 'في الانتظار' },
  { kind: 'failed', label: 'تعذّر' },
  { kind: 'none', label: 'غير محمّلة' },
];

/** What the page cell icons and tints mean. */
function StatusLegendView() {
  const theme = useAppTheme();
  return (
    <View
      style={styles.legend}
      accessible
      accessibilityLabel={`دليل الحالات: ${LEGEND.map(i => i.label).join(
        '، ',
      )}`}
    >
      {LEGEND.map(item => {
        const look = pageStatusLook({ kind: item.kind, percent: 0 });
        const soft = look.soft(theme);
        return (
          <View key={item.kind} style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                {
                  backgroundColor:
                    soft === theme.surface ? theme.surfaceAlt : soft,
                },
              ]}
            >
              <AppIcon
                name={look.icon}
                type="MaterialCommunityIcons"
                size={13}
                color={look.color(theme)}
              />
            </View>
            <AppText style={[styles.caption, { color: theme.mutedText }]}>
              {item.label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}
export const StatusLegend = React.memo(StatusLegendView);

/** Friendly empty state of a search. */
export const EmptyResults = ({
  query,
  hint,
  onClear,
}: {
  query: string;
  hint: string;
  onClear: () => void;
}) => {
  const theme = useAppTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.accentSoft }]}>
        <AppIcon
          name="text-search"
          type="MaterialCommunityIcons"
          size={30}
          color={theme.accent}
        />
      </View>
      <AppText
        accessibilityRole="header"
        style={[styles.title, uiStyles.textCenter, { color: theme.text }]}
      >
        لا توجد نتائج لـ«{query.trim()}»
      </AppText>
      <AppText
        style={[
          styles.caption,
          uiStyles.textCenter,
          { color: theme.mutedText },
        ]}
      >
        {hint}
      </AppText>
      <PressableFeedback
        accessibilityRole="button"
        onPress={onClear}
        style={[styles.emptyButton, { backgroundColor: theme.surfaceAlt }]}
      >
        <AppText style={[styles.body, { color: theme.text }]}>
          مسح البحث
        </AppText>
      </PressableFeedback>
    </View>
  );
};
