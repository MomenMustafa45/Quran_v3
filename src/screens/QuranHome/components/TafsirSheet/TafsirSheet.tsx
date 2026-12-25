import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, Text, View } from 'react-native';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import AppSheet from '../../../../components/AppSheet/AppSheet';
import AppText from '../../../../components/AppText/AppText';
import AppIcon from '../../../../components/AppIcon/AppIcon';
import PressableFeedback from '../../../../components/PressableFeedback/PressableFeedback';
import SegmentedControl from '../../../../components/SegmentedControl/SegmentedControl';
import { useAppTheme } from '../../../../constants/theme';
import { flexDirectionRow } from '../../../../constants/desingSystem';
import {
  HIT,
  RADIUS,
  SPACE,
  TYPE,
  uiStyles,
} from '../../../../constants/uiTokens';
import {
  AYAH_TOTAL,
  getAyahLocation,
  getSuraName,
} from '../../../../audio/quranAudioIndex';
import { getAyahById } from '../../../../database/getAyahById';
import {
  getTafsirSource,
  TAFSIR_SOURCES,
  TafsirParagraph,
  tafsirPlainText,
  usePreferredTafsir,
  useTafsir,
} from '../../../../services/tafsir';

const analytics = getAnalytics();

const SOURCE_SEGMENTS = TAFSIR_SOURCES.map(source => ({
  key: String(source.id),
  label: source.shortName,
}));

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toArabicDigits = (n: number) =>
  String(n).replace(/\d/g, d => ARABIC_DIGITS[Number(d)]);

type TafsirSheetProps = {
  /** The ayah to explain; null closes the sheet. */
  ayahId: number | null;
  onClose: () => void;
};

/**
 * The tafsir of one ayah, opened by a long press on any of its words: the
 * ayah itself, the explanation (the explained words marked), a choice of
 * tafsir, and the previous / next ayah.
 */
const TafsirSheet = ({ ayahId, onClose }: TafsirSheetProps) => {
  const open = ayahId !== null;
  // Stays mounted while the closing animation runs.
  const [mounted, setMounted] = useState(open);
  const [currentId, setCurrentId] = useState(ayahId ?? 1);

  useEffect(() => {
    if (ayahId !== null) {
      setCurrentId(ayahId);
      setMounted(true);
    }
  }, [ayahId]);

  const onClosed = useCallback(() => setMounted(false), []);

  if (!mounted && !open) return null;
  return (
    <TafsirSheetFrame
      open={open}
      ayahId={currentId}
      onChangeAyah={setCurrentId}
      onClose={onClose}
      onClosed={onClosed}
    />
  );
};

const TafsirSheetFrame = ({
  open,
  ayahId,
  onChangeAyah,
  onClose,
  onClosed,
}: {
  open: boolean;
  ayahId: number;
  onChangeAyah: (id: number) => void;
  onClose: () => void;
  onClosed: () => void;
}) => {
  const theme = useAppTheme();
  const location = getAyahLocation(ayahId) ?? { sura: 1, ayah: 1, page: 1 };
  const suraName = getSuraName(location.sura);
  const [sourceId, setSourceId] = usePreferredTafsir();
  const source = getTafsirSource(sourceId);
  const { state, retry } = useTafsir(sourceId, location.sura, location.ayah);
  const ayahText = useAyahText(ayahId);

  useEffect(() => {
    logEvent(analytics, 'tafsir_viewed', {
      ayah_id: ayahId,
      sura: location.sura,
      source: sourceId,
    });
  }, [ayahId, location.sura, sourceId]);

  const changeSource = (key: string) => {
    logEvent(analytics, 'tafsir_source_changed', { source: Number(key) });
    setSourceId(Number(key));
  };

  const share = () => {
    if (state.status !== 'ready') return;
    logEvent(analytics, 'tafsir_shared', { ayah_id: ayahId, source: sourceId });
    const title = `سورة ${suraName}، الآية ${location.ayah}`;
    const ayahLine = ayahText ? `﴿${ayahText}﴾ [${title}]` : `[${title}]`;
    Share.share({
      title,
      message: `${ayahLine}\n\n${source.title}:\n${tafsirPlainText(
        state.paragraphs,
      )}`,
    }).catch(() => {});
  };

  const hasPrev = ayahId > 1;
  const hasNext = ayahId < AYAH_TOTAL;

  return (
    <AppSheet
      visible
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
            {`سورة ${suraName}`}
          </AppText>
          <Text
            style={[
              uiStyles.numeric,
              styles.subtitle,
              uiStyles.textCenter,
              { color: theme.mutedText },
            ]}
          >
            {`الآية ${location.ayah} · صفحة ${location.page}`}
          </Text>
        </View>
      }
      footer={
        <View style={styles.footer}>
          <FooterButton
            icon="chevron-forward"
            label="الآية السابقة"
            disabled={!hasPrev}
            onPress={() => onChangeAyah(ayahId - 1)}
          />
          <FooterButton
            icon="share-outline"
            label="مشاركة"
            disabled={state.status !== 'ready'}
            onPress={share}
          />
          <FooterButton
            icon="chevron-back"
            label="الآية التالية"
            disabled={!hasNext}
            onPress={() => onChangeAyah(ayahId + 1)}
          />
        </View>
      }
    >
      <View style={[styles.ayahCard, { backgroundColor: theme.surfaceAlt }]}>
        {ayahText === null ? (
          <ActivityIndicator color={theme.accent} />
        ) : (
          <AppText
            selectable
            style={[
              styles.ayahText,
              uiStyles.textCenter,
              { color: theme.text },
            ]}
          >
            {ayahText}
            <AppText style={{ color: theme.accent }}>
              {` ﴿${toArabicDigits(location.ayah)}﴾`}
            </AppText>
          </AppText>
        )}
      </View>

      <SegmentedControl
        accessibilityLabel="اختيار التفسير"
        segments={SOURCE_SEGMENTS}
        value={String(sourceId)}
        onChange={changeSource}
        background={theme.surfaceAlt}
      />

      <View style={styles.body} accessibilityLiveRegion="polite">
        {state.status === 'loading' && (
          <View style={styles.centered}>
            <ActivityIndicator color={theme.accent} />
            <AppText style={[styles.caption, { color: theme.mutedText }]}>
              جارٍ تحميل التفسير…
            </AppText>
          </View>
        )}

        {state.status === 'error' && (
          <View style={styles.centered}>
            <AppIcon
              name={
                state.reason === 'network' ? 'wifi-off' : 'alert-circle-outline'
              }
              type="MaterialCommunityIcons"
              size={28}
              color={theme.mutedText}
            />
            <AppText
              style={[
                styles.caption,
                uiStyles.textCenter,
                { color: theme.mutedText },
              ]}
            >
              {state.reason === 'network'
                ? 'تعذّر تحميل التفسير. تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى. ما تقرؤه من التفسير يُحفظ للقراءة دون اتصال.'
                : 'تعذّر تحميل التفسير الآن. حاول مرة أخرى لاحقًا.'}
            </AppText>
            <PressableFeedback
              accessibilityRole="button"
              accessibilityLabel="إعادة المحاولة"
              onPress={retry}
              style={[styles.retry, { backgroundColor: theme.accentSoft }]}
            >
              <AppIcon
                name="refresh"
                type="MaterialCommunityIcons"
                size={18}
                color={theme.accent}
              />
              <AppText style={[styles.retryText, { color: theme.accent }]}>
                إعادة المحاولة
              </AppText>
            </PressableFeedback>
          </View>
        )}

        {state.status === 'ready' && (
          <>
            {state.paragraphs.length === 0 ? (
              <AppText
                style={[
                  styles.caption,
                  uiStyles.textCenter,
                  { color: theme.mutedText },
                ]}
              >
                لا يوجد في هذا التفسير شرح منفصل لهذه الآية، فقد يكون شرحها مع
                الآيات المجاورة.
              </AppText>
            ) : (
              <TafsirBody paragraphs={state.paragraphs} />
            )}
            <AppText
              style={[
                styles.source,
                uiStyles.textRight,
                { color: theme.mutedText },
              ]}
            >
              {`المصدر: ${source.title} (عبر Quran.com)`}
            </AppText>
          </>
        )}
      </View>
    </AppSheet>
  );
};

