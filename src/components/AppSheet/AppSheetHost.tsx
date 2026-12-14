import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import AppSheet from './AppSheet';
import { SheetBody, SheetFooter, SheetHeader } from './SheetContent';
import {
  completeSheet,
  getCurrentSheet,
  registerSheetHost,
  subscribeSheets,
} from './sheetController';
import type { SheetAction } from './sheetTypes';

/**
 * Renders the sheet opened with showSheet(). Mount one on a screen that
 * opens sheets. A pressed action closes the sheet first and runs after the
 * closing animation; further presses during that time are ignored.
 */
const AppSheetHost = () => {
  const entry = useSyncExternalStore(subscribeSheets, getCurrentSheet);
  const [closingId, setClosingId] = useState<number | null>(null);
  const closing = useRef<{ id: number; action?: SheetAction } | null>(null);

  useEffect(() => registerSheetHost(), []);

  const close = useCallback(
    (action?: SheetAction) => {
      if (!entry || closing.current?.id === entry.id) return;
      closing.current = { id: entry.id, action };
      setClosingId(entry.id);
    },
    [entry],
  );

  const requestClose = useCallback(() => close(), [close]);

  const onClosed = useCallback(() => {
    const done = closing.current;
    if (!done) return;
    closing.current = null;
    completeSheet(done.id, done.action?.onPress);
  }, []);

  return (
    <AppSheet
      visible={!!entry}
      open={!!entry && closingId !== entry.id}
      contentKey={entry?.id}
      onRequestClose={requestClose}
      onClosed={onClosed}
      header={entry && <SheetHeader spec={entry.spec} />}
      footer={entry && <SheetFooter spec={entry.spec} onAction={close} />}
    >
      {entry && <SheetBody spec={entry.spec} onAction={close} />}
    </AppSheet>
  );
};

export default AppSheetHost;
