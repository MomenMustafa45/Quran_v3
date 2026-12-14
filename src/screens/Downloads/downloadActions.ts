import { PAGE_COUNT, getPageFileCount } from '../../audio/quranAudioIndex';
import { TOTAL_AUDIO_FILES } from '../../audio/quranAudioData';
import { diskIndex, downloadEngine } from '../../services/downloads';
import { JobInfo } from '../../services/downloads/DownloadEngine';
import {
  DownloadSelection,
  pagesOfSelection,
} from '../../services/downloads/selection';
import { showSheet } from '../../components/AppSheet/sheetController';
import type {
  SheetAction,
  SheetTone,
} from '../../components/AppSheet/sheetTypes';
import { pageContext, selectionLabel } from '../../utils/downloadFormat';
import {
  cancelAllFacts,
  deleteConfirmationText,
  downloadAllFacts,
} from './confirmContent';
import type { ItemStatusKind, PageStatus, StatusLook } from './downloadStatus';

/**
 * Every confirmation on the Downloads screen opens an AppSheet through the
 * sheet controller (the screen mounts the host). What each action does is
 * unchanged: the same engine calls as before.
 */

const jobOf = (selection: DownloadSelection): JobInfo =>
  selection.kind === 'all'
    ? { kind: 'all' }
    : { kind: selection.kind, id: selection.id };

/** Queues every page of the selection (whole pages, shared ones included). */
export function downloadSelection(selection: DownloadSelection) {
  if (selection.kind === 'all') {
    confirmDownloadAll();
    return;
  }
  downloadEngine.enqueue(pagesOfSelection(selection), jobOf(selection));
}

export function cancelSelection(selection: DownloadSelection) {
  downloadEngine.cancelPages(pagesOfSelection(selection));
}

function confirmDownloadAll() {
  let remainingPages = PAGE_COUNT;
  let remainingFiles = TOTAL_AUDIO_FILES;
  if (diskIndex.isReady()) {
    remainingPages = PAGE_COUNT - diskIndex.getCompletePageCount();
    remainingFiles = 0;
    for (let p = 1; p <= PAGE_COUNT; p++) {
      remainingFiles += getPageFileCount(p) - diskIndex.pagePresentCount(p);
    }
  }
  if (remainingPages === 0) {
    showSheet({
      icon: 'check-circle',
      tone: 'success',
      title: 'المصحف محمّل بالكامل',
      message: 'جميع الصفحات محمّلة على هذا الجهاز.',
      cancelLabel: 'حسنًا',
    });
    return;
  }
  showSheet({
    icon: 'cloud-download-outline',
    tone: 'accent',
    title: 'تحميل المصحف كاملًا',
    message: 'حجم التحميل كبير، ويُفضَّل استخدام شبكة Wi-Fi.',
    facts: downloadAllFacts(remainingPages, remainingFiles),
    tips: [
      { icon: 'wifi', text: 'تأكد من وجود مساحة كافية على الجهاز قبل البدء.' },
      {
        icon: 'pause-circle-outline',
        text: 'يمكنك الإيقاف المؤقت أو الإلغاء في أي وقت، ويُستأنف التحميل عند فتح التطبيق مجددًا.',
      },
    ],
    actions: [
      {
        label: 'تحميل الكل',
        icon: 'download',
        style: 'primary',
        onPress: () =>
          downloadEngine.enqueue(pagesOfSelection({ kind: 'all' }), {
            kind: 'all',
          }),
      },
    ],
  });
}

const diskFacts = () => ({
  pageHasAudio: diskIndex.pageHasAudio,
  pageBytes: diskIndex.pageBytesOnDisk,
  totalBytes: diskIndex.getTotalBytes(),
});

export function confirmDelete(selection: DownloadSelection) {
  const text = deleteConfirmationText(selection, diskFacts());
  if (!text) {
    showSheet({
      icon: 'information-outline',
      tone: 'neutral',
      title: 'لا توجد صوتيات محمّلة',
      message: `لا توجد صوتيات محمّلة لـ${selectionLabel(selection)}.`,
      cancelLabel: 'حسنًا',
    });
    return;
  }
  showSheet({
    icon: 'trash-can-outline',
    tone: 'danger',
    title: text.title,
    message: text.message,
    facts: text.facts,
    list: text.losses ?? undefined,
    actions: [
      {
        label: 'حذف',
        icon: 'trash-can-outline',
        style: 'destructive',
        onPress: async () => {
          try {
            if (selection.kind === 'all') await downloadEngine.deleteAllAudio();
            else await downloadEngine.deletePages(text.impact.pages);
          } catch {
            showSheet(
              {
                icon: 'alert-circle-outline',
                tone: 'danger',
                title: 'تعذّر الحذف',
                message: 'حدث خطأ أثناء حذف الملفات. حاول مرة أخرى.',
                cancelLabel: 'حسنًا',
              },
              { queue: true },
            );
          }
        },
      },
    ],
  });
}

export function confirmCancelAll() {
  const snapshot = downloadEngine.getSnapshot();
  const pagesLeft = snapshot.queuedPages.size + snapshot.activePages.size;
  showSheet({
    icon: 'close-circle-outline',
    tone: 'danger',
    title: 'إلغاء جميع التحميلات؟',
    message:
      'سيتم إيقاف التحميل وإفراغ قائمة الانتظار. الصفحات المكتملة تبقى محفوظة.',
    facts: cancelAllFacts(pagesLeft, snapshot.session.filesDone),
    actions: [
      {
        label: 'إلغاء الكل',
        icon: 'close-circle-outline',
        style: 'destructive',
        onPress: () => downloadEngine.cancelAll(),
      },
    ],
    cancelLabel: 'متابعة التحميل',
  });
}

const TONE_OF: Record<ItemStatusKind, SheetTone> = {
  loading: 'neutral',
  none: 'neutral',
  partial: 'accent',
  queued: 'accent',
  downloading: 'accent',
  done: 'success',
  failed: 'danger',
};

/** The actions sheet of one page: same actions as before, per state. */
export function openPageActions(
  page: number,
  status: PageStatus,
  look: StatusLook,
) {
  const selection = { kind: 'page' as const, id: page };
  const enqueue = () =>
    downloadEngine.enqueue([page], { kind: 'page', id: page });
  const remove: SheetAction = {
    label: 'حذف الصوتيات',
    icon: 'trash-can-outline',
    style: 'destructive',
    onPress: () => confirmDelete(selection),
  };
  const menu: SheetAction[] = [];
  switch (status.kind) {
    case 'none':
      menu.push({ label: 'تحميل', icon: 'download', onPress: enqueue });
      break;
    case 'partial':
      menu.push({ label: 'إكمال التحميل', icon: 'download', onPress: enqueue });
      menu.push(remove);
      break;
    case 'failed':
      menu.push({
        label: 'إعادة المحاولة',
        icon: 'refresh',
        onPress: () => downloadEngine.retryFailed([page]),
      });
      menu.push(remove);
      break;
    case 'queued':
    case 'downloading':
      menu.push({
        label: 'إلغاء التحميل',
        icon: 'close-circle-outline',
        style: 'destructive',
        onPress: () => downloadEngine.cancelPages([page]),
      });
      break;
    case 'done':
      menu.push(remove);
      break;
    case 'loading':
      return;
  }
  showSheet({
    icon: 'book-open-page-variant-outline',
    badge: String(page),
    tone: TONE_OF[status.kind],
    title: `صفحة ${page}`,
    message: pageContext(page),
    status: { icon: look.icon, text: look.text, tone: TONE_OF[status.kind] },
    menu,
    cancelLabel: 'إغلاق',
  });
}
