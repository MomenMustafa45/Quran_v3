import { getPageFileCount } from '../../audio/quranAudioIndex';
import {
  useDiskSelector,
  useDownloadSelector,
} from '../../services/downloads/hooks';
import { AppTheme } from '../../constants/theme';
import { formatNumber } from '../../utils/downloadFormat';

export type ItemStatusKind =
  | 'loading'
  | 'none'
  | 'partial'
  | 'queued'
  | 'downloading'
  | 'done'
  | 'failed';

export type StatusLook = {
  icon: string;
  /** Short text shown next to the icon: state is never color alone. */
  text: string;
  /** Spoken by screen readers. */
  a11y: string;
  color: (theme: AppTheme) => string;
  /** Soft background of a page cell or badge in this state. */
  soft: (theme: AppTheme) => string;
  /** Figure shown in a page cell next to the icon (percent), if any. */
  cellText?: string;
};

const muted = (t: AppTheme) => t.mutedText;
const accent = (t: AppTheme) => t.accent;
const danger = (t: AppTheme) => t.danger;
const ok = (t: AppTheme) => t.success;
const plain = (t: AppTheme) => t.surface;
const plainAlt = (t: AppTheme) => t.surfaceAlt;
const accentSoft = (t: AppTheme) => t.accentSoft;
const dangerSoft = (t: AppTheme) => t.dangerSoft;
const okSoft = (t: AppTheme) => t.successSoft;

// ---------------------------------------------------------------------------
// One page

export type PageStatus = { kind: ItemStatusKind; percent: number };

/**
 * Status of one page. Two narrow subscriptions that each yield a short
 * string, so a cell re-renders only when its own state changes.
 */
export function usePageStatus(page: number): PageStatus {
  const disk = useDiskSelector(index => {
    if (!index.isReady()) return 'loading';
    const present = index.pagePresentCount(page);
    if (present === 0) return 'none';
    if (index.isPageComplete(page)) return 'done';
    return `p${Math.floor((present / getPageFileCount(page)) * 100)}`;
  });
  const engine = useDownloadSelector(s => {
    const active = s.activePages.get(page);
    if (active !== undefined) return `d${active}`;
    if (s.queuedPages.has(page)) return 'q';
    if (s.failedPages.includes(page)) return 'f';
    return '';
  });

  if (engine.startsWith('d')) {
    return { kind: 'downloading', percent: Number(engine.slice(1)) };
  }
  if (engine === 'q') return { kind: 'queued', percent: 0 };
  if (disk === 'done') return { kind: 'done', percent: 100 };
  if (engine === 'f') return { kind: 'failed', percent: 0 };
  if (disk === 'loading') return { kind: 'loading', percent: 0 };
  if (disk.startsWith('p')) {
    return { kind: 'partial', percent: Number(disk.slice(1)) };
  }
  return { kind: 'none', percent: 0 };
}

export function pageStatusLook(status: PageStatus): StatusLook {
  switch (status.kind) {
    case 'loading':
      return {
        icon: 'dots-horizontal',
        text: '…',
        a11y: 'جارٍ الفحص',
        color: muted,
        soft: plain,
      };
    case 'none':
      return {
        icon: 'cloud-download-outline',
        text: 'غير محمّلة',
        a11y: 'غير محمّلة',
        color: muted,
        soft: plain,
      };
    case 'partial':
      return {
        icon: 'progress-download',
        text: `محمّلة جزئيًا ${status.percent}٪`,
        a11y: `محمّلة جزئيًا ${status.percent} بالمئة`,
        color: accent,
        soft: accentSoft,
        cellText: `${status.percent}٪`,
      };
    case 'queued':
      return {
        icon: 'clock-outline',
        text: 'في الانتظار',
        a11y: 'في الانتظار',
        color: accent,
        soft: plainAlt,
      };
    case 'downloading':
      return {
        icon: 'download',
        text: `جارٍ التحميل ${status.percent}٪`,
        a11y: `جارٍ التحميل ${status.percent} بالمئة`,
        color: accent,
        soft: accentSoft,
        cellText: `${status.percent}٪`,
      };
    case 'done':
      return {
        icon: 'check-circle',
        text: 'محمّلة',
        a11y: 'محمّلة',
        color: ok,
        soft: okSoft,
      };
    case 'failed':
      return {
        icon: 'alert-circle-outline',
        text: 'تعذّر التحميل',
        a11y: 'فشل التحميل، اضغط لإعادة المحاولة',
        color: danger,
        soft: dangerSoft,
      };
  }
}

