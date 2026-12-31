import React, { ReactNode, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import ScreenHeader from '../../components/ScreenHeader/ScreenHeader';
import AppText from '../../components/AppText/AppText';
import AppIcon from '../../components/AppIcon/AppIcon';
import SurfaceCard from '../../components/SurfaceCard/SurfaceCard';
import ProgressBar from '../../components/ProgressBar/ProgressBar';
import PressableFeedback from '../../components/PressableFeedback/PressableFeedback';
import { COLORS } from '../../constants/colors';
import { useAppTheme } from '../../constants/theme';
import { cardElevation, uiStyles } from '../../constants/uiTokens';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { setItem } from '../../../storage';
import {
  setKeepAwake,
  setNightTheme,
  setSoundColors,
  setThemeMode,
  setWordFontSize,
} from '../../store/slices/pageSlice';
import {
  DAY_START_HOUR,
  NIGHT_START_HOUR,
  NightTheme,
  ThemeMode,
} from '../../constants/themeMode';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl';
import { useAppDispatch, useAppSelector } from '../../store/hooks/storeHooks';
import { PAGE_COUNT } from '../../audio/quranAudioIndex';
import {
  useDiskIndexState,
  useDiskSelector,
  useDownloadSelector,
} from '../../services/downloads/hooks';
import { getCachedDownloadSummary } from '../../services/downloads';
import { formatBytes, formatNumber } from '../../utils/downloadFormat';
import type { AppStackParamList } from '../../navigation';
import { styles } from './styles';

/** The highlight colors offered (same choices as before). */
const HIGHLIGHT_COLORS = [
  { color: COLORS.lightCream, name: 'كريمي' },
  { color: COLORS.deepGold, name: 'ذهبي داكن' },
  { color: COLORS.calligraphyBlack, name: 'أسود' },
  { color: COLORS.goldAccent, name: 'ذهبي' },
];

const MIN_FONT_SIZE = 4.0;
const MAX_FONT_SIZE = 6.0;

const PREVIEW_WORDS = ['ٱلْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'ٱلْعَٰلَمِينَ'];
const HIGHLIGHTED_INDEX = 1;

/** Readable check mark on a swatch of any color. */
function onColor(hex: string) {
  const v = hex.replace('#', '');
  const full = v.length === 3 ? v.replace(/./g, c => c + c) : v;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? COLORS.calligraphyBlack : COLORS.white;
}

const SectionTitle = ({ icon, title }: { icon: string; title: string }) => {
  const theme = useAppTheme();
  return (
    <View style={styles.sectionTitle}>
      <AppIcon
        name={icon}
        type="MaterialCommunityIcons"
        size={16}
        color={theme.mutedText}
      />
      <AppText
        accessibilityRole="header"
        style={[styles.sectionTitleText, { color: theme.mutedText }]}
      >
        {title}
      </AppText>
    </View>
  );
};

const RowIcon = ({ name }: { name: string }) => {
  const theme = useAppTheme();
  return (
    <View style={[styles.rowIcon, { backgroundColor: theme.accentSoft }]}>
      <AppIcon
        name={name}
        type="MaterialCommunityIcons"
        size={20}
        color={theme.accent}
      />
    </View>
  );
};

const Divider = () => {
  const theme = useAppTheme();
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
};

// ---------------------------------------------------------------------------
// المظهر

const THEME_SEGMENTS: ReadonlyArray<{ key: ThemeMode; label: string }> = [
  { key: 'light', label: 'فاتح' },
  { key: 'sepia', label: 'ورقي' },
  { key: 'dark', label: 'داكن' },
  { key: 'auto', label: 'تلقائي' },
];

const NIGHT_THEME_SEGMENTS: ReadonlyArray<{ key: NightTheme; label: string }> =
  [
    { key: 'dark', label: 'داكن' },
    { key: 'sepia', label: 'ورقي' },
  ];

const THEME_ICONS: Record<ThemeMode, string> = {
  light: 'white-balance-sunny',
  sepia: 'book-open-page-variant-outline',
  dark: 'weather-night',
  auto: 'theme-light-dark',
};

const THEME_CAPTIONS: Record<ThemeMode, string> = {
  light: 'ألوان فاتحة للقراءة نهارًا',
  sepia: 'لون الورق الدافئ، أخف على العين',
  dark: 'ألوان داكنة مريحة للعين',
  auto: `فاتح نهارًا، ويتغيّر ليلًا من ${NIGHT_START_HOUR}:00 حتى ${DAY_START_HOUR}:00`,
};

const ThemeControl = () => {
  const theme = useAppTheme();
  const dispatch = useAppDispatch();
  const themeMode = useAppSelector(state => state.page.themeMode);
  const nightTheme = useAppSelector(state => state.page.nightTheme);

  const changeThemeMode = (value: ThemeMode) => {
    setItem(STORAGE_KEYS.THEME_MODE, value);
    dispatch(setThemeMode(value));
  };
  const changeNightTheme = (value: NightTheme) => {
    setItem(STORAGE_KEYS.NIGHT_THEME, value);
    dispatch(setNightTheme(value));
  };

  return (
    <View style={styles.card}>
      <View style={[styles.row, styles.gapMd]}>
        <RowIcon name={THEME_ICONS[themeMode]} />
        <View style={styles.rowText}>
          <AppText style={[styles.label, { color: theme.text }]}>
            المظهر
          </AppText>
          <AppText style={[styles.caption, { color: theme.mutedText }]}>
            {THEME_CAPTIONS[themeMode]}
          </AppText>
        </View>
      </View>
      <SegmentedControl
        accessibilityLabel="المظهر"
        segments={THEME_SEGMENTS}
        value={themeMode}
        onChange={changeThemeMode}
        background={theme.surfaceAlt}
      />
      {themeMode === 'auto' && (
        <View style={styles.swatchBlock}>
          <AppText style={[styles.caption, { color: theme.text }]}>
            مظهر الليل
          </AppText>
          <SegmentedControl
            accessibilityLabel="مظهر الليل"
            segments={NIGHT_THEME_SEGMENTS}
            value={nightTheme}
            onChange={changeNightTheme}
            background={theme.surfaceAlt}
          />
        </View>
      )}
    </View>
  );
};

const KeepAwakeRow = () => {
  const theme = useAppTheme();
  const dispatch = useAppDispatch();
  const keepAwake = useAppSelector(state => state.page.keepAwake);

  const changeKeepAwake = (value: boolean) => {
    setItem(STORAGE_KEYS.KEEP_AWAKE, value);
    dispatch(setKeepAwake(value));
  };

  return (
    <View style={[styles.row, styles.gapMd]}>
      <RowIcon name={keepAwake ? 'cellphone-screenshot' : 'cellphone-off'} />
      <View style={styles.rowText}>
        <AppText style={[styles.label, { color: theme.text }]}>
          إبقاء الشاشة مضاءة
        </AppText>
        <AppText style={[styles.caption, { color: theme.mutedText }]}>
          {keepAwake
            ? 'لا تنطفئ الشاشة أثناء القراءة'
            : 'تنطفئ الشاشة كالمعتاد'}
        </AppText>
      </View>
      <Switch
        accessibilityLabel="إبقاء الشاشة مضاءة أثناء القراءة"
        value={keepAwake}
        onValueChange={changeKeepAwake}
        thumbColor={theme.isDark ? theme.accent : theme.surface}
        ios_backgroundColor={theme.track}
        trackColor={{ false: theme.track, true: theme.accent }}
      />
    </View>
  );
};

const WordSizeControl = () => {
  const theme = useAppTheme();
  const dispatch = useAppDispatch();
  const wordFontSize = useAppSelector(state => state.page.wordFontSize);
  const window = useWindowDimensions();
  // Live while dragging; saved and applied to the page when released.
  const [preview, setPreview] = useState(wordFontSize);
  useEffect(() => setPreview(wordFontSize), [wordFontSize]);

  const handleFontSizeChange = (value: number) => {
    const valueFixed = value.toFixed(1);
    setItem(STORAGE_KEYS.WORD_FONT_SIZE, valueFixed.toString());
    dispatch(setWordFontSize(Number(valueFixed)));
  };

  // The page sizes words in vw of the portrait page width.
  const pageWidth = Math.min(window.width, window.height);
  const previewFontSize = (preview / 100) * pageWidth;

  return (
    <View style={styles.card}>
      <View style={[styles.row, styles.gapMd]}>
        <RowIcon name="format-size" />
        <View style={styles.rowText}>
          <AppText style={[styles.label, { color: theme.text }]}>
            حجم الكلمة
          </AppText>
          <AppText style={[styles.caption, { color: theme.mutedText }]}>
            اختر حجمًا لا تخرج معه الكلمات عن إطار الشاشة.
          </AppText>
        </View>
        <View
          style={[styles.valueBadge, { backgroundColor: theme.surfaceAlt }]}
        >
          <Text
            style={[uiStyles.numeric, styles.valueText, { color: theme.text }]}
          >
            {preview.toFixed(1)}
          </Text>
        </View>
      </View>

      <View
        style={[styles.preview, { backgroundColor: theme.readerBackground }]}
        accessible
        accessibilityLabel="معاينة حجم الكلمة"
      >
        <AppText
          style={[
            styles.previewText,
            { fontSize: previewFontSize, color: theme.readerText },
          ]}
        >
          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
        </AppText>
        <AppText style={[styles.previewCaption, { color: theme.mutedText }]}>
          معاينة بالحجم الذي ستظهر به الكلمات في الصفحة
        </AppText>
      </View>

      <View style={styles.sliderRow}>
        <AppText style={[styles.sliderEndLarge, { color: theme.mutedText }]}>
          أ
        </AppText>
        <Slider
          style={styles.slider}
          accessibilityLabel="حجم الكلمة"
          minimumValue={MIN_FONT_SIZE}
          maximumValue={MAX_FONT_SIZE}
          step={0.1}
          minimumTrackTintColor={theme.accent}
          maximumTrackTintColor={theme.track}
          thumbTintColor={theme.accent}
          value={wordFontSize}
          onValueChange={setPreview}
          onSlidingComplete={handleFontSizeChange}
        />
        <AppText style={[styles.sliderEndSmall, { color: theme.mutedText }]}>
          أ
        </AppText>
      </View>
    </View>
  );
};

// ---------------------------------------------------------------------------
// التلاوة

const SwatchRow = ({
  title,
  selected,
  onSelect,
}: {
  title: string;
  selected: string;
  onSelect: (color: string) => void;
}) => {
  const theme = useAppTheme();
  return (
    <View style={styles.swatchBlock}>
      <AppText style={[styles.caption, { color: theme.text }]}>{title}</AppText>
      <View style={styles.swatches} accessibilityRole="radiogroup">
        {HIGHLIGHT_COLORS.map(item => {
          const isSelected = item.color === selected;
          return (
            <PressableFeedback
              key={item.color}
              accessibilityRole="radio"
              accessibilityLabel={`${title}: ${item.name}`}
              accessibilityState={{ selected: isSelected, checked: isSelected }}
              onPress={() => onSelect(item.color)}
              style={[
                styles.swatchRing,
                isSelected && { borderColor: theme.accent },
              ]}
            >
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: item.color, borderColor: theme.border },
                ]}
              >
                {isSelected && (
                  <AppIcon
                    name="check"
                    type="MaterialCommunityIcons"
                    size={20}
                    color={onColor(item.color)}
                  />
                )}
              </View>
            </PressableFeedback>
          );
        })}
      </View>
    </View>
  );
};

