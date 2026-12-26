import {
  addDays,
  createPlan,
  daysBetween,
  getProgress,
  getStreak,
  moveTo,
  parseKhatmaState,
  recordPageTurn,
} from '../../src/services/khatma/khatmaPlan';
import { createKhatmaStore } from '../../src/services/khatma/khatmaStore';

const DAY1 = '2026-03-01';

describe('day keys', () => {
  it('counts calendar days across months and DST changes', () => {
    expect(daysBetween('2026-02-27', '2026-03-02')).toBe(3);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('khatma plan', () => {
  it('splits the Mushaf evenly: 30 days is about one juz a day', () => {
    const plan = createPlan(30, 1, DAY1);
    const p = getProgress(plan, DAY1);
    expect(p.wird).toEqual({ from: 1, to: 21 });
    expect(p.dayNumber).toBe(1);
    expect(p.finishOn).toBe('2026-03-30');
    expect(p.status).toBe('onTrack');
  });

  it('keeps today’s wird fixed while it is read', () => {
    let plan = createPlan(30, 1, DAY1);
    plan = moveTo(plan, 10, DAY1);
    const p = getProgress(plan, DAY1);
    expect(p.wird).toEqual({ from: 1, to: 21 });
    expect(p.wirdRead).toBe(10);
    expect(p.wirdDone).toBe(false);
    expect(getProgress(moveTo(plan, 21, DAY1), DAY1).wirdDone).toBe(true);
  });

  it('shares a missed day out over the days left', () => {
    let plan = createPlan(30, 1, DAY1);
    plan = moveTo(plan, 21, DAY1);
    // Day 2 skipped; day 3 has 28 days left for 583 pages.
    const day3 = addDays(DAY1, 2);
    const p = getProgress(plan, day3);
    expect(p.wird).toEqual({ from: 22, to: 21 + Math.ceil(583 / 28) });
    expect(p.status).toBe('behind');
    expect(p.scheduleDiff).toBeLessThan(0);
  });

  it('starts from a later page when the reader is partway through', () => {
    const plan = createPlan(10, 302, DAY1);
    expect(plan.readThrough).toBe(301);
    expect(getProgress(plan, DAY1).wird).toEqual({ from: 302, to: 302 + 30 });
  });

  it('counts a page as read only when turned in order from the next page', () => {
    const plan = createPlan(30, 1, DAY1);
    expect(recordPageTurn(plan, 1, 2, DAY1).readThrough).toBe(1);
    // A jump, a turn elsewhere, or going back changes nothing.
    expect(recordPageTurn(plan, 1, 50, DAY1)).toBe(plan);
    expect(recordPageTurn(plan, 7, 8, DAY1)).toBe(plan);
    expect(recordPageTurn(plan, 2, 1, DAY1)).toBe(plan);
  });

  it('logs pages per day and completes at the last page', () => {
    let plan = createPlan(3, 1, DAY1);
    plan = moveTo(plan, 200, DAY1);
    plan = moveTo(plan, 604, addDays(DAY1, 1));
    expect(plan.log).toEqual({ [DAY1]: 200, '2026-03-02': 404 });
    expect(plan.completedOn).toBe('2026-03-02');
    const p = getProgress(plan, '2026-03-02');
    expect(p.status).toBe('completed');
    expect(p.wird).toBeNull();
    expect(p.fraction).toBe(1);
  });

  it('recomputes today’s wird when the position is moved back', () => {
    const day2 = addDays(DAY1, 1);
    let plan = moveTo(createPlan(30, 1, DAY1), 40, DAY1);
    // Day 2 starts at 41; the reader corrects their place to page 30.
    plan = moveTo(plan, 30, day2);
    const p = getProgress(plan, day2);
    expect(p.wird?.from).toBe(31);
    expect(p.wirdRead).toBe(0);
    // A small step back within today keeps today's wird.
    const q = getProgress(moveTo(moveTo(plan, 35, day2), 33, day2), day2);
    expect(q.wird?.from).toBe(31);
    expect(q.wirdRead).toBe(3);
  });

  it('keeps the original pace once the planned days are over', () => {
    const plan = moveTo(createPlan(2, 1, DAY1), 100, DAY1);
    const p = getProgress(plan, addDays(DAY1, 5));
    expect(p.status).toBe('overdue');
    expect(p.wird).toEqual({ from: 101, to: 101 + 302 - 1 });
  });

  it('counts the reading streak ending today or yesterday', () => {
    const log = {
      '2026-03-01': 3,
      '2026-03-02': 5,
      '2026-03-03': 1,
      '2026-03-05': 2,
    };
    expect(getStreak(log, '2026-03-05')).toBe(1);
    expect(getStreak(log, '2026-03-04')).toBe(3);
    expect(getStreak(log, '2026-03-07')).toBe(0);
  });
});

describe('saved state', () => {
  it('drops malformed data', () => {
    expect(parseKhatmaState('not json')).toEqual({ plan: null, history: [] });
    expect(parseKhatmaState(JSON.stringify({ plan: { days: 'x' } })).plan).toBe(
      null,
    );
    const state = parseKhatmaState(
      JSON.stringify({
        plan: {
          startedOn: DAY1,
          days: 30,
          readThrough: 900,
          log: { [DAY1]: 4, bad: 3, '2026-03-02': -1 },
        },
        history: [{ startedOn: DAY1, completedOn: DAY1, days: 1 }, {}],
      }),
    );
    expect(state.plan?.readThrough).toBe(604);
    expect(state.plan?.log).toEqual({ [DAY1]: 4 });
    expect(state.plan?.dayStart).toEqual({ day: DAY1, readThrough: 604 });
    expect(state.history).toHaveLength(1);
  });
});

describe('khatma store', () => {
  const makeStore = () => {
    let saved: string | undefined;
    let day = DAY1;
    const store = createKhatmaStore(
      { read: () => saved, write: json => (saved = json) },
      () => day,
    );
    return {
      store,
      saved: () => saved,
      setDay: (d: string) => (day = d),
    };
  };

  it('persists the plan and reports when the wird is done', () => {
    const { store, saved } = makeStore();
    store.start(30);
    expect(JSON.parse(saved()!).plan.days).toBe(30);
    expect(store.recordPageTurn(1, 2)).toBeNull();
    expect(store.moveTo(20)).toBeNull();
    expect(store.recordPageTurn(21, 22)).toBe('wirdDone');
    expect(store.recordPageTurn(22, 23)).toBeNull();
  });

  it('completes the wird in one step', () => {
    const { store, setDay } = makeStore();
    store.start(30);
    expect(store.completeWird()).toBe('wirdDone');
    expect(store.getState().plan?.readThrough).toBe(21);
    setDay(addDays(DAY1, 1));
    expect(store.completeWird()).toBe('wirdDone');
    expect(store.getState().plan?.readThrough).toBe(21 + 21);
  });

  it('records a finished khatma in history once', () => {
    const { store } = makeStore();
    store.start(1);
    expect(store.completeWird()).toBe('completed');
    expect(store.getState().history).toEqual([
      { startedOn: DAY1, completedOn: DAY1, days: 1 },
    ]);
    // A finished plan no longer changes.
    expect(store.moveTo(10)).toBeNull();
    store.clear();
    expect(store.getState()).toEqual({
      plan: null,
      history: [{ startedOn: DAY1, completedOn: DAY1, days: 1 }],
    });
  });

  it('notifies subscribers and keeps the same state when unchanged', () => {
    const { store } = makeStore();
    const listener = jest.fn();
    store.subscribe(listener);
    store.start(10);
    const before = store.getState();
    store.recordPageTurn(9, 10);
    expect(store.getState()).toBe(before);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
