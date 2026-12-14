import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import AppText from '../../../components/AppText/AppText';
import PressableFeedback from '../../../components/PressableFeedback/PressableFeedback';
import { useAppTheme } from '../../../constants/theme';
import { styles } from '../styles';

type SegmentedControlProps<T extends string> = {
  segments: ReadonlyArray<{ key: T; label: string }>;
  value: T;
  onChange: (key: T) => void;
};

const INSET = 3;

/** Tabs with a selection pill that slides (no slide with reduce motion). */
function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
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
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[styles.segmented, { backgroundColor: theme.surface }]}
    >
      {segmentWidth > 0 && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.segmentIndicatorTrack]}
        >
          <Animated.View
            style={[
              styles.segmentIndicator,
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
                styles.body,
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

export default SegmentedControl;
