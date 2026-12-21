import { QuranJuzType } from '../../../../../database/types/qraunJuz';
import { QuranSuraType } from '../../../../../database/types/quranSuras';
import { SoundType } from '../../../../../store/slices/pageSlice';
import { QuranModalTypes } from '../../../hooks/useQuranModals';
import { soundTypeWord } from '../Header';

/** What a header button does: open a modal, cycle the sound type, or open Settings. */
export type HeaderBtnAction =
  | { type: 'modal'; modal: QuranModalTypes }
  | { type: 'soundType' }
  | { type: 'settings' };

type HeaderBtnsParamsType = {
  currentPage: number;
  sura: { result: QuranSuraType | null };
  juz: QuranJuzType | null;
  soundType: SoundType;
};

export const BUTTON_CONFIGS = [
  {
    id: 1,
    iconName: 'menu-book' as const,
    iconType: 'MaterialIcons' as const,
    action: { type: 'modal', modal: QuranModalTypes.Page } as HeaderBtnAction,
    getTitle: (params: HeaderBtnsParamsType) => params.currentPage.toString(),
  },
  {
    id: 2,
    iconName: 'note-text-outline' as const,
    iconType: 'MaterialCommunityIcons' as const,
    action: { type: 'modal', modal: QuranModalTypes.Suras } as HeaderBtnAction,
    getTitle: (params: HeaderBtnsParamsType) =>
      params.sura.result?.name_arabic || '',
  },
  {
    id: 3,
    iconName: 'layers-outline' as const,
    iconType: 'Ionicons' as const,
    action: { type: 'modal', modal: QuranModalTypes.Juz } as HeaderBtnAction,
    getTitle: (params: HeaderBtnsParamsType) =>
      params.juz?.juz_number.toString() || '',
  },
  {
    id: 4,
    iconName: 'sound' as const,
    iconType: 'AntDesign' as const,
    action: { type: 'soundType' } as HeaderBtnAction,
    getTitle: (params: HeaderBtnsParamsType) => soundTypeWord[params.soundType],
  },
  {
    id: 5,
    iconName: 'search' as const,
    iconType: 'MaterialIcons' as const,
    action: { type: 'modal', modal: QuranModalTypes.Search } as HeaderBtnAction,
    getTitle: () => 'البحث',
  },
  {
    id: 6,
    iconName: 'setting' as const,
    iconType: 'AntDesign' as const,
    action: { type: 'settings' } as HeaderBtnAction,
    getTitle: () => 'الإعدادات',
  },
];
