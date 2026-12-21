import React from 'react';
import {
  StyleProp,
  StyleSheet,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../../constants/theme';
import { RADIUS, SPACE, cardElevation } from '../../constants/uiTokens';

type SurfaceCardProps = ViewProps & {
  style?: StyleProp<ViewStyle>;
  /** Remove the inner padding (rows that pad themselves). */
  flush?: boolean;
};

/** The one card style of the app screens: soft surface, no border. */
const SurfaceCard = ({ style, flush, ...rest }: SurfaceCardProps) => {
  const theme = useAppTheme();
  return (
    <View
      {...rest}
      style={[
        styles.card,
        !flush && styles.padded,
        { backgroundColor: theme.surface },
        cardElevation(theme),
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.lg },
  padded: { padding: SPACE.lg },
});

export default SurfaceCard;
