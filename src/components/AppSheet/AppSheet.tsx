import React, { ReactNode, useEffect, useMemo } from 'react';
import {
  Modal,
  ModalProps,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useAppTheme } from '../../constants/theme';
import { RADIUS, SPACE } from '../../constants/uiTokens';

export type AppSheetProps = {
  /** The modal is mounted (stays true while the closing animation runs). */
  visible: boolean;
  /** Animated state: true slides in, false slides out then calls onClosed. */
  open: boolean;
  /** Changing it replays the opening animation for new content. */
  contentKey?: string | number;
  /** Backdrop tap, swipe down, Android back. */
  onRequestClose: () => void;
  onClosed: () => void;
  /** Draggable top part (the swipe-down area). */
  header?: ReactNode;
  /** Scrolls when it does not fit. */
  children?: ReactNode;
  /** Always visible at the bottom: the buttons. */
  footer?: ReactNode;
};

// iOS presents modals in portrait only unless told otherwise.
const ORIENTATIONS: ModalProps['supportedOrientations'] = [
  'portrait',
  'portrait-upside-down',
  'landscape',
  'landscape-left',
  'landscape-right',
];

/** Wider than this, or in landscape: the sheet keeps a max width. */
const WIDE_MIN_WIDTH = 600;
const CARD_MAX_WIDTH = 520;
const DISMISS_DISTANCE = 90;
const DISMISS_VELOCITY = 800;

/**
 * Modern bottom sheet: rounded top, grab handle, dimmed backdrop, slides up
 * from the bottom, swipe down / backdrop tap / Android back to close, safe
 * areas, and reduce motion (fade only). On tablets and in landscape it stays
 * a bottom sheet, limited to a max width and centered horizontally; the body
 * scrolls when long.
 */
const AppSheet = ({ visible, contentKey, ...frame }: AppSheetProps) => (
  <Modal
    visible={visible}
    transparent
    animationType="none"
    statusBarTranslucent
    navigationBarTranslucent
    supportedOrientations={ORIENTATIONS}
    onRequestClose={frame.onRequestClose}
  >
    {/*
      The modal is its own window drawn under the status and navigation
      bars, so it measures its own insets: the app's provider reports the
      main window, whose bottom inset is 0 above the Android navigation bar.
      Gestures inside a Modal also need their own root on Android.
    */}
    <SafeAreaProvider>
      <GestureHandlerRootView style={styles.fill}>
        <SheetFrame key={contentKey} {...frame} />
      </GestureHandlerRootView>
    </SafeAreaProvider>
  </Modal>
);

const SheetFrame = ({
  open,
  onRequestClose,
  onClosed,
  header,
  children,
  footer,
}: Omit<AppSheetProps, 'visible' | 'contentKey'>) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const wide = width >= WIDE_MIN_WIDTH || width > height;

  const progress = useSharedValue(0);
  const drag = useSharedValue(0);
  const cardHeight = useSharedValue(height);

  useEffect(() => {
    if (open) {
      progress.value = withTiming(1, {
        duration: reduceMotion ? 120 : 280,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      progress.value = withTiming(
        0,
        {
          duration: reduceMotion ? 100 : 200,
          easing: Easing.in(Easing.cubic),
        },
        finished => {
          if (finished) scheduleOnRN(onClosed);
        },
      );
    }
    // onClosed is stable for the life of a sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reduceMotion]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(10)
        .failOffsetX([-24, 24])
        .onUpdate(event => {
          drag.value = Math.max(0, event.translationY);
        })
        .onEnd(event => {
          if (
            event.translationY > DISMISS_DISTANCE ||
            event.velocityY > DISMISS_VELOCITY
          ) {
            scheduleOnRN(onRequestClose);
          } else {
            drag.value = withSpring(0, { damping: 22, stiffness: 240 });
          }
        }),
    [drag, onRequestClose],
  );

  const backdropStyle = useAnimatedStyle(() => ({
    opacity:
      progress.value *
      interpolate(drag.value, [0, cardHeight.value], [1, 0.4], 'clamp'),
  }));

  const cardStyle = useAnimatedStyle(() => {
    const slide = reduceMotion
      ? 0
      : (1 - progress.value) * (cardHeight.value + 40);
    return {
      opacity: reduceMotion ? progress.value : 1,
      transform: [{ translateY: slide + drag.value }],
    };
  });

  const side = Math.max(insets.left, insets.right);
  const containerPadding = {
    paddingTop: insets.top + SPACE.lg,
    paddingHorizontal: side,
  };

  return (
    <View style={styles.fill}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: theme.backdrop },
          backdropStyle,
        ]}
      >
        <Pressable
          style={styles.fill}
          onPress={onRequestClose}
          accessible={false}
          importantForAccessibility="no"
        />
      </Animated.View>

      <View
        pointerEvents="box-none"
        style={[styles.fill, styles.bottomContainer, containerPadding]}
      >
        <Animated.View
          accessibilityViewIsModal
          onLayout={event => {
            cardHeight.value = event.nativeEvent.layout.height;
          }}
          style={[
            styles.card,
            styles.cardBottom,
            wide && styles.cardWide,
            {
              backgroundColor: theme.surface,
              paddingBottom: insets.bottom + SPACE.lg,
            },
            cardStyle,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={styles.dragArea}>
              <View style={styles.handleSlot}>
                <View
                  style={[styles.handle, { backgroundColor: theme.border }]}
                />
              </View>
              {header}
            </View>
          </GestureDetector>
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            bounces={false}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bottomContainer: { justifyContent: 'flex-end', alignItems: 'center' },
  card: { maxHeight: '100%', overflow: 'hidden' },
  cardBottom: {
    width: '100%',
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
  },
  cardWide: { maxWidth: CARD_MAX_WIDTH },
  dragArea: { paddingBottom: SPACE.sm },
  handleSlot: {
    height: SPACE.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: { width: 40, height: 5, borderRadius: 3 },
  body: { flexShrink: 1 },
  bodyContent: {
    paddingHorizontal: SPACE.xl,
    paddingTop: SPACE.sm,
    rowGap: SPACE.lg,
  },
  footer: {
    paddingHorizontal: SPACE.xl,
    paddingTop: SPACE.lg,
    rowGap: SPACE.sm + 2,
  },
});

export default AppSheet;
