// wordService.ts
import { executeQuery, prepareParameters } from './connection';
import { SearchableWord } from '../utils/findSearchWordIds';

/** The ayah's words in reading order, without the ayah-number marker. */
export const getAyahWordsText = async (
  ayaId: number,
): Promise<SearchableWord[]> => {
  try {
    const result = await executeQuery(
      "SELECT word_id, text_uthmani FROM Words WHERE ayat_id = ? AND type = 'word' ORDER BY word_number",
      prepareParameters([ayaId]),
    );
    return result.rows as SearchableWord[];
  } catch {
    return [];
  }
};

export const getWordsByAyaID = async (
  ayaId: number,
): Promise<{ word_id: number }[]> => {
  try {
    const parametersPageId = prepareParameters([ayaId]);

    const result = await executeQuery(
      'SELECT word_id FROM Words WHERE ayat_id = ?',
      parametersPageId,
    );

    return result.rows;
  } catch (error) {
    console.error('Error fetching words by Aya ID:', error);
    return [];
  }
};
