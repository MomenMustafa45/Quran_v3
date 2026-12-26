import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import ScreenHeader from '../../components/ScreenHeader/ScreenHeader';
import AppText from '../../components/AppText/AppText';
import AppIcon from '../../components/AppIcon/AppIcon';
import SurfaceCard from '../../components/SurfaceCard/SurfaceCard';
import ProgressBar from '../../components/ProgressBar/ProgressBar';
import PressableFeedback from '../../components/PressableFeedback/PressableFeedback';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl';
import AppSheetHost from '../../components/AppSheet/AppSheetHost';
import { showSheet } from '../../components/AppSheet/sheetController';
import { useAppTheme } from '../../constants/theme';
import { uiStyles } from '../../constants/uiTokens';
import { useAppSelector } from '../../store/hooks/storeHooks';
import { PAGE_COUNT } from '../../audio/quranAudioIndex';
import {
  addDays,
  daysBetween,
  khatma,
  KhatmaProgress,
  pagesPerDay,
  useKhatmaProgress,
  useKhatmaState,
  useToday,
} from '../../services/khatma';
import { announceKhatmaEvent } from './announceKhatmaEvent';
import type { AppStackParamList } from '../../navigation';
import {
  daysLabel,
  formatDay,
  pagesLabel,
  statusLine,
  surasOfRange,
} from './khatmaText';
import { styles } from './styles';

const analytics = getAnalytics();

type Navigation = NativeStackNavigationProp<AppStackParamList>;

/** Plan lengths offered, with a friendly name. */
const DURATIONS: ReadonlyArray<{ days: number; label: string }> = [
  { days: 7, label: 'أسبوع' },
  { days: 10, label: '10 أيام' },
  { days: 15, label: 'نصف شهر' },
  { days: 30, label: 'شهر' },
  { days: 60, label: 'شهران' },
  { days: 120, label: '4 أشهر' },
];
const DEFAULT_DAYS = 30;

type StartFrom = 'beginning' | 'current';

