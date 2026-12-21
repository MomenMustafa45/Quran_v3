import React from 'react';
import {
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';

type PressableFeedbackProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Slightly shrink while pressed (off for wide rows). */
  scale?: boolean;
};

/**
 * Pressable with short, cheap press feedback (opacity and a small scale),
 * done by the style callback so long lists stay smooth.
 */
const PressableFeedback = ({
  style,
  scale = true,
  ...rest
}: PressableFeedbackProps) => (
  <Pressable
    {...rest}
    style={({ pressed }) => [
      style,
      pressed && (scale ? styles.pressedScale : styles.pressed),
    ]}
  />
);

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  pressedScale: { opacity: 0.7, transform: [{ scale: 0.97 }] },
});

export default PressableFeedback;
