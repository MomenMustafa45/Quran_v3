import { useCallback, useRef } from 'react';
import { getWordsByAyaID } from '../../../database/getWordsByAyaID';
import {
  LocalAudioKind,
  resolvePlayableLocalAudioPath,
} from '../../../utils/audioLocalPath';
import { WebView } from 'react-native-webview';
import Toast from 'react-native-toast-message';
import { useAppSelector } from '../../../store/hooks/storeHooks';
import { COLORS } from '../../../constants/colors';
import { getAyahsByPageId } from '../../../database/getAyahsByPageId';
import { trackPositiveMoment } from '../../../utils/reviewPrompt';
import { downloadEngine } from '../../../services/downloads';
import type { EnsureResult } from '../../../services/downloads';
import type { SoundType } from '../../../store/slices/pageSlice';

type useQuranPageActionsProps = {
  pageId: number;
  playSound: (
    filePath: string,
    onFinished?: () => void,
    onStop?: () => void,
  ) => void;
  stopCurrentSound: () => void;
};

/**
 * A tap remembers the listen type it was made with, so its highlight is
 * cleared the way it was drawn even if the type changes in Settings while it
 * is still playing.
 */
type Tap = { ayaId: number; wordId: string; type: SoundType };

// Shared by every page: only the most recent tap may start playback. A tap
// that is still waiting for its audio when a newer one arrives never plays.
let latestPlaybackToken = 0;
const nextPlaybackToken = () => ++latestPlaybackToken;
const isCurrentPlayback = (token: number) => token === latestPlaybackToken;

const fileNameOf = (path: string) => path.split('/').pop() ?? '';

type Playable = { path: string } | { error: EnsureResult } | null;

/**
 * Local path of the audio to play, downloading just that one file first
 * (ahead of any queued downloads) if it is not on disk yet.
 */
async function getPlayable(
  audioUrl: string,
  kind: LocalAudioKind,
): Promise<Playable> {
  const resolved = await resolvePlayableLocalAudioPath(audioUrl, kind);
  if (!resolved) return null;
  if (resolved.exists) return { path: resolved.path };
  const result = await downloadEngine.ensureFile(fileNameOf(resolved.path));
  return result === 'ok' ? { path: resolved.path } : { error: result };
}

/** Warms the next ayah while the current one plays (page playback). */
async function prefetchAudio(audioUrl: string, kind: LocalAudioKind) {
  const resolved = await resolvePlayableLocalAudioPath(audioUrl, kind);
  if (resolved && !resolved.exists) {
    downloadEngine.ensureFile(fileNameOf(resolved.path));
  }
}

/** The only message the reader shows: the audio just tapped cannot play. */
function showPlaybackError(result: EnsureResult) {
  Toast.show({
    type: 'error',
    position: 'bottom',
    text1: 'تعذّر تشغيل الصوت',
    text2:
      result === 'offline'
        ? 'تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.'
        : result === 'diskFull'
        ? 'لا توجد مساحة تخزين كافية على الجهاز.'
        : 'هذا المقطع غير متاح الآن. حاول مرة أخرى لاحقًا.',
  });
}

