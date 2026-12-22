import React, { useEffect, useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import AppText from '../AppText/AppText';
import PressableFeedback from '../PressableFeedback/PressableFeedback';
import { useAppTheme } from '../../constants/theme';
import { flexDirectionRow } from '../../constants/desingSystem';
import { HIT, RADIUS, TYPE } from '../../constants/uiTokens';

type SegmentedControlProps<T extends string> = {
  segments: ReadonlyArray<{ key: T; label: string }>;
  value: T;
  onChange: (key: T) => void;
  /** Track color; defaults to the surface color (for use on a screen). */
  background?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

const INSET = 3;

/** Tabs with a selection pill that slides (no slide with reduce motion). */
function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  background,
  style,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const theme = useAppTheme();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    segments.findIndex(segment => segment.key === value),
  );
  const segmentWidth = width > 0 ? (width - INSET * 2) / segments.length : 0;
  const offset = useSharedValue(0);

  useEffect(() => {
    // First segment sits on the right; later ones are further left.
    const target = -index * segmentWidth;
    offset.value =
      reduceMotion || segmentWidth === 0
        ? target
        : withTiming(target, {
            duration: 220,
            easing: Easing.out(Easing.cubic),
          });
  }, [index, segmentWidth, reduceMotion, offset]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[
        styles.segmented,
        { backgroundColor: background ?? theme.surface },
        style,
      ]}
    >
      {segmentWidth > 0 && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.indicatorTrack]}
        >
          <Animated.View
            style={[
              styles.indicator,
              { width: segmentWidth, backgroundColor: theme.accent },
              indicatorStyle,
            ]}
          />
        </View>
      )}
      {segments.map(segment => {
        const selected = segment.key === value;
        return (
          <PressableFeedback
            key={segment.key}
            scale={false}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(segment.key)}
            style={styles.segment}
          >
            <AppText
              style={[
                styles.label,
                { color: selected ? theme.onAccent : theme.text },
              ]}
            >
              {segment.label}
            </AppText>
          </PressableFeedback>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segmented: {
    flexDirection: flexDirectionRow,
    borderRadius: RADIUS.md,
    padding: INSET,
    minHeight: HIT,
  },
  indicatorTrack: {
    flexDirection: flexDirectionRow,
    padding: INSET,
  },
  indicator: { height: '100%', borderRadius: RADIUS.md - INSET },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: HIT - INSET * 2,
  },
  label: { fontSize: TYPE.body },
});

export default SegmentedControl;