// ---------------------------------------------------------------------------
// A range of pages (a sura or a juz)

export type RangeStatus = {
  kind: ItemStatusKind;
  total: number;
  /** Pages fully downloaded. */
  done: number;
  /** Pages with any audio (what a delete would remove). */
  withAudio: number;
  queued: number;
  active: number;
  failed: number;
};

export function useRangeStatus(from: number, to: number): RangeStatus {
  const disk = useDiskSelector(index => {
    if (!index.isReady()) return 'loading';
    let done = 0;
    let withAudio = 0;
    for (let p = from; p <= to; p++) {
      if (index.isPageComplete(p)) done++;
      if (index.pageHasAudio(p)) withAudio++;
    }
    return `${done}|${withAudio}`;
  });
  const engine = useDownloadSelector(s => {
    let queued = 0;
    let active = 0;
    let failed = 0;
    for (let p = from; p <= to; p++) {
      if (s.activePages.has(p)) active++;
      else if (s.queuedPages.has(p)) queued++;
    }
    for (const p of s.failedPages) if (p >= from && p <= to) failed++;
    return `${queued}|${active}|${failed}`;
  });

  const total = to - from + 1;
  const [queued, active, failed] = engine.split('|').map(Number);
  if (disk === 'loading') {
    return {
      kind: 'loading',
      total,
      done: 0,
      withAudio: 0,
      queued,
      active,
      failed,
    };
  }
  const [done, withAudio] = disk.split('|').map(Number);
  const base = { total, done, withAudio, queued, active, failed };
  if (active > 0) return { kind: 'downloading', ...base };
  if (queued > 0) return { kind: 'queued', ...base };
  if (failed > 0) return { kind: 'failed', ...base };
  if (done === total) return { kind: 'done', ...base };
  if (withAudio > 0) return { kind: 'partial', ...base };
  return { kind: 'none', ...base };
}

export function rangeStatusLook(status: RangeStatus): StatusLook {
  const progress = `${formatNumber(status.done)} من ${formatNumber(
    status.total,
  )} صفحة`;
  switch (status.kind) {
    case 'loading':
      return {
        icon: 'dots-horizontal',
        text: '…',
        a11y: 'جارٍ الفحص',
        color: muted,
        soft: plainAlt,
      };
    case 'none':
      return {
        icon: 'cloud-download-outline',
        text: 'غير محمّلة',
        a11y: 'غير محمّلة',
        color: muted,
        soft: plainAlt,
      };
    case 'partial':
      return {
        icon: 'progress-download',
        text: `محمّلة جزئيًا: ${progress}`,
        a11y: `محمّلة جزئيًا، ${progress}`,
        color: accent,
        soft: accentSoft,
      };
    case 'queued':
      return {
        icon: 'clock-outline',
        text: `في الانتظار · ${progress}`,
        a11y: `في الانتظار، ${progress}`,
        color: accent,
        soft: accentSoft,
      };
    case 'downloading':
      return {
        icon: 'download',
        text: `جارٍ التحميل · ${progress}`,
        a11y: `جارٍ التحميل، ${progress}`,
        color: accent,
        soft: accentSoft,
      };
    case 'done':
      return {
        icon: 'check-circle',
        text: 'محمّلة',
        a11y: 'محمّلة بالكامل',
        color: ok,
        soft: okSoft,
      };
    case 'failed':
      return {
        icon: 'alert-circle-outline',
        text: `فشل تحميل ${formatNumber(status.failed)} · ${progress}`,
        a11y: `فشل تحميل ${status.failed} صفحة، ${progress}`,
        color: danger,
        soft: dangerSoft,
      };
  }
}
