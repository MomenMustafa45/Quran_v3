#!/usr/bin/env node
/**
 * Generates src/audio/quranAudioData.ts from the bundled Quran database.
 *
 * The download manager needs, synchronously and for all 604 pages, the audio
 * files of a page and the pages of a sura or juz. Querying ~83,600 rows over
 * the native bridge for that would be slow, so the few numbers that determine
 * all of it are extracted here once:
 *
 *   - ayahs per sura           (114 numbers)
 *   - words per ayah           (6,236 numbers)
 *   - first ayah of each page  (604 numbers)
 *   - first ayah of each juz   (30 numbers)
 *   - sura names
 *
 * Every assumption the runtime code relies on is checked first; the script
 * fails loudly instead of writing a wrong index if the database changes.
 *
 * Usage: node scripts/generate-quran-audio-index.js
 * Requires Node 22.5+ (node:sqlite).
 */
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const DB_PATH = path.join(ROOT, 'ios/res/quran_arabic2.db');
const OUT_PATH = path.join(ROOT, 'src/audio/quranAudioData.ts');

const AYAH_URL_PREFIX = 'https://verses.quran.foundation/Alafasy/mp3/';
const WORD_URL_PREFIX = 'https://verses.quran.foundation/wbw/';

const db = new DatabaseSync(DB_PATH, { readOnly: true });
const scalar = sql => Object.values(db.prepare(sql).get())[0];

function check(label, sql) {
  const count = scalar(sql);
  if (count !== 0) {
    throw new Error(`Check failed (${count}): ${label}`);
  }
}

const pad3 = n => String(n).padStart(3, '0');

check(
  'ayat_id is 1..N and contiguous',
  `SELECT (SELECT count(DISTINCT ayat_id) FROM Ayats) - (SELECT max(ayat_id) FROM Ayats)
        + (SELECT min(ayat_id) FROM Ayats) - 1`,
);
check(
  'ayat_id follows (sura, ayah) order',
  `SELECT count(*) FROM Ayats a JOIN Ayats b ON b.ayat_id = a.ayat_id + 1
   WHERE NOT ((b.sura_id = a.sura_id AND b.ayat_number = a.ayat_number + 1)
           OR (b.sura_id = a.sura_id + 1 AND b.ayat_number = 1))`,
);
check(
  'pages are contiguous in ayah order',
  `SELECT count(*) FROM Ayats a JOIN Ayats b ON b.ayat_id = a.ayat_id + 1
   WHERE b.page_id < a.page_id OR b.page_id > a.page_id + 1`,
);
check(
  'juz are contiguous in ayah order',
  `SELECT count(*) FROM Ayats a JOIN Ayats b ON b.ayat_id = a.ayat_id + 1
   WHERE b.juz_id < a.juz_id OR b.juz_id > a.juz_id + 1`,
);
check(
  'no ayah spans pages (words on the ayah page)',
  `SELECT count(*) FROM Words w JOIN Ayats a ON a.ayat_id = w.ayat_id
   WHERE w.type = 'word' AND w.page_number != a.page_id`,
);
check(
  'word numbers are 1..N per ayah',
  `SELECT count(*) FROM (SELECT count(*) c, max(word_number) m, min(word_number) n
     FROM Words WHERE type = 'word' GROUP BY ayat_id) WHERE c != m OR n != 1`,
);
check(
  'every ayah has words',
  `SELECT count(*) FROM Ayats a WHERE NOT EXISTS
     (SELECT 1 FROM Words w WHERE w.ayat_id = a.ayat_id AND w.type = 'word')`,
);

// The file name (and URL) of every audio file must be derivable.
const ayahRows = db
  .prepare('SELECT sura_id, ayat_number, audio_url FROM Ayats')
  .all();
for (const row of ayahRows) {
  const expected = `${AYAH_URL_PREFIX}${pad3(row.sura_id)}${pad3(
    row.ayat_number,
  )}.mp3`;
  if (row.audio_url !== expected) {
    throw new Error(`Unexpected ayah URL ${row.audio_url} (want ${expected})`);
  }
}
const wordRows = db
  .prepare(
    "SELECT sura_id, ayah_number, word_number, audio_url FROM Words WHERE type = 'word'",
  )
  .all();
