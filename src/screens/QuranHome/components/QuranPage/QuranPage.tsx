import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import * as Progress from 'react-native-progress';
import { getPageData } from '../../../../database/getPageData';
import { QuranPageData } from '../../../../database/types/quranPageData';
import {
  applyAppearanceScript,
  buildPageHTML,
  flashSearchWordsScript,
  PageAppearance,
} from '../../../../utils/buildPageHTML';
import useQuranPageActions from '../../hooks/useQuranPageActions';
import { COLORS } from '../../../../constants/colors';
import AppText from '../../../../components/AppText/AppText';
import { styles } from './styles';
import { View } from 'react-native';
import {
  useAppDispatch,
  useAppSelector,
} from '../../../../store/hooks/storeHooks';
import { setSearchHighlight } from '../../../../store/slices/pageSlice';
import { loadFont } from '../../../../utils/loadFont';

type QuranPageProps = {
  pageId: number;
  playSound: (
    filePath: string,
    onFinished?: () => void,
    onStop?: () => void,
  ) => void;
  stopCurrentSound: () => void;
  isPortrait: boolean;
  width: number;
};

type PagePayload = {
  pageId: number;
  data: QuranPageData;
  loadedFont: string;
  /** Appearance at load time; later changes are injected, not rebuilt. */
  initialAppearance: PageAppearance;
};

const QuranPage = ({
  pageId,
  playSound,
  stopCurrentSound,
  isPortrait,
  width,
}: QuranPageProps) => {
  const [payload, setPayload] = useState<PagePayload | null>(null);

  const { webViewRef, handleWordClick, downloadProgress } = useQuranPageActions({
    pageId,
    playSound,
    stopCurrentSound,
  });
  const wordFontSize = useAppSelector(state => state.page.wordFontSize);
  const isDarkMode = useAppSelector(state => state.page.isDarkMode);
  const dispatch = useAppDispatch();

  const appearance = useMemo<PageAppearance>(
    () => ({ wordFontSize, isDarkMode, isPortrait }),
    [wordFontSize, isDarkMode, isPortrait],
  );
  // Latest appearance for async callbacks (page load, WebView onLoadEnd).
  const appearanceRef = useRef(appearance);
  useEffect(() => {
    appearanceRef.current = appearance;
  }, [appearance]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getPageData(pageId), loadFont(pageId)]).then(
      ([data, loadedFont]) => {
        if (!cancelled) {
          setPayload({
            pageId,
            data,
            loadedFont: loadedFont ?? '',
            initialAppearance: appearanceRef.current,
          });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [pageId]);

  // Built once per page load. Appearance changes do NOT rebuild it: they are
  // pushed into the loaded document below, so the WebView never reloads.
  const htmlContent = useMemo(() => {
    if (!payload || payload.pageId !== pageId) {
      return '';
    }
    return buildPageHTML({
      data: payload.data,
      loadedFont: payload.loadedFont,
      appearance: payload.initialAppearance,
    });
  }, [payload, pageId]);

  const applyAppearance = useCallback(
    (value: PageAppearance) => {
      webViewRef.current?.injectJavaScript(applyAppearanceScript(value));
    },
    [webViewRef],
  );

  useEffect(() => {
    applyAppearance(appearance);
  }, [appearance, applyAppearance]);

  // A setting changed while the document was still loading would be lost, so
  // re-apply the latest appearance once it has loaded.
  const handleLoadEnd = useCallback(() => {
    applyAppearance(appearanceRef.current);
  }, [applyAppearance]);

  // Search result on this page: flash its words once the document is ready.
  const searchHighlight = useAppSelector(state =>
    state.page.searchHighlight?.pageId === pageId
      ? state.page.searchHighlight
      : null,
  );
  const [isDocumentReady, setIsDocumentReady] = useState(false);

  useEffect(() => {
    if (!isDocumentReady || !searchHighlight) return;
    webViewRef.current?.injectJavaScript(
      flashSearchWordsScript(searchHighlight.wordIds),
    );
    dispatch(setSearchHighlight(null));
  }, [isDocumentReady, searchHighlight, webViewRef, dispatch]);

  const handleWebViewMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const parsed = JSON.parse(event.nativeEvent.data) as {
          audio?: string;
          word?: string;
          aya?: number | string;
          ready?: boolean;
        };
        if (parsed.ready) {
          setIsDocumentReady(true);
          return;
        }
        if (!parsed.audio || !parsed.word || parsed.aya === undefined) {
          return;
        }
        handleWordClick(parsed.audio, parsed.word, Number(parsed.aya));
      } catch {
        return;
      }
    },
    [handleWordClick],
  );

  return (
    <View>
      {downloadProgress > 0 && downloadProgress < 100 && (
        <Progress.Bar
          progress={downloadProgress / 100}
          width={null}
          height={3}
          borderRadius={4}
          color={COLORS.mutedOlive}
          unfilledColor={COLORS.lightCream}
          borderWidth={0}
          children={
            <AppText style={styles.progressText}>
              {Math.round(downloadProgress)}%
            </AppText>
          }
          style={{ width }}
        />
      )}
      <View style={[styles.pageParent, { width, flex: 1 }]}>
        {/* @ts-expect-error WebView ref typing mismatch in current @types */}
        <WebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html: htmlContent }}
          style={[
            styles.webview,
            { backgroundColor: isDarkMode ? COLORS.dark : COLORS.whiteGray },
          ]}
          onMessage={handleWebViewMessage}
          onLoadEnd={handleLoadEnd}
          setSupportMultipleWindows={false}
          androidLayerType="hardware"
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
        />
      </View>
    </View>
  );
};

export default QuranPage;
