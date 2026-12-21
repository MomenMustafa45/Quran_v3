import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { flexDirectionRow } from '../../constants/desingSystem';
import { RADIUS } from '../../constants/uiTokens';

type ProgressBarProps = {
  /** 0..1 */
  value: number;
  color: string;
  track: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
};

/** Thin bar that fills from the right, as Arabic reads. */
const ProgressBar = ({
  value,
  color,
  track,
  height = 6,
  style,
}: ProgressBarProps) => {
  const percent = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View
      style={[styles.track, { height, backgroundColor: track }, style]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <View
        style={[styles.fill, { width: `${percent}%`, backgroundColor: color }]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    flexDirection: flexDirectionRow,
    overflow: 'hidden',
    borderRadius: RADIUS.pill,
  },
  fill: { height: '100%', borderRadius: RADIUS.pill },
});

export default React.memo(ProgressBar);