const HighlightControl = () => {
  const theme = useAppTheme();
  const dispatch = useAppDispatch();
  const soundColors = useAppSelector(state => state.page.soundColors);

  // Same saving as before: the storage key, then the reader colors.
  const setTextColor = (color: string) => {
    setItem(STORAGE_KEYS.LISTEN_WORD_COLOR, color);
    dispatch(setSoundColors({ ...soundColors, wordTextColor: color }));
  };
  const setBgColor = (color: string) => {
    setItem(STORAGE_KEYS.LISTEN_WORD_BG_COLOR, color);
    dispatch(setSoundColors({ ...soundColors, wordBgColor: color }));
  };

  return (
    <View style={styles.card}>
      <View style={[styles.row, styles.gapMd]}>
        <RowIcon name="marker" />
        <View style={styles.rowText}>
          <AppText style={[styles.label, { color: theme.text }]}>
            تمييز الكلمة أثناء الاستماع
          </AppText>
          <AppText style={[styles.caption, { color: theme.mutedText }]}>
            تظهر الكلمة المقروءة بهذين اللونين.
          </AppText>
        </View>
      </View>

      <View
        style={[styles.preview, { backgroundColor: theme.readerBackground }]}
        accessible
        accessibilityLabel="معاينة تمييز الكلمة"
      >
        <View style={styles.previewLine}>
          {PREVIEW_WORDS.map((word, i) => (
            <AppText
              key={word}
              style={[
                styles.previewWord,
                i === HIGHLIGHTED_INDEX
                  ? [
                      styles.highlightedWord,
                      {
                        color: soundColors.wordTextColor,
                        backgroundColor: soundColors.wordBgColor,
                      },
                    ]
                  : { color: theme.readerText },
              ]}
            >
              {word}
            </AppText>
          ))}
        </View>
      </View>

      <SwatchRow
        title="لون الكلمة"
        selected={soundColors.wordTextColor}
        onSelect={setTextColor}
      />
      <SwatchRow
        title="لون الخلفية"
        selected={soundColors.wordBgColor}
        onSelect={setBgColor}
      />
    </View>
  );
};

