import { COLORS } from '../constants/colors';
import { QuranPageData } from '../database/types/quranPageData';
import { escapeHtml } from './escapeHtml';
import { encodeWordClickPayload } from './webViewWordPayload';

const WORD_CLICK_DELEGATION_SCRIPT = `
<script>
(function () {
  // (a page swipe or scroll) is not a long press.
  var LONG_PRESS_MS = 450;
  var MOVE_TOLERANCE = 10;
  var pressTimer = null;
  var pressX = 0;
  var pressY = 0;
  var suppressClick = false;

  function cancelPress() {
    if (pressTimer) clearTimeout(pressTimer);
    pressTimer = null;
  }

  // Flashes every word of the ayah, so the reader sees which one opened.
  function flashAyah(aya) {
    var words = document.querySelectorAll('.word[data-aya="' + aya + '"]');
    Array.prototype.forEach.call(words, function (el) {
      el.classList.remove('ayah-press');
      void el.offsetWidth;
      el.classList.add('ayah-press');
      el.addEventListener('animationend', function onEnd() {
        el.removeEventListener('animationend', onEnd);
        el.classList.remove('ayah-press');
      });
    });
  }

  // The word under the finger, or the nearest word on that line: justified
  // lines leave gaps between words, and a press in a gap should still count.
  function wordAt(target, x) {
    if (!target || !target.closest) return null;
    var word = target.closest('.word[data-aya]');
    if (word) return word;
    var line = target.closest('.line');
    if (!line) return null;
    var nearest = null;
    var best = Infinity;
    Array.prototype.forEach.call(
      line.querySelectorAll('.word[data-aya]'),
      function (el) {
        var rect = el.getBoundingClientRect();
        var distance =
          x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
        if (distance < best) {
          best = distance;
          nearest = el;
        }
      },
    );
    return nearest;
  }

  document.body.addEventListener(
    'touchstart',
    function (event) {
      // A new touch: the click that may follow a long press has passed.
      suppressClick = false;
      cancelPress();
      if (event.touches.length !== 1) return;
      var wordEl = wordAt(event.target, event.touches[0].clientX);
      if (!wordEl || !window.ReactNativeWebView) return;
      pressX = event.touches[0].clientX;
      pressY = event.touches[0].clientY;
      pressTimer = setTimeout(function () {
        pressTimer = null;
        suppressClick = true;
        var aya = wordEl.getAttribute('data-aya');
        flashAyah(aya);
        window.ReactNativeWebView.postMessage(
          JSON.stringify({ longPress: true, aya: Number(aya) }),
        );
      }, LONG_PRESS_MS);
    },
    { passive: true },
  );
  document.body.addEventListener(
    'touchmove',
    function (event) {
      if (!pressTimer) return;
      var touch = event.touches[0];
      if (
        Math.abs(touch.clientX - pressX) > MOVE_TOLERANCE ||
        Math.abs(touch.clientY - pressY) > MOVE_TOLERANCE
      ) {
        cancelPress();
      }
    },
    { passive: true },
  );
  document.body.addEventListener('touchend', cancelPress, { passive: true });
  document.body.addEventListener('touchcancel', cancelPress, { passive: true });
  // No text selection menu or link preview on a long press.
  document.addEventListener('contextmenu', function (event) {
    event.preventDefault();
  });

  document.body.addEventListener('click', function (event) {
    // The tap that ended a long press must not also play audio.
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    var target = event.target;
    if (!target || !target.closest) return;
    var wordEl = target.closest('.word[data-payload]');
    if (!wordEl || !window.ReactNativeWebView) return;
    var payload = wordEl.getAttribute('data-payload');
    if (!payload) return;
    window.ReactNativeWebView.postMessage(decodeURIComponent(payload));
  });

  // Briefly flashes the words a search led to, then removes the class so
  // the words look exactly as before.
  window.flashSearchWords = function (ids) {
    ids.forEach(function (id) {
      var el = document.getElementById(String(id));
      if (!el) return;
      el.classList.remove('search-flash');
      void el.offsetWidth; // restart the animation if it is already running
      el.classList.add('search-flash');
      el.addEventListener('animationend', function onEnd() {
        el.removeEventListener('animationend', onEnd);
        el.classList.remove('search-flash');
      });
    });
  };

  // Lets React Native know this document (not the empty placeholder) is
  // loaded, so scripts that touch the words can be injected safely.
  if (window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ ready: true }));
  }
})();
</script>
`;

