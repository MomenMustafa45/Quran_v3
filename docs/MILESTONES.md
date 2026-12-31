# Milestones

How this works: each milestone is built on its own branch, cut from an
up-to-date `main` when it starts (`git checkout main && git pull && git checkout -b <branch>`).
It ships as one PR into `main`. Update the status here when a milestone starts or merges.

| #   | Milestone                       | Branch                 | Status  |
| --- | ------------------------------- | ---------------------- | ------- |
| M1  | Focus mode                      | `feat/focus-mode`      | Planned |
| M2  | Reading comfort (themes, awake) | `feat/reading-comfort` | In progress |
| M3  | Better search                   | `feat/better-search`   | Planned |
| M4  | More reciters                   | `feat/reciters`        | Planned |
| M5  | Friday Al-Kahf reminder         | `feat/kahf-reminder`   | Planned |
| M6  | Al-Mulk before sleep            | `feat/mulk-reminder`   | Planned |

---

## M1 · Focus mode

A single tap hides all UI so only the page is left. Another tap brings it back.

- Tapping the page toggles the header, footer and audio bar, with a short fade.
- The status bar hides in focus mode.
- A tap on a word that already does something, like word audio, must not also toggle focus.
- Focus mode stays on across page turns and switches off when a sheet opens.
- Optional: a first-time hint that says "tap to show the controls".

## M2 · Reading comfort

- Add a third theme, **Sepia/paper**, next to light and dark. It needs a warm paper
  background and ink colours in `AppTheme` and in the page HTML.
- **Automatic theme by time of day:** light in the day and dark or sepia at night,
  based on local time (sunrise and sunset can come later). The theme setting becomes
  Light / Sepia / Dark / Automatic.
- **Keep the screen awake while reading:** a setting, on by default, that only applies
  while the reader screen is focused. It needs a small native module or a keep-awake
  library on both iOS and Android.

## M3 · Better search

The current search is `searchAyats` in `src/database/searchAyahs.ts`, a plain
`LIKE %q%` on `text_arabic`.

- **Ignore diacritics:** normalise the query and the text by removing tashkeel and
  tatweel, unifying the alef forms (أ إ آ ٱ → ا), ى → ي and ة → ه. Normalised text is
  precomputed in a column or table so a search doesn't normalise all 6236 ayahs each time.
- **Search by root:** map words to roots using a morphology dataset such as the
  Quranic Arabic Corpus. Check its licence first. Root search is a mode in the
  search UI.
- **Group results by surah:** show a surah header with a match count and the
  matching ayahs under it, with the matched word highlighted.
- Add tests for normalisation and grouping.

## M4 · More reciters

Ayah audio comes from one fixed prefix today:
`AYAH_AUDIO_URL_PREFIX = …/Alafasy/mp3/`.

- Add a reciter registry with id, Arabic name and URL builder. Start with Husary,
  Minshawi, Sudais and Alafasy, and check that each source URL really exists.
- Add a reciter picker in settings and in the audio bar, and save the choice.
- Make the download engine and the disk index reciter-aware, so each reciter has its
  own folder, and downloads and storage usage are counted per reciter.
- Plan a migration for the Alafasy files people have already downloaded.

## M5 · Friday Al-Kahf reminder

- Add a local notification library (for example Notifee) with iOS and Android
  setup and a permission prompt at the right moment, not at launch.
- A weekly Friday notification at a time the user picks, which can be turned off.
- Tapping it opens the reader at the first page of Al-Kahf (page 293).
- Notification time is set in settings.

## M6 · Al-Mulk before sleep

Builds on the notification setup from M5.

- An optional daily evening reminder, off by default, with a time the user picks.
- Tapping it opens Al-Mulk (page 562).