const KhatmaScreen = () => {
  const navigation = useNavigation<Navigation>();
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { plan, progress, today } = useKhatmaProgress();

  useEffect(() => {
    logEvent(analytics, 'screen_view', {
      screen_name: 'KhatmaScreen',
      screen_class: 'Khatma',
    });
  }, []);

  const openPage = useCallback(
    (page: number) => {
      navigation.popTo('QuranHome', { jumpTo: page, jumpId: Date.now() });
    },
    [navigation],
  );

  let body: React.ReactNode;
  if (!plan || !progress) body = <SetupView />;
  else if (progress.status === 'completed') {
    body = <CompletedView progress={progress} startedOn={plan.startedOn} />;
  } else {
    body = (
      <ActiveView progress={progress} today={today} onOpenPage={openPage} />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScreenHeader title="خطة الختمة" onBack={navigation.goBack} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {body}
      </ScrollView>
      <AppSheetHost />
    </View>
  );
};

// ---- No plan yet ----

const SetupView = () => {
  const theme = useAppTheme();
  const currentPage = useAppSelector(state => state.page.currentPage);
  const { history } = useKhatmaState();
  const [days, setDays] = useState(DEFAULT_DAYS);
  const [from, setFrom] = useState<StartFrom>('beginning');
  const today = useToday();

  const canStartHere = currentPage > 1;
  const firstPage = from === 'current' && canStartHere ? currentPage : 1;
  const pages = PAGE_COUNT - firstPage + 1;
  const perDay = pagesPerDay(days, pages);

  const start = () => {
    khatma.start(days, firstPage);
    logEvent(analytics, 'khatma_started', {
      days,
      first_page: firstPage,
    });
  };

  return (
    <>
      <SurfaceCard style={styles.hero}>
        <View style={[styles.heroIcon, { backgroundColor: theme.accentSoft }]}>
          <AppIcon
            name="book-open-page-variant-outline"
            type="MaterialCommunityIcons"
            size={34}
            color={theme.accent}
          />
        </View>
        <AppText
          style={[styles.heroTitle, uiStyles.textCenter, { color: theme.text }]}
        >
          ختمة جديدة
        </AppText>
        <AppText
          style={[styles.body, uiStyles.textCenter, { color: theme.mutedText }]}
        >
          اختر المدة التي تريد أن تختم فيها، ونقسّم لك المصحف وردًا يوميًا،
          ونتابع معك تقدّمك وأنت تقرأ.
        </AppText>
        {history.length > 0 && (
          <View style={[styles.pill, { backgroundColor: theme.successSoft }]}>
            <AppIcon
              name="check-decagram"
              type="MaterialCommunityIcons"
              size={16}
              color={theme.success}
            />
            <AppText style={[styles.caption, { color: theme.success }]}>
              {`ختماتك المكتملة: ${history.length}`}
            </AppText>
          </View>
        )}
      </SurfaceCard>

      <SectionTitle icon="calendar-range" title="في كم يومًا تريد أن تختم؟" />
      <View style={styles.durations}>
        {DURATIONS.map(option => {
          const selected = option.days === days;
          return (
            <PressableFeedback
              key={option.days}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${option.label}، ${pagesLabel(
                pagesPerDay(option.days, pages),
              )} يوميًا`}
              onPress={() => setDays(option.days)}
              style={[
                styles.duration,
                {
                  backgroundColor: selected ? theme.accent : theme.surface,
                  borderColor: selected ? theme.accent : theme.border,
                },
              ]}
            >
              <AppText
                style={[
                  styles.durationLabel,
                  { color: selected ? theme.onAccent : theme.text },
                ]}
              >
                {option.label}
              </AppText>
              <AppText
                style={[
                  styles.durationHint,
                  { color: selected ? theme.onAccent : theme.mutedText },
                ]}
              >
                {`${pagesLabel(pagesPerDay(option.days, pages))} يوميًا`}
              </AppText>
            </PressableFeedback>
          );
        })}
      </View>

      {canStartHere && (
        <>
          <SectionTitle icon="map-marker-outline" title="من أين تبدأ؟" />
          <SegmentedControl
            accessibilityLabel="بداية الختمة"
            segments={[
              { key: 'beginning', label: 'من سورة الفاتحة' },
              { key: 'current', label: `من صفحة ${currentPage}` },
            ]}
            value={from}
            onChange={setFrom}
          />
        </>
      )}

      <SurfaceCard style={styles.summary}>
        <SummaryRow
          icon="book-open-variant"
          label="وردك اليومي"
          value={`نحو ${pagesLabel(perDay)}`}
        />
        <SummaryRow
          icon="flag-checkered"
          label="تختم بإذن الله"
          value={formatDay(addDays(today, days - 1), today)}
        />
        <SummaryRow icon="timer-sand" label="المدة" value={daysLabel(days)} />
      </SurfaceCard>

      <PrimaryButton
        icon="play"
        label="ابدأ الختمة"
        onPress={start}
        accessibilityHint="يبدأ خطة الختمة ويحسب ورد اليوم"
      />
    </>
  );
};

// ---- Plan in progress ----

const ActiveView = ({
  progress: p,
  today,
  onOpenPage,
}: {
  progress: KhatmaProgress;
  today: string;
  onOpenPage: (page: number) => void;
}) => {
  const theme = useAppTheme();
  const currentPage = useAppSelector(state => state.page.currentPage);
  const nextPage = Math.min(PAGE_COUNT, p.readThrough + 1);
  const percent = Math.round(p.fraction * 100);

  const completeWird = () => {
    announceKhatmaEvent(khatma.completeWird());
  };

  const setPositionHere = () => {
    showSheet({
      icon: 'map-marker-check-outline',
      tone: 'accent',
      title: `هل وصلت إلى صفحة ${currentPage}؟`,
      message: `نعدّ ما قبلها مقروءًا، وتكمل الختمة من صفحة ${currentPage}.`,
      actions: [
        {
          label: 'نعم، أكمل من هنا',
          icon: 'check',
          style: 'primary',
          onPress: () => {
            logEvent(analytics, 'khatma_position_set', {
              page_number: currentPage,
            });
            announceKhatmaEvent(khatma.moveTo(currentPage - 1));
          },
        },
      ],
      cancelLabel: 'إلغاء',
    });
  };

  const endPlan = () => {
    showSheet({
      icon: 'close-circle-outline',
      tone: 'danger',
      title: 'إنهاء خطة الختمة؟',
      message: 'سيُحذف تقدّمك في هذه الختمة، ويمكنك بدء خطة جديدة متى شئت.',
      actions: [
        {
          label: 'إنهاء الخطة',
          icon: 'delete-outline',
          style: 'destructive',
          onPress: () => {
            logEvent(analytics, 'khatma_ended', { day_number: p.dayNumber });
            khatma.clear();
          },
        },
      ],
      cancelLabel: 'متابعة الخطة',
    });
  };

  return (
    <>
      {/* Today's wird */}
      <SurfaceCard style={styles.card}>
        <View style={styles.cardHead}>
          <AppText style={[styles.cardTitle, { color: theme.text }]}>
            ورد اليوم
          </AppText>
          <Text
            style={[
              uiStyles.numeric,
              styles.caption,
              { color: theme.mutedText },
            ]}
          >
            {`اليوم ${p.dayNumber} من ${p.days}`}
          </Text>
        </View>

        {p.wird && (
          <>
            <AppText
              style={[
                styles.wirdRange,
                uiStyles.textRight,
                { color: theme.text },
              ]}
            >
              {p.wird.from === p.wird.to
                ? `صفحة ${p.wird.from}`
                : `من صفحة ${p.wird.from} إلى صفحة ${p.wird.to}`}
            </AppText>
            <AppText
              style={[
                styles.caption,
                uiStyles.textRight,
                { color: theme.mutedText },
              ]}
            >
              {surasOfRange(p.wird.from, p.wird.to)}
            </AppText>
            <ProgressBar
              value={p.wirdPages ? p.wirdRead / p.wirdPages : 0}
              color={p.wirdDone ? theme.success : theme.accent}
              track={theme.track}
              height={8}
            />
            {p.wirdDone ? (
              <View style={styles.doneRow}>
                <AppIcon
                  name="check-circle"
                  type="MaterialCommunityIcons"
                  size={20}
                  color={theme.success}
                />
                <AppText style={[styles.body, { color: theme.success }]}>
                  أتممت ورد اليوم، بارك الله فيك
                </AppText>
              </View>
            ) : (
              <Text
                style={[
                  uiStyles.numeric,
                  styles.caption,
                  uiStyles.textRight,
                  { color: theme.mutedText },
                ]}
              >
                {`قرأت ${p.wirdRead} من ${p.wirdPages}`}
              </Text>
            )}
          </>
        )}

        <PrimaryButton
          icon="book-open-variant"
          label={
            p.wirdDone
              ? `واصل القراءة من صفحة ${nextPage}`
              : `اقرأ الآن من صفحة ${nextPage}`
          }
          onPress={() => {
            logEvent(analytics, 'khatma_continue', { page_number: nextPage });
            onOpenPage(nextPage);
          }}
        />
        {!p.wirdDone && (
          <SecondaryButton
            icon="check"
            label="قرأتُ ورد اليوم"
            onPress={completeWird}
          />
        )}
      </SurfaceCard>

      {/* The whole khatma */}
      <SurfaceCard style={styles.card}>
        <View style={styles.cardHead}>
          <AppText style={[styles.cardTitle, { color: theme.text }]}>
            تقدّم الختمة
          </AppText>
          <Text
            style={[uiStyles.numeric, styles.percent, { color: theme.accent }]}
          >
            {`${percent}%`}
          </Text>
        </View>
        <ProgressBar
          value={p.fraction}
          color={theme.accent}
          track={theme.track}
          height={8}
        />
        <AppText
          style={[styles.body, uiStyles.textRight, { color: theme.mutedText }]}
        >
          {statusLine(p)}
        </AppText>
        <View style={styles.stats}>
          <Stat
            icon="book-check-outline"
            value={String(p.readThrough)}
            label="صفحة مقروءة"
          />
          <Stat
            icon="fire"
            value={String(p.streak)}
            label={p.streak === 1 ? 'يوم متتالٍ' : 'أيام متتالية'}
          />
          <Stat
            icon="flag-checkered"
            value={formatDay(p.finishOn, today)}
            label="موعد الختم"
          />
        </View>
      </SurfaceCard>

      <View style={[styles.tip, { backgroundColor: theme.accentSoft }]}>
        <AppIcon
          name="information-outline"
          type="MaterialCommunityIcons"
          size={18}
          color={theme.accent}
        />
        <AppText
          style={[styles.tipText, uiStyles.textRight, { color: theme.text }]}
        >
          يُحسب تقدّمك تلقائيًا كلما قلّبت الصفحات بالترتيب من موضعك في الختمة.
        </AppText>
      </View>

      <View style={[styles.menu, { backgroundColor: theme.surface }]}>
        {currentPage !== nextPage && currentPage > 1 && (
          <MenuRow
            icon="map-marker-check-outline"
            label={`وصلت إلى صفحة ${currentPage}`}
            onPress={setPositionHere}
          />
        )}
        <MenuRow
          icon="close-circle-outline"
          label="إنهاء الخطة"
          danger
          onPress={endPlan}
        />
      </View>
    </>
  );
};

// ---- Finished ----

const CompletedView = ({
  progress,
  startedOn,
}: {
  progress: KhatmaProgress;
  startedOn: string;
}) => {
  const theme = useAppTheme();
  const { history } = useKhatmaState();
  const last = history[history.length - 1];
  const tookDays = daysLabel(
    last && last.startedOn === startedOn
      ? daysBetween(last.startedOn, last.completedOn) + 1
      : progress.dayNumber,
  );

  return (
    <>
      <SurfaceCard style={styles.hero}>
        <View style={[styles.heroIcon, { backgroundColor: theme.successSoft }]}>
          <AppIcon
            name="star-crescent"
            type="MaterialCommunityIcons"
            size={36}
            color={theme.success}
          />
        </View>
        <AppText
          style={[styles.heroTitle, uiStyles.textCenter, { color: theme.text }]}
        >
          أتممت ختم القرآن الكريم
        </AppText>
        <AppText
          style={[styles.body, uiStyles.textCenter, { color: theme.mutedText }]}
        >
          {`تقبّل الله منك. أتممتها في ${tookDays}، وهذه ختمتك رقم ${history.length}.`}
        </AppText>
      </SurfaceCard>
      <PrimaryButton
        icon="restart"
        label="ابدأ ختمة جديدة"
        onPress={() => {
          logEvent(analytics, 'khatma_new_after_complete');
          khatma.clear();
        }}
      />
    </>
  );
};

// ---- Pieces ----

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
      <AppText style={[styles.sectionTitleText, { color: theme.mutedText }]}>
        {title}
      </AppText>
    </View>
  );
};

const SummaryRow = ({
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
    <View style={styles.summaryRow}>
      <AppIcon
        name={icon}
        type="MaterialCommunityIcons"
        size={20}
        color={theme.accent}
      />
      <AppText style={[styles.summaryLabel, { color: theme.mutedText }]}>
        {label}
      </AppText>
      <AppText style={[styles.summaryValue, { color: theme.text }]}>
        {value}
      </AppText>
    </View>
  );
};

const Stat = ({
  icon,
  value,
  label,
}: {
  icon: string;
  value: string;
  label: string;
}) => {
  const theme = useAppTheme();
  return (
    <View
      style={[styles.stat, { backgroundColor: theme.surfaceAlt }]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <AppIcon
        name={icon}
        type="MaterialCommunityIcons"
        size={18}
        color={theme.accent}
      />
      <AppText
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.statValue, { color: theme.text }]}
      >
        {value}
      </AppText>
      <AppText
        numberOfLines={1}
        style={[styles.statLabel, { color: theme.mutedText }]}
      >
        {label}
      </AppText>
    </View>
  );
};

const PrimaryButton = ({
  icon,
  label,
  onPress,
  accessibilityHint,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  accessibilityHint?: string;
}) => {
  const theme = useAppTheme();
  return (
    <PressableFeedback
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={[styles.button, { backgroundColor: theme.accent }]}
    >
      <AppIcon
        name={icon}
        type="MaterialCommunityIcons"
        size={20}
        color={theme.onAccent}
      />
      <AppText style={[styles.buttonText, { color: theme.onAccent }]}>
        {label}
      </AppText>
    </PressableFeedback>
  );
};

const SecondaryButton = ({
  icon,
  label,
  onPress,
}: {
  icon: string;
  label: string;
  onPress: () => void;
}) => {
  const theme = useAppTheme();
  return (
    <PressableFeedback
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.button, { backgroundColor: theme.accentSoft }]}
    >
      <AppIcon
        name={icon}
        type="MaterialCommunityIcons"
        size={20}
        color={theme.accent}
      />
      <AppText style={[styles.buttonText, { color: theme.accent }]}>
        {label}
      </AppText>
    </PressableFeedback>
  );
};

const MenuRow = ({
  icon,
  label,
  danger,
  onPress,
}: {
  icon: string;
  label: string;
  danger?: boolean;
  onPress: () => void;
}) => {
  const theme = useAppTheme();
  const color = danger ? theme.danger : theme.text;
  return (
    <PressableFeedback
      scale={false}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.menuRow}
    >
      <AppIcon
        name={icon}
        type="MaterialCommunityIcons"
        size={22}
        color={danger ? theme.danger : theme.accent}
      />
      <AppText style={[styles.menuLabel, uiStyles.textRight, { color }]}>
        {label}
      </AppText>
    </PressableFeedback>
  );
};

export default KhatmaScreen;
