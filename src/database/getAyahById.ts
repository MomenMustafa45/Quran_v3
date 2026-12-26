import { executeQuery, prepareParameters } from './connection';
import type { QuranAyahType } from './types/quranAyah';

/** One ayah by its id (1..6236), or null. */
export const getAyahById = async (
  ayahId: number,
): Promise<QuranAyahType | null> => {
  try {
    const result = await executeQuery(
      'SELECT * FROM Ayats WHERE ayat_id = ? LIMIT 1;',
      prepareParameters([ayahId]),
    );
    return (result.rows[0] as QuranAyahType | undefined) ?? null;
  } catch (error) {
    console.error('Error fetching ayah by id:', error);
    return null;
  }
};
