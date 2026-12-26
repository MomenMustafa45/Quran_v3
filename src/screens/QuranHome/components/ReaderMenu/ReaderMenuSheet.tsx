import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AppSheet from '../../../../components/AppSheet/AppSheet';
import AppText from '../../../../components/AppText/AppText';
import AppIcon from '../../../../components/AppIcon/AppIcon';
import PressableFeedback from '../../../../components/PressableFeedback/PressableFeedback';
import SegmentedControl from '../../../../components/SegmentedControl/SegmentedControl';
import { useAppTheme } from '../../../../constants/theme';
import { flexDirectionRow } from '../../../../constants/desingSystem';
import { RADIUS, SPACE, TYPE, uiStyles } from '../../../../constants/uiTokens';
import type { SoundType } from '../../../../store/slices/pageSlice';
import { useFavorites } from '../../../../services/favorites';
import { useKhatmaProgress } from '../../../../services/khatma';

export type ReaderMenuAction =
  | 'khatma'
  | 'favorites'
  | 'suras'
  | 'juz'
  | 'page'
  | 'settings';

type ReaderMenuSheetProps = {
  open: boolean;
  onClose: () => void;
  /** Runs once the sheet has closed, so it may open a modal or a screen. */
  onAction: (action: ReaderMenuAction) => void;
  soundType: SoundType;
  onChangeSoundType: (type: SoundType) => void;
  currentPage: number;
  suraName: string;
  juz: number;
};

const SOUND_SEGMENTS: ReadonlyArray<{ key: SoundType; label: string }> = [
  { key: 'word', label: 'كلمة' },
  { key: 'ayah', label: 'آية' },
  { key: 'page', label: 'صفحة' },
];

const SOUND_HINTS: Record<SoundType, string> = {
  word: 'اضغط على أي كلمة لسماع نطقها.',
  ayah: 'اضغط على أي كلمة لسماع الآية كاملة.',
  page: 'اضغط على أي كلمة لسماع الصفحة كاملة، واضغط مرة أخرى للإيقاف.',
};

const ITEMS: ReadonlyArray<{
  action: ReaderMenuAction;
  icon: string;
  label: string;
}> = [
  { action: 'khatma', icon: 'calendar-check-outline', label: 'خطة الختمة' },
  { action: 'favorites', icon: 'bookmark-multiple-outline', label: 'المفضلة' },
  { action: 'suras', icon: 'format-list-bulleted', label: 'فهرس السور' },
  { action: 'juz', icon: 'layers-outline', label: 'الأجزاء' },
  {
    action: 'page',
    icon: 'book-open-page-variant-outline',
    label: 'الانتقال إلى صفحة',
  },
  { action: 'settings', icon: 'cog-outline', label: 'الإعدادات' },
];

/**
 * Everything the reader needs now and then, out of the way of the page:
 * listening mode (changes in place), then navigation and settings.
 */