const useQuranPageActions = ({
  pageId,
  playSound,
  stopCurrentSound,
}: useQuranPageActionsProps) => {
  const soundType = useAppSelector(state => state.page.soundType);
  const soundTxtColors = useAppSelector(state => state.page.soundColors);

  const webViewRef = useRef<WebView>(null);
  /** The tap whose highlight is on this page (identity matters). */
  const currentSoundRef = useRef<Tap | null>(null);

  /** Highlight multiple words (ayah) */
  const toggleHighlightAyaHandler = useCallback(
    (words: { word_id: number }[], highlight = true) => {
      const highlightedWord = soundTxtColors.wordTextColor;
      const highlightBGWord = soundTxtColors.wordBgColor;
      const wordIds = JSON.stringify(words.map(word => String(word.word_id)));
      const jsCode = `(function() {
        var ids = ${wordIds};
        var bg = '${highlight ? highlightBGWord || COLORS.deepGold : ''}';
        var color = '${highlight ? highlightedWord || '' : ''}';
        ids.forEach(function(id) {
          var el = document.getElementById(id);
          if (!el) return;
          el.style.backgroundColor = bg;
          el.style.color = color;
        });
      })();`;
      webViewRef.current?.injectJavaScript(jsCode);
    },
    [soundTxtColors.wordBgColor, soundTxtColors.wordTextColor],
  );

  /** Highlight single word */
  const toggleHighlightWordHandler = useCallback(
    (wordId: string, highlight = true) => {
      const highlightedWord = soundTxtColors.wordTextColor;
      const highlightBGWord = soundTxtColors.wordBgColor;
      const jsCode = `document.getElementById('${wordId}').style.backgroundColor = '${
        highlight ? `${highlightBGWord || COLORS.deepGold}` : ''
      }';
      document.getElementById('${wordId}').style.color = '${
        highlight ? `${highlightedWord || ''}` : ''
      }';
      `;
      webViewRef.current?.injectJavaScript(jsCode);
    },
    [soundTxtColors.wordBgColor, soundTxtColors.wordTextColor],
  );

  /** Plays the page's ayahs in order, fetching each one before it plays. */
  const playPageAudio = useCallback(
    async (tap: Tap, token: number) => {
      const ayahsInPage = await getAyahsByPageId(pageId);
      downloadEngine.prefetchPage(pageId);

      const finish = () => {
        if (currentSoundRef.current === tap) currentSoundRef.current = null;
      };

      const playAyaSequentially = async (index: number) => {
        if (!isCurrentPlayback(token)) return;
        if (index >= ayahsInPage.length) {
          finish();
          // Only reached by natural completion (stopping goes through onStop).
          if (index > 0) {
            trackPositiveMoment();
          }
          return;
        }

        const playable = await getPlayable(
          ayahsInPage[index].audio_url,
          'ayah',
        );
        if (!isCurrentPlayback(token)) return;
        if (!playable) {
          await playAyaSequentially(index + 1);
          return;
        }
        if ('error' in playable) {
          finish();
          showPlaybackError(playable.error);
          return;
        }

        const next = ayahsInPage[index + 1];
        if (next) prefetchAudio(next.audio_url, 'ayah');

        playSound(
          playable.path,
          () => {
            playAyaSequentially(index + 1);
          },
          finish,
        );
      };

      playAyaSequentially(0);
    },
    [pageId, playSound],
  );

  /** Play audio when a word is clicked */
  const handleWordClick = useCallback(
    async (audioUrl: string, wordId: string, ayaId: number) => {
      try {
        if (!audioUrl || audioUrl === 'null') return;

        const isAyahType = soundType === 'ayah';
        const isPageType = soundType === 'page';

        // Remove the previous highlight, the way that tap drew it.
        const prev = currentSoundRef.current;
        if (prev) {
          if (prev.type === 'ayah') {
            const prevWords = await getWordsByAyaID(prev.ayaId);
            toggleHighlightAyaHandler(prevWords, false);
          } else if (prev.type === 'word') {
            toggleHighlightWordHandler(prev.wordId, false);
          }
          if (isPageType) {
            // A tap during page playback stops it.
            currentSoundRef.current = null;
            nextPlaybackToken();
            stopCurrentSound();
            return;
          }
        }

        const tap: Tap = { ayaId, wordId, type: soundType };
        const token = nextPlaybackToken();
        currentSoundRef.current = tap;

        if (isPageType) {
          await playPageAudio(tap, token);
          return;
        }

        // Highlight current selection
        let words: { word_id: number }[] = [];
        if (isAyahType) {
          words = await getWordsByAyaID(ayaId);
          toggleHighlightAyaHandler(words, true);
        } else {
          toggleHighlightWordHandler(wordId, true);
        }

        const clearHighlight = () => {
          if (isAyahType) toggleHighlightAyaHandler(words, false);
          else toggleHighlightWordHandler(wordId, false);
        };
        /** Clears this tap's highlight unless a newer tap took over. */
        const release = () => {
          if (currentSoundRef.current !== tap) return;
          clearHighlight();
          currentSoundRef.current = null;
        };

        const playable = await getPlayable(
          audioUrl,
          isAyahType ? 'ayah' : 'word',
        );
        if (!isCurrentPlayback(token)) {
          // A newer tap (maybe on another page) won; drop ours quietly.
          release();
          return;
        }
        if (!playable || 'error' in playable) {
          release();
          if (playable) showPlaybackError(playable.error);
          return;
        }

        // Fetch the rest of this page quietly, after the tapped file.
        downloadEngine.prefetchPage(pageId);

        // Play sound and clear highlight after playback
        playSound(
          playable.path,
          () => {
            release();
            // A full ayah listened to is a good moment; single words are too
            // frequent to count.
            if (isAyahType) trackPositiveMoment();
          },
          release,
        );
      } catch {
        Toast.show({
          type: 'error',
          position: 'bottom',
          text1: 'تعذّر تشغيل الصوت',
        });
      }
    },
    [
      pageId,
      playPageAudio,
      playSound,
      soundType,
      stopCurrentSound,
      toggleHighlightAyaHandler,
      toggleHighlightWordHandler,
    ],
  );

  return {
    webViewRef,
    handleWordClick,
    toggleHighlightAyaHandler,
    toggleHighlightWordHandler,
  };
};

export default useQuranPageActions;
