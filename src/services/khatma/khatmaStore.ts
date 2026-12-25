import {
  createPlan,
  DayKey,
  EMPTY_KHATMA_STATE,
  getProgress,
  KhatmaPlan,
  KhatmaState,
  moveTo,
  parseKhatmaState,
  recordPageTurn,
  toDayKey,
} from './khatmaPlan';

export type KhatmaPersistence = {
  read: () => string | undefined;
  write: (json: string) => void;
};

/** A moment worth telling the reader about, after a change. */
export type KhatmaEvent = 'wirdDone' | 'completed' | null;

export type KhatmaStore = ReturnType<typeof createKhatmaStore>;

/**
 * The reader's khatma, persisted as JSON. A tiny external store read with
 * useSyncExternalStore (like favorites).
 */
export function createKhatmaStore(
  persistence: KhatmaPersistence,
  today: () => DayKey = () => toDayKey(new Date()),
) {
  let state: KhatmaState | null = null;
  const listeners = new Set<() => void>();

  const load = () => {
    if (state === null) state = parseKhatmaState(persistence.read());
    return state;
  };

  const commit = (next: KhatmaState) => {
    state = next;
    persistence.write(JSON.stringify(next));
    listeners.forEach(listener => listener());
  };

  /** Applies a plan change and says what it achieved. */
  const update = (change: (plan: KhatmaPlan, day: DayKey) => KhatmaPlan) => {
    const current = load();
    const plan = current.plan;
    if (!plan || plan.completedOn) return null;
    const day = today();
    const next = change(plan, day);
    if (next === plan) return null;

    const before = getProgress(plan, day);
    const after = getProgress(next, day);
    let history = current.history;
    let event: KhatmaEvent = null;
    if (next.completedOn) {
      history = [
        ...history,
        {
          startedOn: next.startedOn,
          completedOn: next.completedOn,
          days: next.days,
        },
      ];
      event = 'completed';
    } else if (after.wirdDone && !before.wirdDone) {
      event = 'wirdDone';
    }
    commit({ plan: next, history });
    return event;
  };

  return {
    /** The same object until something changes. */
    getState: () => load(),

    /** Starts a new khatma (replacing any plan). */
    start: (days: number, firstPage = 1) => {
      commit({ ...load(), plan: createPlan(days, firstPage, today()) });
    },

    /** Sets the last page read (forward or back). */
    moveTo: (readThrough: number): KhatmaEvent =>
      update((plan, day) => moveTo(plan, readThrough, day)),

    /** The reader turned a page in the Mushaf. */
    recordPageTurn: (fromPage: number, toPage: number): KhatmaEvent =>
      update((plan, day) => recordPageTurn(plan, fromPage, toPage, day)),

    /** Counts the whole of today's wird as read. */
    completeWird: (): KhatmaEvent =>
      update((plan, day) => {
        const { wird } = getProgress(plan, day);
        return wird ? moveTo(plan, wird.to, day) : plan;
      }),

    /** Ends the plan (finished or not); history is kept. */
    clear: () => {
      const current = load();
      if (current.plan) commit({ ...current, plan: null });
    },

    /** Wipes everything (tests, debugging). */
    reset: () => commit(EMPTY_KHATMA_STATE),

    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