const ReaderMenuSheet = ({
  open,
  onClose,
  onAction,
  soundType,
  onChangeSoundType,
  currentPage,
  suraName,
  juz,
}: ReaderMenuSheetProps) => {
  const theme = useAppTheme();
  const favoriteCount = useFavorites().length;
  const { progress: khatmaProgress } = useKhatmaProgress();

  // Stays mounted while the closing animation runs.
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  const pending = useRef<ReaderMenuAction | null>(null);
  const onActionRef = useRef(onAction);
  useEffect(() => {
    onActionRef.current = onAction;
  }, [onAction]);

  const choose = (action: ReaderMenuAction) => {
    if (pending.current) return;
    pending.current = action;
    onClose();
  };

  const onClosed = useCallback(() => {
    setMounted(false);
    const action = pending.current;
    pending.current = null;
    if (action) onActionRef.current(action);
  }, []);

  return (
    <AppSheet
      visible={mounted || open}
      open={open}
      onRequestClose={onClose}
      onClosed={onClosed}
      header={
        <View style={styles.header}>
          <AppText
            accessibilityRole="header"
            numberOfLines={1}
            style={[styles.title, uiStyles.textCenter, { color: theme.text }]}
          >
            {suraName ? `سورة ${suraName}` : 'القائمة'}
          </AppText>
          <Text
            style={[
              uiStyles.numeric,
              styles.subtitle,
              uiStyles.textCenter,
              { color: theme.mutedText },
            ]}
          >
            صفحة {currentPage}
            {juz > 0 ? ` · الجزء ${juz}` : ''}
          </Text>
        </View>
      }
    >
      <View style={styles.block}>
        <View style={styles.labelRow}>
          <AppIcon
            name="headphones"
            type="MaterialCommunityIcons"
            size={16}
            color={theme.mutedText}
          />
          <AppText style={[styles.sectionLabel, { color: theme.mutedText }]}>
            وضع الاستماع
          </AppText>
        </View>
        <SegmentedControl
          accessibilityLabel="وضع الاستماع"
          segments={SOUND_SEGMENTS}
          value={soundType}
          onChange={onChangeSoundType}
          background={theme.surfaceAlt}
        />
        <AppText
          style={[styles.hint, uiStyles.textRight, { color: theme.mutedText }]}
        >
          {SOUND_HINTS[soundType]}
        </AppText>
      </View>

      <View style={[styles.tip, { backgroundColor: theme.accentSoft }]}>
        <AppIcon
          name="gesture-tap-hold"
          type="MaterialCommunityIcons"
          size={20}
          color={theme.accent}
        />
        <AppText
          style={[styles.tipText, uiStyles.textRight, { color: theme.text }]}
        >
          اضغط مطوّلًا على أي كلمة لعرض تفسير آيتها ومعاني كلماتها.
        </AppText>
      </View>

      <View style={[styles.menu, { backgroundColor: theme.surfaceAlt }]}>
        {ITEMS.map((item, index) => {
          const count = item.action === 'favorites' ? favoriteCount : 0;
          // Today's wird: "5/21" while reading, a check once it is done.
          const wird =
            item.action === 'khatma' && khatmaProgress?.wird
              ? khatmaProgress
              : null;
          return (
            <PressableFeedback
              key={item.action}
              scale={false}
              accessibilityRole="button"
              accessibilityLabel={
                wird
                  ? `${item.label}، ورد اليوم ${
                      wird.wirdDone
                        ? 'مكتمل'
                        : `${wird.wirdRead} من ${wird.wirdPages}`
                    }`
                  : count > 0
                  ? `${item.label}، ${count}`
                  : item.label
              }
              onPress={() => choose(item.action)}
              style={[
                styles.row,
                index > 0 && {
                  borderTopColor: theme.border,
                  borderTopWidth: StyleSheet.hairlineWidth,
                },
              ]}
            >
              <View
                style={[styles.rowIcon, { backgroundColor: theme.accentSoft }]}
              >
                <AppIcon
                  name={item.icon}
                  type="MaterialCommunityIcons"
                  size={20}
                  color={theme.accent}
                />
              </View>
              <AppText
                style={[
                  styles.rowLabel,
                  uiStyles.textRight,
                  { color: theme.text },
                ]}
              >
                {item.label}
              </AppText>
              {wird &&
                (wird.wirdDone ? (
                  <AppIcon
                    name="check-circle"
                    type="MaterialCommunityIcons"
                    size={20}
                    color={theme.success}
                  />
                ) : (
                  <Text
                    style={[
                      uiStyles.numeric,
                      styles.detail,
                      { color: theme.mutedText },
                    ]}
                  >
                    {`${wird.wirdRead}/${wird.wirdPages}`}
                  </Text>
                ))}
              {count > 0 && (
                <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                  <Text
                    style={[
                      uiStyles.numeric,
                      styles.badgeText,
                      { color: theme.onAccent },
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              )}
              <AppIcon
                name="chevron-back"
                type="Ionicons"
                size={18}
                color={theme.mutedText}
              />
            </PressableFeedback>
          );
        })}
      </View>
    </AppSheet>
  );
};

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    paddingHorizontal: SPACE.xl,
    rowGap: SPACE.xxs,
  },
  title: { fontSize: TYPE.headline },
  subtitle: { fontSize: TYPE.caption },
  block: { rowGap: SPACE.sm },
  labelRow: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    columnGap: SPACE.xs + 2,
    paddingHorizontal: SPACE.xs,
  },
  sectionLabel: { fontSize: TYPE.caption + 1 },
  hint: { fontSize: TYPE.caption, paddingHorizontal: SPACE.xs },
  tip: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    columnGap: SPACE.sm,
    borderRadius: RADIUS.md,
    paddingVertical: SPACE.sm,
    paddingHorizontal: SPACE.md,
  },
  tipText: { flex: 1, fontSize: TYPE.caption + 1 },
  menu: { borderRadius: RADIUS.md, overflow: 'hidden' },
  row: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    columnGap: SPACE.md,
    minHeight: 54,
    paddingHorizontal: SPACE.md,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: TYPE.title },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: SPACE.xs + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: TYPE.caption },
  detail: { fontSize: TYPE.caption },
});

export default ReaderMenuSheet;