/** The explanation, with the explained Quranic words marked. */
const TafsirBody = React.memo(
  ({ paragraphs }: { paragraphs: TafsirParagraph[] }) => {
    const theme = useAppTheme();
    return (
      <View style={styles.paragraphs}>
        {paragraphs.map((paragraph, p) => (
          <AppText
            key={p}
            selectable
            style={[
              styles.paragraph,
              uiStyles.textRight,
              { color: theme.text },
            ]}
          >
            {paragraph.map((segment, s) =>
              segment.kind === 'plain' ? (
                segment.text
              ) : (
                <AppText
                  key={s}
                  style={
                    segment.kind === 'quran'
                      ? [styles.quran, { color: theme.accent }]
                      : styles.note
                  }
                >
                  {segment.text}
                </AppText>
              ),
            )}
          </AppText>
        ))}
      </View>
    );
  },
);

/** The ayah's Uthmani text from the database (null while loading). */
function useAyahText(ayahId: number) {
  const [text, setText] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    let active = true;
    getAyahById(ayahId).then(row => {
      if (active) setText({ id: ayahId, text: row?.text_uthmani ?? '' });
    });
    return () => {
      active = false;
    };
  }, [ayahId]);
  return text && text.id === ayahId ? text.text : null;
}

const FooterButton = ({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: string;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) => {
  const theme = useAppTheme();
  return (
    <PressableFeedback
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.footerButton,
        { backgroundColor: theme.surfaceAlt },
        disabled && uiStyles.disabled,
      ]}
    >
      <AppIcon name={icon} type="Ionicons" size={20} color={theme.text} />
      <AppText
        numberOfLines={1}
        style={[styles.footerLabel, { color: theme.text }]}
      >
        {label}
      </AppText>
    </PressableFeedback>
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
  ayahCard: {
    borderRadius: RADIUS.md,
    paddingVertical: SPACE.lg,
    paddingHorizontal: SPACE.md,
    minHeight: 72,
    justifyContent: 'center',
  },
  ayahText: { fontSize: 24, lineHeight: 46 },
  body: { minHeight: 120, rowGap: SPACE.md },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    rowGap: SPACE.sm,
    paddingVertical: SPACE.xl,
    paddingHorizontal: SPACE.md,
  },
  caption: { fontSize: TYPE.body, lineHeight: 24 },
  retry: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    columnGap: SPACE.xs + 2,
    minHeight: HIT,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.lg,
    marginTop: SPACE.xs,
  },
  retryText: { fontSize: TYPE.body },
  paragraphs: { rowGap: SPACE.md },
  paragraph: { fontSize: 19, lineHeight: 34 },
  quran: { fontWeight: 'bold' },
  note: { fontWeight: 'bold' },
  source: { fontSize: TYPE.caption },
  footer: {
    flexDirection: flexDirectionRow,
    columnGap: SPACE.sm,
  },
  footerButton: {
    flex: 1,
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: SPACE.xs,
    minHeight: HIT + 4,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.sm,
  },
  footerLabel: { fontSize: TYPE.body },
});

export default TafsirSheet;
