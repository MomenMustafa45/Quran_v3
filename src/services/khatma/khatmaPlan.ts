import { PAGE_COUNT } from '../../audio/quranAudioIndex';

/** A local calendar day, 'YYYY-MM-DD'. */
export type DayKey = string;

/** The khatma being read. Pages are read in Mushaf order, 1..604. */
export type KhatmaPlan = {
  startedOn: DayKey;
  /** Planned length in days. */
  days: number;
  /** The last page read (0 = none yet). The next page to read is this + 1. */
  readThrough: number;
  /**
   * Where the reader was when the day began, so today's wird stays the same
   * all day while it is being read.
   */
  dayStart: { day: DayKey; readThrough: number };
  /** Pages read on each day of this khatma. */
  log: Record<DayKey, number>;
  /** Set once page 604 has been read. */
  completedOn?: DayKey;
};

/** A finished khatma, kept for the reader's history. */
export type KhatmaRecord = {
  startedOn: DayKey;
  completedOn: DayKey;
  days: number;
};

export type KhatmaState = {
  plan: KhatmaPlan | null;
  history: KhatmaRecord[];
};

export const EMPTY_KHATMA_STATE: KhatmaState = { plan: null, history: [] };

export const MIN_PLAN_DAYS = 1;
export const MAX_PLAN_DAYS = 365;

// ---- Days ----

const pad = (n: number) => (n < 10 ? `0${n}` : String(n));