for (const row of wordRows) {
  const expected = `${WORD_URL_PREFIX}${pad3(row.sura_id)}_${pad3(
    row.ayah_number,
  )}_${pad3(row.word_number)}.mp3`;
  if (row.audio_url !== expected) {
    throw new Error(`Unexpected word URL ${row.audio_url} (want ${expected})`);
  }
}
check(
  'non-word rows carry no audio',
  "SELECT count(*) FROM Words WHERE type != 'word' AND audio_url IS NOT NULL AND audio_url != ''",
);

const suras = db
  .prepare('SELECT sura_id, name_arabic, ayat_count FROM suras ORDER BY sura_id')
  .all();
const ayahsPerSura = db
  .prepare(
    'SELECT sura_id, count(*) AS c FROM Ayats GROUP BY sura_id ORDER BY sura_id',
  )
  .all();
if (suras.length !== 114 || ayahsPerSura.length !== 114) {
  throw new Error('Expected 114 suras');
}
suras.forEach((s, i) => {
  if (s.sura_id !== i + 1 || ayahsPerSura[i].c !== s.ayat_count) {
    throw new Error(`Sura ${s.sura_id} ayah count mismatch`);
  }
});

const ayahWordCounts = db
  .prepare(
    `SELECT a.ayat_id, (SELECT count(*) FROM Words w WHERE w.ayat_id = a.ayat_id AND w.type = 'word') AS c
     FROM Ayats a ORDER BY a.ayat_id`,
  )
  .all()
  .map(r => r.c);

const pageFirstAyah = db
  .prepare(
    'SELECT page_id, min(ayat_id) AS first FROM Ayats GROUP BY page_id ORDER BY page_id',
  )
  .all();
if (pageFirstAyah.length !== 604) {
  throw new Error('Expected 604 pages');
}
pageFirstAyah.forEach((p, i) => {
  if (p.page_id !== i + 1) throw new Error(`Page ${i + 1} missing`);
});

const juzFirstAyah = db
  .prepare(
    'SELECT juz_id, min(ayat_id) AS first FROM Ayats GROUP BY juz_id ORDER BY juz_id',
  )
  .all();
if (juzFirstAyah.length !== 30) {
  throw new Error('Expected 30 juz');
}

const totalFiles = ayahRows.length + wordRows.length;

const out = `// GENERATED by scripts/generate-quran-audio-index.js from ios/res/quran_arabic2.db.
// Do not edit by hand: rerun the script if the database changes.
//
// Ayah ids are 1-based and run in (sura, ayah) order across the Quran.
// Total audio files: ${totalFiles} (${ayahRows.length} ayah + ${
  wordRows.length
} word).

export const AYAH_AUDIO_URL_PREFIX = '${AYAH_URL_PREFIX}';
export const WORD_AUDIO_URL_PREFIX = '${WORD_URL_PREFIX}';

export const TOTAL_AUDIO_FILES = ${totalFiles};

/** SURA_AYAH_COUNTS[s - 1] = number of ayahs in sura s. */
export const SURA_AYAH_COUNTS: readonly number[] = ${JSON.stringify(
  suras.map(s => s.ayat_count),
)};

/** SURA_NAMES[s - 1] = Arabic name of sura s. */
export const SURA_NAMES: readonly string[] = ${JSON.stringify(
  suras.map(s => s.name_arabic),
)};

/** PAGE_FIRST_AYAH[p - 1] = ayah id of the first ayah on page p. */
export const PAGE_FIRST_AYAH: readonly number[] = ${JSON.stringify(
  pageFirstAyah.map(p => p.first),
)};

/** JUZ_FIRST_AYAH[j - 1] = ayah id of the first ayah of juz j. */
export const JUZ_FIRST_AYAH: readonly number[] = ${JSON.stringify(
  juzFirstAyah.map(j => j.first),
)};

/** AYAH_WORD_COUNTS[id - 1] = number of word audio files of ayah id. */
export const AYAH_WORD_COUNTS: readonly number[] = ${JSON.stringify(
  ayahWordCounts,
)};
`;

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, out);
console.log(
  `Wrote ${path.relative(ROOT, OUT_PATH)}: ${totalFiles} files, ${
    out.length
  } bytes`,
);
