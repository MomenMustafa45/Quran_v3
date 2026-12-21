import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import AppText from '../../../components/AppText/AppText';
import AppIcon from '../../../components/AppIcon/AppIcon';
import SurfaceCard from '../../../components/SurfaceCard/SurfaceCard';
import ProgressBar from '../../../components/ProgressBar/ProgressBar';
import PressableFeedback from '../../../components/PressableFeedback/PressableFeedback';
import { AppTheme, useAppTheme } from '../../../constants/theme';
import { uiStyles } from '../../../constants/uiTokens';
import { downloadEngine } from '../../../services/downloads';
import { DownloadSnapshot } from '../../../services/downloads/DownloadEngine';
import { useDownloadSelector } from '../../../services/downloads/hooks';
import {
  PAGES,
  countLabel,
  formatBytes,
  formatEta,
  formatNumber,
  formatPercent,
  formatSpeed,
  jobLabel,
  pageContext,
} from '../../../utils/downloadFormat';
import { confirmCancelAll } from '../downloadActions';
import { styles } from '../styles';

const MAX_FAILED_CHIPS = 12;

type Look = {
  icon: string;
  title: string;
  detail?: string;
  color: string;
  tint: string;
};

function headerLook(s: DownloadSnapshot, theme: AppTheme): Look {
  if (s.deleting) {
    return {
      icon: 'trash-can-outline',
      title: 'جارٍ حذف الملفات…',
      color: theme.text,
      tint: theme.surfaceAlt,
    };
  }
  switch (s.status) {
    case 'running':
      return {
        icon: 'download',
        title: 'جارٍ التحميل',
        color: theme.accent,
        tint: theme.accentSoft,
      };
    case 'paused':
      return {
        icon: 'pause',
        title: 'التحميل متوقف مؤقتًا',
        color: theme.text,
        tint: theme.surfaceAlt,
      };
    case 'offline':
      return {
        icon: 'wifi-off',
        title: 'لا يوجد اتصال بالإنترنت',
        detail: 'سيُستأنف التحميل تلقائيًا عند عودة الاتصال.',
        color: theme.danger,
        tint: theme.dangerSoft,
      };
    case 'diskFull':
      return {
        icon: 'harddisk',
        title: 'لا توجد مساحة تخزين كافية',
        detail: 'أفرغ بعض المساحة ثم اضغط «استئناف».',
        color: theme.danger,
        tint: theme.dangerSoft,
      };
    case 'idle':
      return s.failedPages.length > 0
        ? {
            icon: 'alert-circle-outline',
            title: `تعذّر تحميل ${countLabel(s.failedPages.length, PAGES)}`,
            detail: 'اضغط إعادة المحاولة، أو افتح التفاصيل لاختيار صفحة.',
            color: theme.danger,
            tint: theme.dangerSoft,
          }
        : {
            icon: 'check',
            title: 'اكتمل التحميل',
            color: theme.success,
            tint: theme.successSoft,
          };
  }
}

function noticeText(s: DownloadSnapshot): string | null {
  const notice = s.notice;
  if (!notice || notice.kind !== 'completed') return null;
  const label = jobLabel(notice.job);
  if (notice.pagesFailed === 0) {
    return `اكتمل تحميل ${label}: ${countLabel(notice.pagesDone, PAGES)}.`;
  }
  return `انتهى تحميل ${label}: نجح ${countLabel(
    notice.pagesDone,
    PAGES,
  )}، وتعذّر ${countLabel(notice.pagesFailed, PAGES)}.`;
}

/** The one primary control of the compact row, by state. */
function primaryControl(
  s: DownloadSnapshot,
): { icon: string; label: string; onPress: () => void } | null {
  if (s.deleting) return null;
  switch (s.status) {
    case 'running':
      return {
        icon: 'pause',
        label: 'إيقاف مؤقت',
        onPress: () => downloadEngine.pause(),
      };
    case 'paused':
    case 'diskFull':
      return {
        icon: 'play',
        label: 'استئناف',
        onPress: () => downloadEngine.resume(),
      };
    case 'offline':
      return {
        icon: 'refresh',
        label: 'أعد المحاولة الآن',
        onPress: () => downloadEngine.retryNow(),
      };
    case 'idle':
      if (s.failedPages.length > 0) {
        return {
          icon: 'refresh',
          label: 'إعادة محاولة الكل',
          onPress: () => downloadEngine.retryFailed(),
        };
      }
      return null;
  }
}

const Detail = ({ label, value }: { label: string; value: string }) => {
  const theme = useAppTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.detailCell, { backgroundColor: theme.surfaceAlt }]}
    >
      <AppText
        style={[styles.caption, uiStyles.textRight, { color: theme.mutedText }]}
      >
        {label}
      </AppText>
      <Text
        numberOfLines={1}
        style={[
          uiStyles.numeric,
          styles.detailValue,
          uiStyles.textRight,
          { color: theme.text },
        ]}
      >
        {value}
      </Text>
    </View>
  );
};

