import Toast from 'react-native-toast-message';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import type { KhatmaEvent } from '../../services/khatma';
import { trackPositiveMoment } from '../../utils/reviewPrompt';

const analytics = getAnalytics();

/** Tells the reader about a moment the khatma reached. */
export function announceKhatmaEvent(event: KhatmaEvent) {
  if (event === 'wirdDone') {
    logEvent(analytics, 'khatma_wird_done');
    trackPositiveMoment();
    Toast.show({
      type: 'success',
      position: 'bottom',
      text1: 'أتممت ورد اليوم',
      text2: 'بارك الله فيك، نلقاك غدًا على وردك بإذن الله.',
    });
  } else if (event === 'completed') {
    logEvent(analytics, 'khatma_completed');
    trackPositiveMoment();
    Toast.show({
      type: 'success',
      position: 'bottom',
      text1: 'أتممت ختم القرآن الكريم',
      text2: 'تقبّل الله منك، وجعله حجة لك.',
    });
  }
}
