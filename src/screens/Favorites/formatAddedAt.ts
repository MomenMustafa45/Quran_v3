import { countLabel } from '../../utils/downloadFormat';

const DAYS = {
  one: 'يوم واحد',
  two: 'يومين',
  few: 'أيام',
  many: 'يومًا',
};

const startOfDay = (ts: number) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** "أُضيفت اليوم" / "أُضيفت أمس" / "أُضيفت منذ 3 أيام" / "أُضيفت 2/11/2026". */
export function formatAddedAt(addedAt: number, now: number = Date.now()) {
  if (!addedAt) return '';
  const days = Math.round((startOfDay(now) - startOfDay(addedAt)) / 86400000);
  if (days <= 0) return 'أُضيفت اليوم';
  if (days === 1) return 'أُضيفت أمس';
  if (days < 7) return `أُضيفت منذ ${countLabel(days, DAYS)}`;
  const d = new Date(addedAt);
  return `أُضيفت ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}
