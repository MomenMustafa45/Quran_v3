export type QuranAyahType = {
  ayat_id: number;
  sura_id: number;
  ayat_number: number;
  page_id: number;
  text_uthmani: string;
  juz_id: number;
  hezb_id: number;
  audio_url: string;
  /** Plain text without diacritics (what search matches against). */
  text_arabic?: string;
};
