import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import {
  FlatList,
  ListRenderItem,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenHeader from '../../components/ScreenHeader/ScreenHeader';
import AppText from '../../components/AppText/AppText';
import AppSheetHost from '../../components/AppSheet/AppSheetHost';
import { useAppTheme } from '../../constants/theme';
import { uiStyles } from '../../constants/uiTokens';
import { flexDirectionRow } from '../../constants/desingSystem';
import {
  ALL_PAGES,
  JUZ_COUNT,
  SURA_COUNT,
  getJuzPageRange,
  getSuraName,
  getSuraPageRange,
} from '../../audio/quranAudioIndex';
import { useDiskIndexState } from '../../services/downloads/hooks';
import {
  JUZS,
  PAGES,
  SURAS,
  countLabel,
  suraLabel,
} from '../../utils/downloadFormat';
import SummaryCard from './components/SummaryCard';
import ProgressPanel from './components/ProgressPanel';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl';
import SearchField from './components/SearchField';
import PageCell from './components/PageCell';
import RangeRow from './components/RangeRow';
import {
  BulkActions,
  EmptyResults,
  StatusLegend,
} from './components/ListExtras';
import { SearchResult, SearchTab, searchDownloads, surasInJuz } from './search';
import {
  CELL_GAP,
  LIST_PADDING,
  PAGE_CELL_MIN_WIDTH,
  SIDE_PANE_MAX,
  SIDE_PANE_MIN,
  styles,
} from './styles';

const SEGMENTS: ReadonlyArray<{ key: SearchTab; label: string }> = [
  { key: 'pages', label: 'الصفحات' },
  { key: 'juz', label: 'الأجزاء' },
  { key: 'suras', label: 'السور' },
];

const PLACEHOLDERS: Record<SearchTab, string> = {
  suras: 'ابحث باسم السورة أو رقمها',
  juz: 'رقم الجزء، أو سورة فيه',
  pages: 'رقم الصفحة، أو اسم سورة لعرض صفحاتها',
};

const EMPTY_HINTS: Record<SearchTab, string> = {
  suras: 'جرّب رقمًا من 1 إلى 114، أو جزءًا من اسم السورة.',
  juz: 'جرّب رقمًا من 1 إلى 30، أو اسم سورة في الجزء.',
  pages: 'جرّب رقمًا من 1 إلى 604، أو اسم سورة لعرض صفحاتها.',
};

type RangeItem = {
  id: number;
  title: string;
  subtitle: string;
  from: number;
  to: number;
};

const rangeSubtitle = (from: number, to: number) =>
  from === to ? `صفحة ${from}` : `الصفحات ${from}–${to}`;

const SURA_ITEMS: RangeItem[] = Array.from({ length: SURA_COUNT }, (_, i) => {
  const [from, to] = getSuraPageRange(i + 1);
  return {
    id: i + 1,
    title: getSuraName(i + 1),
    subtitle: rangeSubtitle(from, to),
    from,
    to,
  };
});

const JUZ_ITEMS: RangeItem[] = Array.from({ length: JUZ_COUNT }, (_, i) => {
  const [from, to] = getJuzPageRange(i + 1);
  return {
    id: i + 1,
    title: `الجزء ${i + 1}`,
    subtitle: rangeSubtitle(from, to),
    from,
    to,
  };
});

const pageKey = (page: number) => `p${page}`;
const rangeKey = (item: RangeItem) => `r${item.id}`;
// Page 1 at the top right, as a mushaf reads.
const columnWrapper = { flexDirection: flexDirectionRow } as const;

function resultCountText(tab: SearchTab, result: SearchResult): string {
  const n = result.ids.length;
  if (n === 0) return '';
  switch (tab) {
    case 'suras':
      return `النتائج: ${countLabel(n, SURAS)}`;
    case 'juz':
      return `النتائج: ${countLabel(n, JUZS)}`;
    case 'pages': {
      const via = result.viaSuras;
      const source =
        via.length === 1
          ? ` من ${suraLabel(via[0])}`
          : via.length > 1
          ? ` من ${countLabel(via.length, SURAS)}`
          : '';
      return `النتائج: ${countLabel(n, PAGES)}${source}`;
    }
  }
}

function juzNote(juz: number, viaSuras: number[]): string | undefined {
  if (viaSuras.length === 0) return undefined;
  const inJuz = surasInJuz(juz, viaSuras);
  if (inJuz.length === 0) return undefined;
  const first = `فيه ${suraLabel(inJuz[0])}`;
  return inJuz.length > 1 ? `${first} وغيرها` : first;
}

const DownloadsScreen = () => {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The app root already pads the safe area; measure what is left.
  const width = window.width - insets.left - insets.right;
  const isLandscape = window.width > window.height;

  const [segment, setSegment] = useState<SearchTab>('pages');
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const deferredQuery = useDeferredValue(query);

  // One directory scan, after the push animation.
  useDiskIndexState(350);

  const result = useMemo(
    () => searchDownloads(deferredQuery, segment),
    [deferredQuery, segment],
  );
  const searching = result !== null;

  const onSegment = useCallback((key: SearchTab) => {
    setSegment(key);
    setQuery('');
  }, []);
  const clearQuery = useCallback(() => setQuery(''), []);

  // Layout: controls above the list (portrait) or beside it (landscape).
  const sideWidth = isLandscape
    ? Math.min(SIDE_PANE_MAX, Math.max(SIDE_PANE_MIN, width * 0.38))
    : 0;
  const listWidth = width - sideWidth;
  const gridInner = listWidth - (LIST_PADDING - CELL_GAP / 2) * 2;
  const columns = Math.max(
    4,
    Math.floor(gridInner / (PAGE_CELL_MIN_WIDTH + CELL_GAP)),
  );
  const cellWidth = gridInner / columns - CELL_GAP;

  const pageData = useMemo(
    () =>
      result && segment === 'pages' ? result.ids : (ALL_PAGES as number[]),
    [result, segment],
  );

  const rangeData = useMemo(() => {
    const base = segment === 'suras' ? SURA_ITEMS : JUZ_ITEMS;
    if (!result || segment === 'pages') return base;
    return result.ids.map(id => base[id - 1]);
  }, [result, segment]);

  const viaSuras = segment === 'juz' && result ? result.viaSuras : null;

  const renderPage = useCallback<ListRenderItem<number>>(
    ({ item }) => <PageCell page={item} width={cellWidth} />,
    [cellWidth],
  );

  const renderRange = useCallback<ListRenderItem<RangeItem>>(
    ({ item }) => (
      <RangeRow
        number={item.id}
        title={item.title}
        subtitle={item.subtitle}
        note={viaSuras ? juzNote(item.id, viaSuras) : undefined}
        from={item.from}
        to={item.to}
        selection={{ kind: segment === 'suras' ? 'sura' : 'juz', id: item.id }}
      />
    ),
    [segment, viaSuras],
  );

  // Stable element: the list does not re-render rows when progress ticks.
  const listHeader = useMemo(() => {
    const showBulk = !searching && !isLandscape;
    const showLegend = segment === 'pages';
    if (!showBulk && !showLegend) return undefined;
    return (
      <View
        style={[styles.listHeader, segment === 'pages' && styles.gridHeader]}
      >
        {showBulk && <BulkActions />}
        {showLegend && <StatusLegend />}
      </View>
    );
  }, [searching, isLandscape, segment]);

  const listEmpty = useMemo(
    () =>
      searching ? (
        <EmptyResults
          query={deferredQuery}
          hint={EMPTY_HINTS[segment]}
          onClear={clearQuery}
        />
      ) : undefined,
    [searching, deferredQuery, segment, clearQuery],
  );

  const common = {
    ListHeaderComponent: listHeader,
    ListEmptyComponent: listEmpty,
    keyboardShouldPersistTaps: 'handled',
    keyboardDismissMode: 'on-drag',
    initialNumToRender: 24,
    maxToRenderPerBatch: 24,
    windowSize: 7,
    removeClippedSubviews: true,
  } as const;

  const list =
    segment === 'pages' ? (
      <FlatList
        key={`pages-${columns}`}
        data={pageData}
        numColumns={columns}
        columnWrapperStyle={columnWrapper}
        keyExtractor={pageKey}
        renderItem={renderPage}
        contentContainerStyle={styles.listContent}
        {...common}
      />
    ) : (
      <FlatList
        key={segment}
        data={rangeData}
        keyExtractor={rangeKey}
        renderItem={renderRange}
        contentContainerStyle={styles.rangeListContent}
        {...common}
      />
    );

  const countText = result ? resultCountText(segment, result) : '';

  const controls = (
    <>
      <SegmentedControl
        segments={SEGMENTS}
        value={segment}
        onChange={onSegment}
      />
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder={PLACEHOLDERS[segment]}
        onFocusChange={setSearchFocused}
      />
      {!!countText && (
        <AppText
          accessibilityLiveRegion="polite"
          style={[
            styles.resultCount,
            uiStyles.textRight,
            { color: theme.mutedText },
          ]}
        >
          {countText}
        </AppText>
      )}
    </>
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScreenHeader title="إدارة التحميلات" onBack={navigation.goBack} />
      {isLandscape ? (
        <View style={styles.landscapeBody}>
          <ScrollView
            style={[styles.sidePane, { width: sideWidth }]}
            contentContainerStyle={styles.sidePaneContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <SummaryCard />
            <ProgressPanel />
            {controls}
            {!searching && <BulkActions />}
          </ScrollView>
          <View style={styles.flex1}>{list}</View>
        </View>
      ) : (
        <>
          <View style={styles.pinned}>
            {/* Room for results while typing: the summary steps aside. */}
            {!searchFocused && (
              <Animated.View
                entering={FadeIn.duration(180)}
                exiting={FadeOut.duration(120)}
              >
                <SummaryCard />
              </Animated.View>
            )}
            <ProgressPanel />
            {controls}
          </View>
          {list}
        </>
      )}
      <AppSheetHost />
    </View>
  );
};

export default DownloadsScreen;
