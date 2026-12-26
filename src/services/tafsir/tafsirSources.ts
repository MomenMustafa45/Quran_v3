/** Tafsirs offered, by their Quran.com resource id. */
export type TafsirSource = {
  id: number;
  /** Short name for the selector. */
  shortName: string;
  /** Full title, shown with the text and when sharing. */
  title: string;
};

export const TAFSIR_SOURCES: readonly TafsirSource[] = [
  { id: 16, shortName: 'الميسر', title: 'التفسير الميسر' },
  { id: 91, shortName: 'السعدي', title: 'تفسير السعدي' },
  { id: 94, shortName: 'البغوي', title: 'تفسير البغوي' },
];

export const DEFAULT_TAFSIR_ID = TAFSIR_SOURCES[0].id;

export const getTafsirSource = (id: number): TafsirSource =>
  TAFSIR_SOURCES.find(source => source.id === id) ?? TAFSIR_SOURCES[0];
