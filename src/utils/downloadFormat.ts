import {
  getPageJuzs,
  getPageSuras,
  getSuraName,
} from '../audio/quranAudioIndex';
import type { JobInfo } from '../services/downloads/DownloadEngine';
import type { DownloadSelection } from '../services/downloads/selection';

export type CountForms = {
  one: string;
  two: string;
  /** 3-10 */
  few: string;
  /** 11-99 */
  many: string;
  /** 100, 200... (last two digits 0-2); defaults to `many`. */
  hundreds?: string;
};

/** Arabic counted noun: صفحة واحدة، صفحتان، 3 صفحات، 11 صفحة. */
export function countLabel(n: number, forms: CountForms): string {
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  const lastTwo = n % 100;
  if (lastTwo >= 3 && lastTwo <= 10) return `${formatNumber(n)} ${forms.few}`;
  if (lastTwo >= 11) return `${formatNumber(n)} ${forms.many}`;
  return `${formatNumber(n)} ${
    n === 0 ? forms.many : forms.hundreds ?? forms.many
  }`;
}

export const PAGES: CountForms = {
  one: 'صفحة واحدة',
  two: 'صفحتان',
  few: 'صفحات',
  many: 'صفحة',
};

export const FILES: CountForms = {
  one: 'ملف واحد',
  two: 'ملفان',
  few: 'ملفات',
  many: 'ملفًا',
  hundreds: 'ملف',
};

export const SURAS: CountForms = {
  one: 'سورة واحدة',
  two: 'سورتان',
  few: 'سور',
  many: 'سورة',
};

export const JUZS: CountForms = {
  one: 'جزء واحد',
  two: 'جزءان',
  few: 'أجزاء',
  many: 'جزءًا',
};

const MINUTES: CountForms = {
  one: 'دقيقة واحدة',
  two: 'دقيقتان',
  few: 'دقائق',
  many: 'دقيقة',
};

const HOURS: CountForms = {
  one: 'ساعة واحدة',
  two: 'ساعتان',
  few: 'ساعات',
  many: 'ساعة',
};

/** 12345 -> "12,345" (no Intl dependency). */
export const formatNumber = (n: number) =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export const formatPercent = (fraction: number) =>
  `${Math.floor(Math.max(0, Math.min(1, fraction)) * 100)}٪`;

export function formatBytes(bytes: number): string {
  const kb = 1024;
  const mb = kb * 1024;
  const gb = mb * 1024;
  if (bytes >= gb) return `${(bytes / gb).toFixed(2)} GB`;
  if (bytes >= mb) return `${(bytes / mb).toFixed(1)} MB`;
  return `${Math.round(bytes / kb)} KB`;
}

export const formatSpeed = (bytesPerSecond: number) =>
  `${formatBytes(bytesPerSecond)}/ث`;

/** Approximate duration, e.g. "نحو 5 دقائق". */
export function formatEta(seconds: number): string {
  if (seconds < 60) return 'أقل من دقيقة';
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) return `نحو ${countLabel(totalMinutes, MINUTES)}`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hoursText = countLabel(hours, HOURS);
  return minutes === 0 || hours >= 10
    ? `نحو ${hoursText}`
    : `نحو ${hoursText} و${countLabel(minutes, MINUTES)}`;
}

export const suraLabel = (sura: number) => `سورة ${getSuraName(sura)}`;
export const juzLabel = (juz: number) => `الجزء ${juz}`;

/** "سورة آل عمران · الجزء 3" for the page being downloaded. */
export function pageContext(page: number): string {
  const suras = getPageSuras(page).map(getSuraName).join('، ');
  const juzs = getPageJuzs(page).join(' و');
  return `${getPageSuras(page).length > 1 ? 'سور' : 'سورة'} ${suras} · ${
    getPageJuzs(page).length > 1 ? 'الجزءان' : 'الجزء'
  } ${juzs}`;
}

export function selectionLabel(selection: DownloadSelection): string {
  switch (selection.kind) {
    case 'page':
      return `صفحة ${selection.id}`;
    case 'sura':
      return suraLabel(selection.id);
    case 'juz':
      return juzLabel(selection.id);
    case 'all':
      return 'المصحف كاملًا';
  }
}

export function jobLabel(job: JobInfo): string {
  switch (job.kind) {
    case 'page':
    case 'reader':
      return `صفحة ${job.id}`;
    case 'sura':
      return suraLabel(job.id ?? 1);
    case 'juz':
      return juzLabel(job.id ?? 1);
    case 'all':
      return 'المصحف كاملًا';
    case 'retry':
      return 'الصفحات المعاد تحميلها';
    case 'restored':
      return 'التحميلات السابقة';
  }
}

/** "صفحة 106" / "الصفحات 106، 107". */
export const pagesList = (pages: number[]) =>
  pages.length === 1 ? `صفحة ${pages[0]}` : `الصفحات ${pages.join('، ')}`;
