import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useDownloadSelector } from '../../services/downloads/hooks';
import { useAppTheme } from '../../constants/theme';

const STEPS = 50; // re-render at most every 2% of progress

/**
 * The only sign of downloads on the reading screen: a 2px line along the
 * bottom edge of the header. Absolutely positioned (takes no layout space),
 * no text, fades out when nothing is downloading. Only this component
 * subscribes to download progress, so the page never re-renders for it.
 */
const DownloadActivityLine = () => {
  const theme = useAppTheme();
  const step = useDownloadSelector(s =>
    s.status === 'running' && s.hasWork
      ? 1 + Math.round(s.progress * STEPS)
      : 0,
  );
  const active = step > 0;
  const progress = active ? (step - 1) / STEPS : 1;

  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: active ? 0.9 : 0,
      duration: active ? 300 : 900,
      useNativeDriver: true,
    }).start();
  }, [active, opacity]);

  useEffect(() => {
    Animated.timing(scale, {
      toValue: progress,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, [progress, scale]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.line,
        {
          backgroundColor: theme.accent,
          opacity,
          transform: [{ scaleX: scale }],
        },
      ]}
    />
  );
};

const styles = StyleSheet.create({
  line: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    // Fills from the right, as Arabic reads.
    transformOrigin: 'right',
  },
});

export default React.memo(DownloadActivityLine);