// ---------------------------------------------------------------------------
// التحميلات

/** "إدارة التحميلات" with pages downloaded, space used and activity. */
const DownloadsRow = ({ onPress }: { onPress: () => void }) => {
  const theme = useAppTheme();
  // Scan after the push animation, so opening Settings stays smooth.
  const state = useDiskIndexState(500);
  const pages = useDiskSelector(index => index.getCompletePageCount());
  const bytes = useDiskSelector(index => index.getTotalBytes());
  const activity = useDownloadSelector(s => {
    if (!s.hasWork) return '';
    if (s.status === 'running')
      return `جارٍ التحميل ${Math.floor(s.progress * 100)}٪`;
    if (s.status === 'paused') return 'التحميل متوقف مؤقتًا';
    if (s.status === 'offline') return 'التحميل بانتظار الاتصال';
    return 'التحميل متوقف: المساحة غير كافية';
  });

  const summary =
    state === 'ready' ? { pages, bytes } : getCachedDownloadSummary();
  const summaryText = summary
    ? `${formatNumber(summary.pages)} من ${PAGE_COUNT} صفحة · ${formatBytes(
        summary.bytes,
      )}`
    : 'جارٍ حساب الصوتيات المحمّلة…';

  return (
    // The card itself is the button. Press feedback tints its background
    // (no opacity), so the soft shadow never shows through the card.
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`إدارة التحميلات، ${summaryText}${
        activity ? `، ${activity}` : ''
      }`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.navCard,
        cardElevation(theme),
        { backgroundColor: pressed ? theme.surfaceAlt : theme.surface },
      ]}
    >
      <View style={styles.navRow}>
        <RowIcon name="folder-download-outline" />
        <View style={styles.rowText}>
          <AppText style={[styles.label, { color: theme.text }]}>
            إدارة التحميلات
          </AppText>
          <AppText style={[styles.caption, { color: theme.mutedText }]}>
            {summaryText}
          </AppText>
          {!!activity && (
            <AppText style={[styles.caption, { color: theme.accent }]}>
              {activity}
            </AppText>
          )}
        </View>
        <AppIcon
          name="chevron-back"
          type="Ionicons"
          size={22}
          color={theme.mutedText}
        />
      </View>
      {summary && (
        <ProgressBar
          value={summary.pages / PAGE_COUNT}
          color={theme.accent}
          track={theme.track}
          height={4}
          style={styles.navBar}
        />
      )}
    </Pressable>
  );
};

const Section = ({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children: ReactNode;
}) => (
  <>
    <SectionTitle icon={icon} title={title} />
    {children}
  </>
);

const SettingsScreen = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const theme = useAppTheme();

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScreenHeader title="الإعدادات" onBack={navigation.goBack} />
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Section icon="palette-outline" title="المظهر">
          <SurfaceCard style={styles.card}>
            <ThemeControl />
            <Divider />
            <KeepAwakeRow />
            <Divider />
            <WordSizeControl />
          </SurfaceCard>
        </Section>

        <Section icon="headphones" title="التلاوة">
          <SurfaceCard>
            <HighlightControl />
          </SurfaceCard>
        </Section>

        <Section icon="download-outline" title="التحميلات">
          <DownloadsRow onPress={() => navigation.navigate('Downloads')} />
        </Section>
      </ScrollView>
    </View>
  );
};

export default SettingsScreen;
