import { Keyboard } from 'react-native';
import type { SheetSpec } from './sheetTypes';

/**
 * One sheet at a time, shown by whichever AppSheetHost is mounted.
 *
 * - A second showSheet while one is open is ignored, so a double tap never
 *   stacks two sheets (pass `queue` for system messages, such as an error
 *   that arrives while another sheet is up: it shows after that one closes).
 * - An action runs after its sheet has closed. If it opens another sheet,
 *   the host swaps content without hiding the modal in between.
 */

export type SheetEntry = { id: number; spec: SheetSpec };

let current: SheetEntry | null = null;
let pending: SheetEntry | null = null;
let nextId = 1;
let hostCount = 0;
let holdEmit = false;
const listeners = new Set<() => void>();

const emit = () => {
  if (holdEmit) return;
  listeners.forEach(listener => listener());
};

/** Opens a sheet. Returns false when it was not shown (one is already open). */
export function showSheet(
  spec: SheetSpec,
  options?: { queue?: boolean },
): boolean {
  if (hostCount === 0) {
    if (__DEV__) console.warn('showSheet: no AppSheetHost is mounted');
    return false;
  }
  const entry = { id: nextId++, spec };
  if (current) {
    if (options?.queue && !pending) {
      pending = entry;
      return true;
    }
    return false;
  }
  current = entry;
  Keyboard.dismiss();
  emit();
  return true;
}

export const getCurrentSheet = () => current;

export function subscribeSheets(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Called by the host once the closing animation of sheet `id` has finished.
 * Runs the chosen action, then shows what comes next in a single update.
 */
export function completeSheet(id: number, run?: () => void) {
  if (!current || current.id !== id) return;
  current = null;
  const queued = pending;
  pending = null;
  holdEmit = true;
  try {
    run?.();
  } finally {
    holdEmit = false;
    if (!current) current = queued;
    else if (queued) pending = queued;
    emit();
  }
}

/** Hosts register while mounted; when the last one goes, sheets are dropped. */
export function registerSheetHost() {
  hostCount++;
  return () => {
    hostCount--;
    if (hostCount === 0) {
      current = null;
      pending = null;
      emit();
    }
  };
}
