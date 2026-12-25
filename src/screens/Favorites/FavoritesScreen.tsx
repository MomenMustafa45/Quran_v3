import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import ScreenHeader from '../../components/ScreenHeader/ScreenHeader';
import AppText from '../../components/AppText/AppText';
import AppIcon from '../../components/AppIcon/AppIcon';
import PressableFeedback from '../../components/PressableFeedback/PressableFeedback';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl';
import { useAppTheme } from '../../constants/theme';
import { COLORS } from '../../constants/colors';
import { cardElevation, uiStyles } from '../../constants/uiTokens';
import { useAppSelector } from '../../store/hooks/storeHooks';
import {
  FavoritePage,
  favorites,
  useFavorites,
} from '../../services/favorites';
import { getPageLocation } from '../../utils/pageLocation';
import type { AppStackParamList } from '../../navigation';
import { formatAddedAt } from './formatAddedAt';
import { styles } from './styles';

const analytics = getAnalytics();

type SortKey = 'recent' | 'mushaf';

const SORT_SEGMENTS: ReadonlyArray<{ key: SortKey; label: string }> = [
  { key: 'recent', label: 'الأحدث' },
  { key: 'mushaf', label: 'ترتيب المصحف' },
];

const UNDO_MS = 5000;

/** "سورة البقرة" / "سورتا الفاتحة والبقرة" / "سور النبأ، النازعات، عبس". */
function surasTitle(names: string[]) {
  if (names.length === 2) return `سورتا ${names[0]} و${names[1]}`;
  if (names.length > 2) return `سور ${names.join('، ')}`;
  return `سورة ${names[0] ?? ''}`;
}

const FavoritesScreen = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const all = useFavorites();
  const currentPage = useAppSelector(state => state.page.currentPage);
  const [sort, setSort] = useState<SortKey>('recent');

  const data = useMemo(
    () => (sort === 'recent' ? all : [...all].sort((a, b) => a.page - b.page)),
    [all, sort],
  );

  // Undo for the last removal.
  const [removed, setRemoved] = useState<FavoritePage | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearUndoTimer = () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
  };
  useEffect(() => clearUndoTimer, []);

  const remove = useCallback((page: number) => {
    const entry = favorites.remove(page);
    if (!entry) return;
    logEvent(analytics, 'favorite_removed', {
      page_number: page,
      source: 'favorites_screen',
    });
    clearUndoTimer();
    setRemoved(entry);
    undoTimer.current = setTimeout(() => setRemoved(null), UNDO_MS);
  }, []);

  const undo = () => {
    if (removed) favorites.restore(removed);
    clearUndoTimer();
    setRemoved(null);
  };

  const open = useCallback(
    (page: number) => {
      logEvent(analytics, 'favorite_opened', { page_number: page });
      navigation.popTo('QuranHome', { jumpTo: page, jumpId: Date.now() });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: { item: FavoritePage }) => (
      <FavoriteRow
        item={item}
        isCurrent={item.page === currentPage}
        onOpen={open}
        onRemove={remove}
      />
    ),
    [currentPage, open, remove],
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScreenHeader title="المفضلة" onBack={navigation.goBack} />
      <FlatList
        data={data}
        keyExtractor={item => `fav-${item.page}`}
        renderItem={renderItem}
        style={styles.list}
        contentContainerStyle={[
          styles.listContent,
          data.length === 0 && styles.listContentEmpty,
          { paddingBottom: insets.bottom + 96 },
        ]}
        ListHeaderComponent={
          all.length > 1 ? (
            <SegmentedControl
              accessibilityLabel="ترتيب المفضلة"
              segments={SORT_SEGMENTS}
              value={sort}
              onChange={setSort}
              style={styles.sort}
            />
          ) : undefined
        }
        ListEmptyComponent={<EmptyState />}
        showsVerticalScrollIndicator={false}
      />

      {removed && (
        <Animated.View
          entering={FadeInDown.duration(180)}
          exiting={FadeOutDown.duration(150)}
          accessibilityLiveRegion="polite"
          style={[
            styles.snackbar,
            { backgroundColor: theme.text, bottom: insets.bottom + 16 },
          ]}
        >
          <AppText
            numberOfLines={1}
            style={[styles.snackbarText, { color: theme.background }]}
          >
            أُزيلت صفحة {removed.page} من المفضلة
          </AppText>
          <PressableFeedback
            accessibilityRole="button"
            accessibilityLabel="تراجع"
            onPress={undo}
            hitSlop={8}
            style={styles.snackbarButton}
          >
            <AppText
              style={[
                styles.snackbarAction,
                {
                  color: theme.isDark ? COLORS.deepGold : COLORS.goldAccent,
                },
              ]}
            >
              تراجع
            </AppText>
          </PressableFeedback>
        </Animated.View>
      )}
    </View>
  );
};