/** Script that flashes the given words in a loaded page. */
export const flashSearchWordsScript = (wordIds: number[]): string =>
  `window.flashSearchWords && window.flashSearchWords(${JSON.stringify(
    wordIds,
  )}); true;`;

/**
 * Visual settings that can change after a page is loaded. They are applied
 * as CSS custom properties on <html>, so changing them only needs a small
 * injected script (applyAppearanceScript) instead of rebuilding and
 * reloading the whole page (which embeds a ~200 KB base64 font).
 */
export type PageAppearance = {
  wordFontSize: number;
  /** Ink color of the theme in use (AppTheme.readerText). */
  textColor: string;
  isPortrait: boolean;
};

const getAppearanceVars = ({
  wordFontSize,
  textColor,
  isPortrait,
}: PageAppearance): Record<string, string> => ({
  '--word-font-size': `${wordFontSize}vw`,
  '--text-color': textColor,
  '--line-height': isPortrait ? '6.5vh' : '8.5vw',
  '--title-height': isPortrait ? '6.5vh' : '6.5vw',
  '--title-margin': isPortrait ? '0' : '40px',
});

const toInlineStyle = (vars: Record<string, string>) =>
  Object.entries(vars)
    .map(([name, value]) => `${name}:${value}`)
    .join(';');

export const applyAppearanceScript = (appearance: PageAppearance): string =>
  `(function () {
    var vars = ${JSON.stringify(getAppearanceVars(appearance))};
    var style = document.documentElement.style;
    Object.keys(vars).forEach(function (name) {
      style.setProperty(name, vars[name]);
    });
  })();
  true;`;

type BuildPageHTMLParamTypes = {
  data: QuranPageData;
  loadedFont: string;
  appearance: PageAppearance;
};

