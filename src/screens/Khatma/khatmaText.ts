import { getPageSuras, getSuraName } from '../../audio/quranAudioIndex';
import { countLabel, CountForms, PAGES } from '../../utils/downloadFormat';
import {
  dayKeyToDate,
  DayKey,
  daysBetween,
  KhatmaProgress,
} from '../../services/khatma';

export const DAYS: CountForms = {
  one: 'يوم واحد',
  two: 'يومان',
  few: 'أيام',
  many: 'يومًا',
};

const MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

/** "الخميس 24 يناير", or "اليوم" / "غدًا" when close. */
export function formatDay(day: DayKey, today: DayKey): string {
  const diff = daysBetween(today, day);
  if (diff === 0) return 'اليوم';
  if (diff === 1) return 'غدًا';
  if (diff === -1) return 'أمس';
  const date = dayKeyToDate(day);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${
    MONTHS[date.getMonth()]
  }`;
}

export const pagesLabel = (n: number) => countLabel(n, PAGES);
export const daysLabel = (n: number) => countLabel(n, DAYS);

/** "البقرة" or "من البقرة إلى آل عمران" for the pages [from, to]. */
export function surasOfRange(from: number, to: number): string {
  const first = getPageSuras(from)[0];
  const lastSuras = getPageSuras(to);
  const last = lastSuras[lastSuras.length - 1];
  if (!first || !last) return '';
  if (first === last) return `سورة ${getSuraName(first)}`;
  return `من سورة ${getSuraName(first)} إلى سورة ${getSuraName(last)}`;
}

/** One line on how the plan is going. */
export function statusLine(p: KhatmaProgress): string {
  switch (p.status) {
    case 'completed':
      return 'أتممت الختمة، تقبّل الله منك';
    case 'overdue':
      return `انتهت المدة المحددة، وبقي ${pagesLabel(
        p.pagesLeft,
      )}. واصل بهدوء، فأحب الأعمال إلى الله أدومها وإن قل`;
    case 'behind':
      return `متأخر عن الخطة بمقدار ${pagesLabel(
        -p.scheduleDiff,
      )}، وقد وزّعناها على الأيام الباقية`;
    case 'ahead':
      return `متقدّم على الخطة بمقدار ${pagesLabel(
        p.scheduleDiff,
      )}، بارك الله فيك`;
    default:
      return 'تسير وفق الخطة، بارك الله فيك';
  }
}