/**
 * Pinned while anything is active, failed or just finished. Compact by
 * default: state, percent, speed, time left and one control. Figures sit in
 * fixed-width slots with tabular digits, so nothing moves as they change.
 * Total size is unknown, so time left is an estimate (files left x average
 * file so far).
 */
const ProgressPanel = () => {
  const theme = useAppTheme();
  const s = useDownloadSelector(snapshot => snapshot);
  const [expanded, setExpanded] = useState(false);

  const visible =
    s.hasWork || s.failedPages.length > 0 || !!s.notice || !!s.deleting;
  if (!visible) return null;

  const deleting = s.deleting;
  const finished = s.status === 'idle' && s.session.pagesTotal > 0;
  const showStats =
    !deleting && (s.hasWork || finished) && s.session.filesTotal > 0;
  const running = s.status === 'running' && !deleting;
  const notice = noticeText(s);
  const look = headerLook(s, theme);
  // A finished job with only its summary left: the summary is the title.
  const noticeOnly =
    !!notice && !s.hasWork && s.failedPages.length === 0 && !deleting;
  const control = primaryControl(s);
  const progress = deleting
    ? deleting.total
      ? deleting.done / deleting.total
      : 0
    : s.progress;

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(150)}
    >
      <SurfaceCard flush style={styles.panel} accessibilityLiveRegion="polite">
        <View style={styles.panelHeader}>
          <View style={[styles.panelIcon, { backgroundColor: look.tint }]}>
            <AppIcon
              name={look.icon}
              type="MaterialCommunityIcons"
              size={22}
              color={look.color}
            />
          </View>

          <View style={styles.panelTitleBlock}>
            <AppText
              numberOfLines={noticeOnly ? 2 : 1}
              style={[
                styles.panelTitle,
                uiStyles.textRight,
                { color: theme.text },
              ]}
            >
              {noticeOnly ? notice : look.title}
            </AppText>
            {(showStats || deleting) && !look.detail && !noticeOnly ? (
              <View style={styles.metrics}>
                <Text
                  numberOfLines={1}
                  style={[
                    uiStyles.numeric,
                    styles.metricPercent,
                    uiStyles.textRight,
                    { color: look.color },
                  ]}
                >
                  {formatPercent(progress)}
                </Text>
                {running && (
                  <>
                    <Text
                      numberOfLines={1}
                      style={[
                        uiStyles.numeric,
                        styles.metricSpeed,
                        uiStyles.textRight,
                        { color: theme.mutedText },
                      ]}
                    >
                      {s.speedBps > 0 ? formatSpeed(s.speedBps) : '—'}
                    </Text>
                    <AppText
                      numberOfLines={1}
                      style={[
                        styles.metricEta,
                        uiStyles.textRight,
                        { color: theme.mutedText },
                      ]}
                    >
                      {s.etaSeconds === null
                        ? 'جارٍ الحساب…'
                        : formatEta(s.etaSeconds)}
                    </AppText>
                  </>
                )}
                {deleting && (
                  <Text
                    numberOfLines={1}
                    style={[
                      uiStyles.numeric,
                      styles.metricEta,
                      uiStyles.textRight,
                      { color: theme.mutedText },
                    ]}
                  >
                    {formatNumber(deleting.done)} /{' '}
                    {formatNumber(deleting.total)}
                  </Text>
                )}
              </View>
            ) : (
              !!look.detail &&
              !noticeOnly && (
                <AppText
                  numberOfLines={2}
                  style={[
                    styles.caption,
                    uiStyles.textRight,
                    { color: theme.mutedText },
                  ]}
                >
                  {look.detail}
                </AppText>
              )
            )}
          </View>

          {control && (
            <PressableFeedback
              accessibilityRole="button"
              accessibilityLabel={control.label}
              onPress={control.onPress}
              style={[
                styles.panelIconButton,
                { backgroundColor: theme.accent },
              ]}
            >
              <AppIcon
                name={control.icon}
                type="MaterialCommunityIcons"
                size={22}
                color={theme.onAccent}
              />
            </PressableFeedback>
          )}
          {noticeOnly ? (
            <PressableFeedback
              accessibilityRole="button"
              accessibilityLabel="إخفاء الرسالة"
              onPress={() =>
                s.notice && downloadEngine.dismissNotice(s.notice.id)
              }
              style={styles.panelIconButton}
            >
              <AppIcon
                name="close"
                type="MaterialCommunityIcons"
                size={22}
                color={theme.mutedText}
              />
            </PressableFeedback>
          ) : (
            !deleting && (
              <PressableFeedback
                accessibilityRole="button"
                accessibilityLabel={
                  expanded ? 'إخفاء التفاصيل' : 'إظهار التفاصيل'
                }
                accessibilityState={{ expanded }}
                onPress={() => setExpanded(e => !e)}
                style={styles.panelIconButton}
              >
                <AppIcon
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  type="MaterialCommunityIcons"
                  size={24}
                  color={theme.mutedText}
                />
              </PressableFeedback>
            )
          )}
        </View>

        {(showStats || deleting) && (
          <ProgressBar
            value={progress}
            color={deleting ? theme.mutedText : theme.accent}
            track={theme.track}
            style={styles.panelBar}
          />
        )}

        {expanded && !noticeOnly && !deleting && (
          <Animated.View entering={FadeIn.duration(160)} style={styles.details}>
            {s.currentPage !== null && running && (
              <AppText
                numberOfLines={2}
                style={[
                  styles.caption,
                  uiStyles.textRight,
                  { color: theme.text },
                ]}
              >
                الآن: صفحة {s.currentPage} · {pageContext(s.currentPage)}
              </AppText>
            )}

            {showStats && (
              <View style={styles.detailGrid}>
                <Detail
                  label="الملفات"
                  value={`${formatNumber(s.session.filesDone)} / ${formatNumber(
                    s.session.filesTotal,
                  )}`}
                />
                <Detail
                  label="الصفحات"
                  value={`${formatNumber(s.session.pagesDone)} / ${formatNumber(
                    s.session.pagesTotal,
                  )}`}
                />
                <Detail label="تم تنزيل" value={formatBytes(s.sessionBytes)} />
              </View>
            )}

            {notice && (
              <View style={styles.noticeRow}>
                <AppText
                  style={[
                    styles.caption,
                    uiStyles.textRight,
                    styles.flex1,
                    { color: theme.text },
                  ]}
                >
                  {notice}
                </AppText>
                <PressableFeedback
                  accessibilityRole="button"
                  accessibilityLabel="إخفاء الرسالة"
                  onPress={() =>
                    s.notice && downloadEngine.dismissNotice(s.notice.id)
                  }
                  style={styles.panelIconButton}
                >
                  <AppIcon
                    name="close"
                    type="MaterialCommunityIcons"
                    size={18}
                    color={theme.mutedText}
                  />
                </PressableFeedback>
              </View>
            )}

            {s.failedPages.length > 0 && (
              <>
                <AppText
                  style={[
                    styles.caption,
                    uiStyles.textRight,
                    { color: theme.danger },
                  ]}
                >
                  تعذّر تحميل {countLabel(s.failedPages.length, PAGES)}. اضغط
                  رقم الصفحة لإعادة محاولتها:
                </AppText>
                <View style={styles.chips}>
                  {s.failedPages.slice(0, MAX_FAILED_CHIPS).map(page => (
                    <PressableFeedback
                      key={page}
                      accessibilityRole="button"
                      accessibilityLabel={`إعادة محاولة صفحة ${page}`}
                      onPress={() => downloadEngine.retryFailed([page])}
                      style={[
                        styles.chip,
                        { backgroundColor: theme.dangerSoft },
                      ]}
                    >
                      <AppIcon
                        name="refresh"
                        type="MaterialCommunityIcons"
                        size={14}
                        color={theme.danger}
                      />
                      <Text
                        style={[
                          uiStyles.numeric,
                          styles.caption,
                          { color: theme.text },
                        ]}
                      >
                        {page}
                      </Text>
                    </PressableFeedback>
                  ))}
                  {s.failedPages.length > MAX_FAILED_CHIPS && (
                    <Text
                      style={[
                        uiStyles.numeric,
                        styles.caption,
                        { color: theme.mutedText },
                      ]}
                    >
                      +{formatNumber(s.failedPages.length - MAX_FAILED_CHIPS)}
                    </Text>
                  )}
                </View>
              </>
            )}

            {s.hasWork && (
              <View style={styles.panelButtons}>
                <PressableFeedback
                  accessibilityRole="button"
                  onPress={confirmCancelAll}
                  style={[
                    styles.panelButton,
                    { backgroundColor: theme.dangerSoft },
                  ]}
                >
                  <AppIcon
                    name="close-circle-outline"
                    type="MaterialCommunityIcons"
                    size={18}
                    color={theme.danger}
                  />
                  <AppText style={[styles.body, { color: theme.danger }]}>
                    إلغاء الكل
                  </AppText>
                </PressableFeedback>
              </View>
            )}
          </Animated.View>
        )}
      </SurfaceCard>
    </Animated.View>
  );
};

export default ProgressPanel;