export const buildPageHTML = ({
  data,
  loadedFont,
  appearance,
}: BuildPageHTMLParamTypes) => {
  return `
    <html lang="ar" style="${toInlineStyle(getAppearanceVars(appearance))}">
      <head>
        <meta charset="UTF-8" />
        <style>
         @font-face {
            font-family: 'UthmaniHafs';
            src: url(data:font/truetype;base64,${loadedFont}) format('truetype');
          }
          .fadeIn {
  -webkit-animation-name: fadeIn;
  animation-name: fadeIn;
  -webkit-animation-duration: 1s;
  animation-duration: 1s;
  -webkit-animation-fill-mode: both;
  animation-fill-mode: both;
  }
  @-webkit-keyframes fadeIn {
  0% {opacity: 0;}
  100% {opacity: 1;}
  }
  @keyframes fadeIn {
  0% {opacity: 0;}
  100% {opacity: 1;}
  } 
          body {
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            font-family: 'UthmaniHafs';
            height: 100%;
            padding:0 1.5vw;
            background-color:transparent;
            overflow: scroll;
            /* Long press opens the tafsir, not text selection. */
            -webkit-user-select: none;
            user-select: none;
            -webkit-touch-callout: none;
 }
          .line {
            display: flex;
            flex-direction: row-reverse;
            align-items: center;
            width: 100%;
            white-space: nowrap;
            height: var(--line-height);
          }
          .line.center {
            justify-content: center;
          }
          .line.space-between {
            justify-content: space-between;
          }
          .word {
            font-size: calc(var(--word-font-size) * 0.99);
            white-space: nowrap;
            font-weight:bold;
            color: var(--text-color);
          }
          .word.ayah-press {
            border-radius: 6px;
            -webkit-animation: ayahPress 1.2s ease-out both;
            animation: ayahPress 1.2s ease-out both;
          }
          @-webkit-keyframes ayahPress {
            0%, 40% { background-color: ${COLORS.goldAccent}66; }
            100% { background-color: transparent; }
          }
          @keyframes ayahPress {
            0%, 40% { background-color: ${COLORS.goldAccent}66; }
            100% { background-color: transparent; }
          }
          .word.search-flash {
            border-radius: 6px;
            -webkit-animation: searchFlash 1.8s ease-in-out 0.3s both;
            animation: searchFlash 1.8s ease-in-out 0.3s both;
          }
          @-webkit-keyframes searchFlash {
            0%, 100% { background-color: transparent; }
            20%, 65% { background-color: ${COLORS.goldAccent}99; }
          }
          @keyframes searchFlash {
            0%, 100% { background-color: transparent; }
            20%, 65% { background-color: ${COLORS.goldAccent}99; }
          }
            .surah_title{
            display: flex;
            width: 100%;
            white-space: nowrap;
            height: var(--title-height);
            justify-content: center;
            align-items: center;
            color: var(--text-color);
            margin: var(--title-margin) 0;
            }
          .surah_title text {
            fill: var(--text-color);
          }
        </style>
      </head>
      <body class="fadeIn">
        ${data?.lines
          ?.map(l => {
            const lineId = `line-${l.line.line_id}`;
            if (l.line.line_type === 'surah_name') {
              return `
              <div class="surah_title">
              
<svg xmlns="http://www.w3.org/2000/svg" version="1.0" width="1300.000000pt" height="300.000000pt" viewBox="0 0 300.000000 40.000000" preserveAspectRatio="xMidYMid meet">

 <g transform="translate(0.000000,40.000000) scale(0.100000,-0.100000)" fill="#000000" stroke="none">
<path d="M10 200 l0 -180 1490 0 1490 0 0 180 0 180 -1490 0 -1490 0 0 -180z m2960 -5 l0 -165 -421 0 c-287 0 -418 3 -414 10 4 7 140 10 406 9 220 0 403 1 406 5 8 8 7 275 -1 283 -4 4 -189 7 -411 8 -329 0 -402 -2 -391 -13 7 -7 30 -15 52 -17 31 -4 34 -3 14 4 -23 8 -24 9 -3 10 25 1 40 -16 25 -31 -7 -7 -5 -19 4 -36 8 -15 14 -36 14 -46 0 -33 39 -102 66 -116 54 -29 132 -6 156 46 6 13 15 24 20 24 12 0 10 -14 -7 -36 -8 -10 -15 -27 -15 -36 0 -13 -13 -18 -55 -23 -30 -4 -67 -4 -83 -1 -15 4 -33 7 -40 8 -17 2 -52 70 -52 103 0 53 -27 95 -74 116 -25 11 -48 24 -51 29 -8 14 -1222 14 -1230 0 -3 -5 -26 -18 -50 -29 -48 -21 -75 -61 -75 -109 0 -35 -38 -105 -60 -111 -45 -12 -65 -13 -115 -6 -42 5 -55 10 -55 23 0 9 -7 26 -15 36 -17 22 -19 36 -7 36 5 0 14 -11 20 -24 36 -79 170 -77 200 2 6 15 14 43 17 62 4 19 13 45 20 56 10 15 11 24 3 32 -16 16 0 32 30 31 l27 -1 -30 -8 -30 -8 27 -1 c27 -1 78 17 78 28 0 3 -183 6 -408 6 l-407 -1 -3 -36 c-3 -33 -1 -36 19 -31 18 5 19 7 5 15 -17 10 -22 48 -6 48 6 0 10 -6 10 -13 0 -7 13 -23 28 -34 21 -16 33 -18 46 -11 12 7 21 7 29 -1 8 -8 7 -11 -4 -11 -8 0 -24 -7 -35 -16 -18 -15 -18 -15 3 -5 12 6 33 11 47 11 20 0 24 4 19 17 -4 10 -2 14 5 9 6 -3 10 -16 9 -27 -1 -17 -6 -20 -29 -15 -20 4 -35 -1 -57 -19 -36 -31 -37 -31 -36 2 0 18 -6 29 -17 31 -11 2 -18 -3 -18 -12 0 -22 -18 -20 -22 2 -2 9 -3 -30 -1 -87 2 -58 5 -106 7 -109 3 -2 185 -3 405 -3 266 1 402 -2 406 -9 4 -7 -127 -10 -414 -10 l-421 0 0 165 0 165 1470 0 1470 0 0 -165z m-2738 123 c18 -7 33 -6 46 1 26 14 105 15 97 1 -3 -5 -15 -10 -26 -10 -10 0 -19 -4 -19 -9 0 -6 -12 -9 -27 -8 -22 2 -31 -5 -45 -31 -9 -18 -24 -42 -33 -52 -16 -18 -16 -20 -2 -26 9 -3 21 -21 27 -40 12 -36 44 -62 55 -44 10 16 28 12 21 -5 -4 -11 1 -15 19 -15 13 0 27 -5 30 -10 9 -15 -65 -12 -95 3 -20 10 -30 11 -50 0 -31 -16 -104 -18 -94 -2 3 6 17 9 29 6 18 -3 23 0 22 14 -1 10 -5 15 -9 13 -4 -3 -16 -1 -25 5 -21 11 -73 -21 -73 -45 0 -8 -4 -12 -10 -9 -14 9 -13 45 2 45 6 0 4 7 -5 18 -19 21 -22 42 -7 42 6 0 10 -7 10 -16 0 -9 7 -14 18 -12 11 2 17 13 17 31 -1 32 0 32 32 7 14 -11 42 -20 62 -21 34 0 35 -1 13 -12 -17 -8 -31 -8 -53 0 -41 16 -36 5 6 -13 19 -8 35 -19 35 -24 0 -16 37 -11 44 6 9 24 7 29 -6 16 -15 -15 -28 -16 -28 -2 0 6 7 10 16 10 22 0 13 20 -19 43 -22 17 -29 18 -42 7 -10 -8 -15 -9 -15 -1 0 6 5 11 11 11 8 0 8 5 -1 15 -14 17 -7 19 19 5 35 -18 87 65 56 90 -12 10 -18 10 -31 -1 -10 -8 -18 -9 -22 -2 -4 6 -17 13 -29 17 -13 4 -23 11 -23 16 0 10 63 3 102 -12z m2628 7 c-7 -8 -18 -15 -25 -15 -8 0 -15 -6 -18 -12 -3 -10 -7 -10 -20 1 -14 11 -20 11 -32 1 -21 -18 -19 -34 11 -69 22 -26 29 -29 46 -20 11 6 23 7 26 3 4 -4 3 -8 -3 -10 -5 -2 -26 -14 -45 -26 l-35 -23 34 -3 c23 -2 43 3 62 17 36 27 38 26 36 -6 -1 -19 3 -28 16 -31 10 -2 17 3 17 12 0 9 5 16 10 16 15 0 12 -21 -7 -42 -9 -11 -11 -18 -5 -18 15 0 16 -36 2 -45 -5 -3 -10 1 -10 9 0 23 -49 57 -69 47 -9 -5 -21 -7 -26 -5 -6 3 -11 -4 -11 -14 0 -13 6 -17 22 -14 12 2 25 -1 28 -7 10 -16 -63 -13 -93 3 -20 11 -28 11 -50 0 -30 -16 -105 -19 -96 -4 3 6 17 10 30 10 18 0 23 4 19 15 -7 17 11 21 21 5 10 -16 44 7 51 35 3 13 14 31 25 41 18 16 18 19 3 35 -9 10 -23 33 -32 51 -14 27 -22 32 -45 30 -15 -1 -27 2 -27 8 0 5 -9 10 -19 10 -11 0 -23 5 -27 11 -4 8 9 9 47 5 30 -3 63 -6 74 -6 16 -1 110 14 124 19 2 0 -2 -6 -9 -14z m80 -10 c0 -8 -8 -19 -17 -24 -16 -9 -16 -10 -2 -11 23 0 42 -50 19 -50 -5 0 -9 6 -7 13 1 6 -7 12 -18 12 -15 0 -20 -7 -20 -27 1 -34 -2 -34 -32 -6 -16 15 -34 21 -56 20 -26 -2 -33 2 -34 18 -1 11 3 23 9 26 7 5 9 1 5 -9 -5 -13 -1 -17 19 -17 14 0 35 -5 47 -11 21 -10 21 -10 3 5 -11 9 -27 16 -35 16 -11 0 -12 3 -4 11 8 8 17 8 29 1 13 -7 25 -5 46 11 15 11 28 27 28 34 0 8 5 11 10 8 6 -3 10 -12 10 -20z m-2800 -5 c14 -11 20 -20 13 -20 -18 0 -63 22 -63 32 0 14 24 8 50 -12z m280 10 c8 -5 19 -5 25 -1 12 10 45 10 45 1 0 -16 -31 -32 -50 -27 -11 3 -20 1 -20 -4 0 -9 10 -12 45 -11 17 1 17 0 3 -4 -10 -3 -18 -12 -18 -20 0 -12 -4 -12 -25 3 -16 12 -22 24 -19 37 4 10 0 22 -7 27 -8 5 -9 9 -4 9 6 0 17 -4 25 -10z m85 -50 c-9 -17 -21 -28 -26 -24 -8 4 -8 9 0 14 7 4 11 11 9 16 -1 5 4 20 12 34 21 37 26 0 5 -40z m198 49 c-16 -7 -16 -8 -1 -8 18 -1 52 -54 41 -64 -3 -4 -14 4 -24 17 -62 78 -177 48 -208 -54 -6 -21 -18 -40 -26 -43 -14 -6 -75 19 -75 31 0 14 58 40 71 31 10 -6 5 -11 -16 -19 -22 -8 -26 -13 -16 -20 20 -12 39 -2 46 23 19 68 40 95 80 104 48 11 155 12 128 2z m1406 -3 c7 -8 26 -18 42 -21 31 -7 66 -44 75 -80 9 -35 -21 -93 -53 -106 -15 -6 -41 -17 -56 -25 -43 -21 -1203 -20 -1231 1 -11 8 -27 15 -37 15 -30 0 -61 34 -69 78 -6 35 -4 48 14 74 11 17 35 36 53 42 18 6 38 17 45 24 9 9 145 12 609 12 506 0 598 -2 608 -14z m321 0 c32 -7 38 -13 59 -66 24 -61 38 -74 62 -60 10 7 6 12 -16 20 -21 8 -26 13 -16 19 13 9 71 -17 71 -31 0 -12 -60 -37 -75 -32 -8 3 -19 22 -26 42 -19 58 -38 81 -79 93 -48 15 -85 5 -121 -30 -15 -16 -30 -26 -33 -24 -10 10 25 63 42 64 14 0 14 2 -3 8 -25 10 85 7 135 -3z m76 -8 c5 -13 7 -27 5 -32 -1 -5 3 -12 10 -16 7 -5 8 -10 1 -14 -6 -4 -17 4 -24 16 -15 28 -20 68 -8 68 5 0 12 -10 16 -22z m39 12 c-3 -4 4 -6 14 -3 13 3 23 -2 31 -16 9 -19 8 -25 -12 -41 -18 -14 -24 -15 -26 -5 -2 8 -11 16 -20 19 -13 4 -13 5 3 4 35 -1 45 2 45 11 0 5 -9 7 -20 4 -19 -5 -50 11 -50 26 0 4 9 7 20 8 11 1 18 -2 15 -7z m65 0 c0 -6 10 -15 23 -20 12 -5 16 -9 10 -9 -22 -1 -42 -53 -29 -73 8 -13 8 -23 -1 -37 -9 -15 -9 -25 0 -45 7 -14 16 -26 20 -26 5 0 5 4 2 10 -3 5 -1 18 5 27 11 17 11 17 6 1 -6 -20 18 -25 30 -6 5 8 10 6 15 -8 7 -17 8 -17 8 4 1 19 -3 22 -19 17 -14 -5 -20 -2 -20 9 0 9 -5 15 -12 14 -6 -2 -12 7 -12 20 -1 29 17 30 25 0 3 -14 12 -22 23 -22 20 2 51 -40 41 -56 -4 -6 -20 -8 -41 -4 -27 5 -34 3 -34 -10 0 -18 -2 -19 -24 -10 -9 3 -16 12 -16 19 0 7 -10 20 -22 29 l-23 16 23 16 23 17 -21 22 -21 23 26 26 c26 26 26 28 9 47 -10 11 -12 19 -6 19 7 0 12 -5 12 -10z m300 2 c0 -10 -45 -32 -63 -32 -16 1 34 39 51 40 6 0 12 -4 12 -8z m-2525 -22 c-3 -5 6 -22 20 -36 l26 -26 -20 -22 c-12 -13 -18 -26 -14 -29 3 -4 2 -7 -4 -7 -20 0 -23 14 -8 37 14 21 14 25 -1 48 -9 14 -21 25 -28 26 -6 0 -2 4 9 9 27 11 27 11 20 0z m290 -15 c52 -25 68 -80 40 -135 -19 -36 -43 -50 -87 -50 -41 0 -73 21 -94 62 -15 28 -15 34 2 71 12 25 29 45 49 53 39 17 51 17 90 -1z m1758 -13 c11 -9 26 -32 34 -50 11 -28 11 -36 -2 -62 -21 -40 -53 -60 -98 -60 -50 0 -97 46 -97 95 0 36 31 82 64 96 28 11 75 3 99 -19z m-2138 -11 c-3 -12 -11 -19 -16 -16 -15 10 -10 -7 8 -27 13 -14 13 -18 2 -18 -31 0 -42 16 -29 41 26 51 49 63 35 20z m2441 -13 c17 -32 9 -47 -25 -48 -11 0 -10 5 4 20 10 11 15 23 12 26 -4 4 -9 -1 -13 -10 -8 -21 -54 -22 -54 0 0 9 -5 12 -12 8 -6 -4 -8 -3 -4 4 3 5 0 12 -6 15 -7 2 -10 7 -7 11 4 4 19 -5 34 -20 29 -29 47 -20 37 19 -7 29 14 13 34 -25z m-2390 12 c9 0 12 5 9 10 -3 6 -2 10 4 10 6 0 9 -12 7 -27 -2 -16 -1 -22 1 -15 3 7 9 9 14 6 6 -4 3 -14 -7 -25 -16 -18 -16 -20 1 -39 17 -19 17 -21 0 -47 -16 -24 -16 -26 -2 -14 15 12 17 11 17 -3 0 -9 -2 -16 -4 -16 -2 0 -11 -3 -20 -6 -11 -4 -16 -1 -16 11 0 14 -6 16 -34 11 -45 -9 -54 8 -27 45 11 15 21 33 21 39 0 5 5 10 10 10 7 0 7 -7 -1 -22 -9 -18 -9 -20 4 -15 16 6 44 -19 33 -30 -3 -3 -6 -2 -6 3 0 5 -11 10 -25 10 -19 2 -25 -3 -25 -20 0 -12 3 -16 8 -10 4 6 18 11 32 10 19 -1 26 5 28 22 2 14 -1 22 -10 20 -9 -2 -13 8 -11 37 1 22 -1 32 -4 23 -5 -19 -53 -26 -53 -7 0 5 4 8 8 5 4 -2 14 -1 22 5 12 7 12 9 -4 9 -16 0 -17 2 -5 16 8 10 15 12 17 5 2 -6 10 -11 18 -11z m-246 -22 c0 -7 -4 -20 -9 -27 -6 -9 -6 -22 1 -34 7 -14 6 -22 -3 -31 -9 -8 -11 -7 -6 7 4 11 1 17 -8 17 -9 0 -15 10 -15 25 0 15 6 25 15 25 9 0 12 6 9 15 -4 8 -1 15 5 15 6 0 11 -6 11 -12z m2816 -3 c-3 -9 0 -15 9 -15 9 0 15 -10 15 -25 0 -15 -6 -25 -15 -25 -9 0 -12 -6 -8 -17 5 -14 3 -15 -6 -7 -10 9 -10 17 -2 32 7 14 8 23 1 27 -14 8 -13 45 1 45 6 0 9 -7 5 -15z m-2631 -65 c-12 -13 -22 -17 -28 -11 -13 13 1 31 25 31 21 0 21 -1 3 -20z m141 -2 c4 -6 -1 -17 -11 -24 -23 -17 -26 -14 -18 14 6 24 18 28 29 10z m24 -22 c0 -8 -8 -23 -17 -32 -17 -17 -17 -18 0 -11 19 7 57 -7 57 -21 0 -4 -18 -6 -39 -4 -49 5 -60 27 -30 59 26 27 29 28 29 9z m2145 -48 c-6 -16 -85 -31 -85 -16 0 13 38 28 57 22 17 -5 17 -5 1 6 -10 6 -18 21 -18 33 0 21 0 21 25 -4 16 -15 23 -31 20 -41z m-2093 30 c15 -27 20 -68 9 -68 -9 0 -23 33 -25 58 -1 7 -8 17 -16 22 -13 8 -12 10 2 10 10 0 23 -10 30 -22z m350 -43 c15 -4 32 -13 39 -21 10 -12 109 -14 610 -14 394 0 600 3 604 10 4 6 23 17 43 26 20 8 49 27 65 41 25 24 41 21 17 -3 -8 -8 -6 -15 6 -25 16 -13 17 -12 10 6 -5 15 -4 17 5 8 16 -16 1 -36 -23 -30 -24 7 -75 -10 -107 -35 -22 -17 -56 -18 -621 -18 -565 0 -599 1 -621 18 -31 24 -86 43 -104 36 -17 -7 -20 7 -4 23 8 8 8 13 0 17 -6 4 -11 12 -11 19 0 6 15 -3 33 -20 17 -18 44 -35 59 -38z m1676 54 c-9 -5 -15 -15 -12 -22 7 -19 -33 -57 -59 -56 -20 1 -20 1 3 8 14 4 25 11 26 16 3 40 18 65 38 65 19 -1 19 -2 4 -11z m-2393 -59 c-10 -11 -25 -20 -33 -20 -12 0 -12 4 3 20 10 11 25 20 33 20 12 0 12 -4 -3 -20z m2758 6 c9 -7 17 -16 17 -20 0 -13 -28 -5 -45 14 -21 24 -1 28 28 6z"/>
<path d="M2760 119 c0 -22 5 -29 20 -29 11 0 20 4 20 10 0 5 16 16 35 24 19 8 35 17 35 20 0 3 -12 0 -26 -6 -19 -9 -33 -9 -55 -1 -28 11 -29 10 -29 -18z"/>
</g>

  <!-- Center text (edit this) -->
   <text x="50%" y="50%"
          dominant-baseline="middle"
          text-anchor="middle"
          font-size="16"
          font-family="UthmanicHafs, 'Scheherazade New', serif">
      ${l.line.surah_name || ''}
    </text>
</svg>
</div>
`;
            }
            if (l.line.line_type === 'basmallah') {
              return `<div class="line center"><span class="word">بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ</span></div>`;
            }
            return `
            <div id="${lineId}" class="line ${
              l.line.is_centered === 1 ||
              l.line.page_id < 3 ||
              l.line.page_id > 590
                ? 'center'
                : 'space-between'
            }">
            
              ${l.words
                .map(w => {
                  const wordId = `${w.word_id}`;

                  const payload = encodeWordClickPayload({
                    audio: w.audio_url ?? '',
                    word: wordId,
                    aya: w.ayat_id,
                  });

                  return `<p id="${wordId}" class="word" data-aya="${w.ayat_id}" data-payload="${payload}">${escapeHtml(w.word_qpc_v4 ?? '')}</p>`;
                })
                .join(' ')}
            </div>
          `;
          })
          .join('')}
      ${WORD_CLICK_DELEGATION_SCRIPT}
      </body>
    </html>
  `;
};