export const toDayKey = (date: Date): DayKey =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const isDayKey = (value: unknown): value is DayKey =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** Days counted on the calendar (UTC arithmetic, so DST never skews it). */
const dayNumber = (day: DayKey) => {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

/** b - a in calendar days. */
export const daysBetween = (a: DayKey, b: DayKey) =>
  Math.round(dayNumber(b) - dayNumber(a));

export function addDays(day: DayKey, count: number): DayKey {
  const [y, m, d] = day.split('-').map(Number);
  return toDayKey(new Date(y, m - 1, d + count));
}

/** Local Date for a day key (noon, clear of any DST edge). */
export function dayKeyToDate(day: DayKey): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

// ---- Plan ----

const clampPage = (page: number) =>
  Math.max(0, Math.min(PAGE_COUNT, Math.floor(page)));

/** Pages a day for a plan of `days` days over `pages` pages. */
export const pagesPerDay = (days: number, pages: number = PAGE_COUNT) =>
  Math.ceil(pages / Math.max(1, days));

/**
 * A new plan of `days` days. `firstPage` lets a reader who is already part
 * of the way through count the pages before it as read.
 */
export function createPlan(
  days: number,
  firstPage: number,
  today: DayKey,
): KhatmaPlan {
  const readThrough = clampPage(firstPage - 1);
  return {
    startedOn: today,
    days: Math.max(MIN_PLAN_DAYS, Math.min(MAX_PLAN_DAYS, Math.round(days))),
    readThrough,
    dayStart: { day: today, readThrough },
    log: {},
  };
}

/** Where today's reading began. */
const todayBase = (plan: KhatmaPlan, today: DayKey) =>
  plan.dayStart.day === today ? plan.dayStart.readThrough : plan.readThrough;

/**
 * Moves the reader to `readThrough` (forward or back). Forward pages count
 * as read today. Returns the same plan when nothing changes.
 */
export function moveTo(
  plan: KhatmaPlan,
  readThrough: number,
  today: DayKey,
): KhatmaPlan {
  const next = clampPage(readThrough);
  if (next === plan.readThrough || plan.completedOn) return plan;

  const dayStart =
    plan.dayStart.day === today
      ? plan.dayStart
      : { day: today, readThrough: plan.readThrough };
  const gained = next - plan.readThrough;
  const log =
    gained > 0
      ? { ...plan.log, [today]: (plan.log[today] ?? 0) + gained }
      : plan.log;

  return {
    ...plan,
    readThrough: next,
    // Going back before where today began moves today's start with it, so
    // today's wird is recomputed from the corrected position.
    dayStart:
      next < dayStart.readThrough
        ? { day: today, readThrough: next }
        : dayStart,
    log,
    completedOn: next >= PAGE_COUNT ? today : undefined,
  };
}

/**
 * Turning from `fromPage` to `fromPage + 1` while `fromPage` is the next
 * page to read means it has been read. Anything else (a jump, going back,
 * reading elsewhere) leaves the plan as it is.
 */
export function recordPageTurn(
  plan: KhatmaPlan,
  fromPage: number,
  toPage: number,
  today: DayKey,
): KhatmaPlan {
  if (toPage !== fromPage + 1 || fromPage !== plan.readThrough + 1) {
    return plan;
  }
  return moveTo(plan, fromPage, today);
}

// ---- What the reader sees ----

export type KhatmaStatus =
  /** On track (within today's wird of the schedule). */
  | 'onTrack'
  | 'ahead'
  | 'behind'
  /** The planned days are over and pages remain. */
  | 'overdue'
  | 'completed';

export type KhatmaProgress = {
  /** Day of the plan, 1-based (may pass `days` when overdue). */
  dayNumber: number;
  days: number;
  readThrough: number;
  /** 0..1 of the whole Mushaf. */
  fraction: number;
  pagesLeft: number;
  /** Today's portion, as pages [from, to]. Empty once the khatma is done. */
  wird: { from: number; to: number } | null;
  wirdPages: number;
  /** Pages of today's wird read so far. */
  wirdRead: number;
  wirdDone: boolean;
  status: KhatmaStatus;
  /**
   * With 'behind': pages short of where today should have started (< 0).
   * With 'ahead': pages past where today should end (> 0). Otherwise 0.
   */
  scheduleDiff: number;
  /** The planned last day. */
  finishOn: DayKey;
  /** Consecutive days with reading, ending today or yesterday. */
  streak: number;
  /** Pages read today in total. */
  readToday: number;
};

export function getProgress(plan: KhatmaPlan, today: DayKey): KhatmaProgress {
  const elapsed = Math.max(0, daysBetween(plan.startedOn, today));
  const daysLeft = plan.days - elapsed; // including today
  const base = todayBase(plan, today);
  const pagesLeft = PAGE_COUNT - plan.readThrough;
  const completed = !!plan.completedOn || pagesLeft <= 0;

  // Today's portion: what is left at the start of today, spread over the
  // days left, so a missed day is shared out instead of piling up. Once the
  // planned days are over, keep the original pace.
  const leftAtStart = PAGE_COUNT - base;
  const portion =
    daysLeft > 0 ? Math.ceil(leftAtStart / daysLeft) : pagesPerDay(plan.days);
  const wird =
    completed || leftAtStart <= 0
      ? null
      : { from: base + 1, to: Math.min(PAGE_COUNT, base + portion) };
  const wirdPages = wird ? wird.to - wird.from + 1 : 0;
  const wirdRead = wird
    ? Math.max(0, Math.min(wirdPages, plan.readThrough - base))
    : 0;

  // The even schedule: where the reader should be when today began, and
  // when it ends.
  const expectedBy = (day: number) =>
    Math.min(PAGE_COUNT, Math.floor((PAGE_COUNT * day) / plan.days));
  const expectedAtStart = expectedBy(elapsed);
  const expectedAtEnd = expectedBy(elapsed + 1);
  const pace = pagesPerDay(plan.days);

  let status: KhatmaStatus;
  let scheduleDiff = 0;
  if (completed) {
    status = 'completed';
  } else if (daysLeft <= 0) {
    status = 'overdue';
  } else if (plan.readThrough < expectedAtStart) {
    status = 'behind';
    scheduleDiff = plan.readThrough - expectedAtStart;
  } else if (plan.readThrough >= expectedAtEnd + pace) {
    status = 'ahead';
    scheduleDiff = plan.readThrough - expectedAtEnd;
  } else {
    status = 'onTrack';
  }

  return {
    dayNumber: elapsed + 1,
    days: plan.days,
    readThrough: plan.readThrough,
    fraction: plan.readThrough / PAGE_COUNT,
    pagesLeft: Math.max(0, pagesLeft),
    wird,
    wirdPages,
    wirdRead,
    wirdDone: !!wird && wirdRead >= wirdPages,
    status,
    scheduleDiff,
    finishOn: addDays(plan.startedOn, plan.days - 1),
    streak: getStreak(plan.log, today),
    readToday: plan.log[today] ?? 0,
  };
}

/** Days in a row with reading, ending today (or yesterday, if not yet today). */
export function getStreak(log: Record<DayKey, number>, today: DayKey): number {
  let day = (log[today] ?? 0) > 0 ? today : addDays(today, -1);
  let streak = 0;
  while ((log[day] ?? 0) > 0) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

// ---- Saved state ----

const isPositiveInt = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n > 0;

function parsePlan(raw: any): KhatmaPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const { startedOn, days, readThrough, dayStart, log, completedOn } = raw;
  if (!isDayKey(startedOn) || !isPositiveInt(days)) return null;
  if (typeof readThrough !== 'number' || !Number.isInteger(readThrough)) {
    return null;
  }
  const through = clampPage(readThrough);
  const cleanLog: Record<DayKey, number> = {};
  if (log && typeof log === 'object') {
    for (const [day, pages] of Object.entries(log)) {
      if (isDayKey(day) && isPositiveInt(pages)) cleanLog[day] = pages;
    }
  }
  const start =
    dayStart && isDayKey(dayStart.day) && Number.isInteger(dayStart.readThrough)
      ? { day: dayStart.day, readThrough: clampPage(dayStart.readThrough) }
      : { day: startedOn, readThrough: through };
  return {
    startedOn,
    days: Math.min(MAX_PLAN_DAYS, days),
    readThrough: through,
    dayStart: start,
    log: cleanLog,
    ...(isDayKey(completedOn) ? { completedOn } : {}),
  };
}

/** Reads saved state, dropping anything malformed. */
export function parseKhatmaState(json: string | undefined): KhatmaState {
  if (!json) return EMPTY_KHATMA_STATE;
  try {
    const raw = JSON.parse(json);
    const history: KhatmaRecord[] = Array.isArray(raw?.history)
      ? raw.history.filter(
          (r: any) =>
            isDayKey(r?.startedOn) &&
            isDayKey(r?.completedOn) &&
            isPositiveInt(r?.days),
        )
      : [];
    return { plan: parsePlan(raw?.plan), history };
  } catch {
    return EMPTY_KHATMA_STATE;
  }
}
