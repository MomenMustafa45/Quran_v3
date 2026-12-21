import React from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import AppIcon from '../../../components/AppIcon/AppIcon';
import PressableFeedback from '../../../components/PressableFeedback/PressableFeedback';
import { useAppTheme } from '../../../constants/theme';
import { cardElevation } from '../../../constants/uiTokens';
import { styles } from '../styles';

type SearchFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  onFocusChange?: (focused: boolean) => void;
};

/** Pinned outside the lists, so typing never loses focus. */
const SearchField = ({
  value,
  onChangeText,
  placeholder,
  onFocusChange,
}: SearchFieldProps) => {
  const theme = useAppTheme();
  return (
    <View
      style={[
        styles.search,
        { backgroundColor: theme.surface },
        cardElevation(theme),
      ]}
    >
      <AppIcon
        name="magnify"
        type="MaterialCommunityIcons"
        size={22}
        color={theme.mutedText}
      />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.mutedText}
        accessibilityLabel="بحث"
        accessibilityHint={placeholder}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        spellCheck={false}
        onSubmitEditing={Keyboard.dismiss}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        selectionColor={theme.accent}
        style={[styles.searchInput, { color: theme.text }]}
      />
      {value.length > 0 && (
        <PressableFeedback
          accessibilityRole="button"
          accessibilityLabel="مسح البحث"
          hitSlop={4}
          onPress={() => onChangeText('')}
          style={styles.searchClear}
        >
          <AppIcon
            name="close-circle"
            type="MaterialCommunityIcons"
            size={20}
            color={theme.mutedText}
          />
        </PressableFeedback>
      )}
    </View>
  );
};

export default React.memo(SearchField);
