import { useEffect, useRef } from 'react';
import { useAppSelector } from '../../../store/hooks/storeHooks';
import { khatma } from '../../../services/khatma';
import { getNumberItem } from '../../../../storage';
import { STORAGE_KEYS } from '../../../constants/storageKeys';
import { announceKhatmaEvent } from '../../Khatma/announceKhatmaEvent';

/**
 * Advances the khatma as the reader turns pages in order: leaving the next
 * page to read for the one after it counts it as read. Jumps (index, search,
 * favorites) and reading elsewhere in the Mushaf leave the plan alone.
 */
const useKhatmaPageTracking = () => {
  const currentPage = useAppSelector(state => state.page.currentPage);
  // Start from the saved page, so restoring it at launch is not a turn.
  const previous = useRef(
    getNumberItem(STORAGE_KEYS.CURRENT_PAGE) || currentPage,
  );

  useEffect(() => {
    const from = previous.current;
    previous.current = currentPage;
    if (from === currentPage) return;
    announceKhatmaEvent(khatma.recordPageTurn(from, currentPage));
  }, [currentPage]);
};

export default useKhatmaPageTracking;
