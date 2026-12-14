import { getSuraName } from '../../audio/quranAudioIndex';
import {
  DeleteImpact,
  DownloadSelection,
  getDeleteImpact,
} from '../../services/downloads/selection';
import type {
  SheetFact,
  SheetListItem,
} from '../../components/AppSheet/sheetTypes';
import {
  FILES,
  PAGES,
  countLabel,
  formatBytes,
  formatNumber,
  juzLabel,
  pagesList,
  selectionLabel,
} from '../../utils/downloadFormat';

/**
 * Text and facts of the confirmation sheets. Pure (disk state is passed in),
 * so the wording and the shared-page warnings are unit tested.
 */

export const TEXT_STAYS =
  'يبقى نص المصحف متاحًا للقراءة دائمًا، والحذف يخص الصوتيات فقط.';

export type DiskFacts = {
  pageHasAudio: (page: number) => boolean;
  pageBytes: (page: number) => number;
  totalBytes: number;
};

export type DeleteConfirmation = {
  title: string;
  message: string;
  facts: SheetFact[];
  /** Other suras or juz that lose audio because they share a page. */
  losses: { title: string; items: SheetListItem[] } | null;
  impact: DeleteImpact;
};

/** null when the selection has no audio on disk (nothing to delete). */
export function deleteConfirmationText(
  selection: DownloadSelection,
  disk: DiskFacts,
): DeleteConfirmation | null {
  const impact = getDeleteImpact(selection, disk.pageHasAudio);
  if (impact.pages.length === 0) return null;

  const bytes =
    selection.kind === 'all'
      ? disk.totalBytes
      : impact.pages.reduce((sum, page) => sum + disk.pageBytes(page), 0);

  const facts: SheetFact[] = [];
  if (selection.kind !== 'page') {
    facts.push({
      icon: 'book-open-page-variant-outline',
      label: 'صفحات بها صوتيات',
      value: countLabel(impact.pages.length, PAGES),
    });
  }
  facts.push({
    icon: 'harddisk',
    label: 'مساحة تُستعاد',
    value: formatBytes(bytes),
  });
  if (
    (selection.kind === 'sura' || selection.kind === 'juz') &&
    impact.pages.length <= 6
  ) {
    facts.push({
      icon: 'numeric',
      label: impact.pages.length === 1 ? 'رقم الصفحة' : 'أرقام الصفحات',
      value: impact.pages.join('، '),
    });
  }

  let losses: DeleteConfirmation['losses'] = null;
  if (impact.sharedLosses.length > 0) {
    const kindWord = selection.kind === 'sura' ? 'سور' : 'أجزاء';
    losses = {
      title: `صفحات مشتركة مع ${kindWord} أخرى، ستفقد جزءًا من صوتياتها:`,
      items: impact.sharedLosses.map(loss => ({
        title:
          loss.kind === 'sura'
            ? `سورة ${getSuraName(loss.id)}`
            : juzLabel(loss.id),
        detail: pagesList(loss.pages),
      })),
    };
  }

  return {
    title: `حذف صوتيات ${selectionLabel(selection)}؟`,
    message: TEXT_STAYS,
    facts,
    losses,
    impact,
  };
}

export function downloadAllFacts(
  remainingPages: number,
  remainingFiles: number,
): SheetFact[] {
  return [
    {
      icon: 'book-open-page-variant-outline',
      label: 'صفحات متبقية',
      value: countLabel(remainingPages, PAGES),
    },
    {
      icon: 'file-music-outline',
      label: 'ملفات صوتية (تقريبًا)',
      value: countLabel(remainingFiles, FILES),
    },
  ];
}

export function cancelAllFacts(
  pagesLeft: number,
  filesDone: number,
): SheetFact[] {
  const facts: SheetFact[] = [
    {
      icon: 'clock-outline',
      label: 'لم يكتمل تحميلها',
      value: countLabel(pagesLeft, PAGES),
    },
  ];
  if (filesDone > 0) {
    facts.push({
      icon: 'check-circle-outline',
      label: 'ملفات محفوظة في هذه الجلسة',
      value: formatNumber(filesDone),
    });
  }
  return facts;
}
