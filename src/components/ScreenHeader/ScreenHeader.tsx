import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import AppText from '../AppText/AppText';
import AppIcon from '../AppIcon/AppIcon';
import { useAppTheme } from '../../constants/theme';
import {
  flexDirectionRow,
  fontSizes,
  paddings,
} from '../../constants/desingSystem';

type ScreenHeaderProps = {
  title: string;
  onBack: () => void;
};

const ICON_SIZE = 26;

/** Right-to-left screen header: back on the right, title centered. */
const ScreenHeader = ({ title, onBack }: ScreenHeaderProps) => {
  const theme = useAppTheme();
  return (
    <View style={[styles.container, { backgroundColor: theme.header }]}>
      <TouchableOpacity
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="رجوع"
        hitSlop={12}
        style={styles.side}
      >
        <AppIcon
          name="chevron-forward"
          type="Ionicons"
          size={ICON_SIZE}
          color={theme.text}
        />
      </TouchableOpacity>
      <AppText
        accessibilityRole="header"
        numberOfLines={1}
        style={[styles.title, { color: theme.text }]}
      >
        {title}
      </AppText>
      <View style={styles.side} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: flexDirectionRow,
    alignItems: 'center',
    paddingHorizontal: paddings.md,
    paddingVertical: paddings.sm,
    minHeight: 52,
  },
  side: {
    width: ICON_SIZE + paddings.sm,
    alignItems: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: fontSizes.xl,
  },
});

export default ScreenHeader;