const FavoriteRow = React.memo(
  ({
    item,
    isCurrent,
    onOpen,
    onRemove,
  }: {
    item: FavoritePage;
    isCurrent: boolean;
    onOpen: (page: number) => void;
    onRemove: (page: number) => void;
  }) => {
    const theme = useAppTheme();
    const { suraNames, juz } = getPageLocation(item.page);
    const title = surasTitle(suraNames);
    const meta = [`الجزء ${juz}`, formatAddedAt(item.addedAt)]
      .filter(Boolean)
      .join(' · ');

    return (
      // The card is the button; pressing tints it (no opacity, so the soft
      // shadow never shows through).
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`صفحة ${item.page}، ${title}، ${meta}`}
        accessibilityHint="يفتح الصفحة"
        onPress={() => onOpen(item.page)}
        style={({ pressed }) => [
          styles.card,
          cardElevation(theme),
          { backgroundColor: pressed ? theme.surfaceAlt : theme.surface },
        ]}
      >
        <View style={[styles.pageBadge, { backgroundColor: theme.accentSoft }]}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              uiStyles.numeric,
              styles.pageNumber,
              { color: theme.accent },
            ]}
          >
            {item.page}
          </Text>
          <AppText style={[styles.pageWord, { color: theme.accent }]}>
            صفحة
          </AppText>
        </View>

        <View style={styles.rowText}>
          <AppText
            numberOfLines={1}
            style={[styles.title, uiStyles.textRight, { color: theme.text }]}
          >
            {title}
          </AppText>
          <AppText
            numberOfLines={1}
            style={[
              styles.meta,
              uiStyles.textRight,
              { color: theme.mutedText },
            ]}
          >
            {meta}
          </AppText>
          {isCurrent && (
            <View style={styles.currentRow}>
              <View
                style={[styles.currentDot, { backgroundColor: theme.success }]}
              />
              <AppText style={[styles.meta, { color: theme.success }]}>
                تقرؤها الآن
              </AppText>
            </View>
          )}
        </View>

        <PressableFeedback
          accessibilityRole="button"
          accessibilityLabel={`إزالة صفحة ${item.page} من المفضلة`}
          onPress={() => onRemove(item.page)}
          hitSlop={6}
          style={styles.removeButton}
        >
          <AppIcon
            name="bookmark-remove-outline"
            type="MaterialCommunityIcons"
            size={22}
            color={theme.mutedText}
          />
        </PressableFeedback>
      </Pressable>
    );
  },
);

const EmptyState = () => {
  const theme = useAppTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.accentSoft }]}>
        <AppIcon
          name="bookmark-outline"
          type="MaterialCommunityIcons"
          size={36}
          color={theme.accent}
        />
      </View>
      <AppText
        style={[styles.emptyTitle, uiStyles.textCenter, { color: theme.text }]}
      >
        لا توجد صفحات في المفضلة بعد
      </AppText>
      <AppText
        style={[
          styles.emptyText,
          uiStyles.textCenter,
          { color: theme.mutedText },
        ]}
      >
        اضغط على أيقونة الإشارة أعلى صفحة القراءة لحفظ الصفحة هنا والعودة إليها
        بسرعة.
      </AppText>
    </View>
  );
};

export default FavoritesScreen;
