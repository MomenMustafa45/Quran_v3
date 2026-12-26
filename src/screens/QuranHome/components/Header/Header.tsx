import { View } from 'react-native';
import React, { useCallback, useState } from 'react';
import Toast from 'react-native-toast-message';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import { styles } from './styles';
import AppText from '../../../../components/AppText/AppText';
import AppIcon from '../../../../components/AppIcon/AppIcon';
import PressableFeedback from '../../../../components/PressableFeedback/PressableFeedback';
import DownloadActivityLine from '../../../../components/DownloadActivityLine/DownloadActivityLine';
import { QuranModalTypes } from '../../hooks/useQuranModals';
import useHeaderActions from '../../hooks/useHeaderActions';
import { useAppTheme } from '../../../../constants/theme';
import { getPageLocation } from '../../../../utils/pageLocation';
import { favorites, useIsFavoritePage } from '../../../../services/favorites';
import ReaderMenuSheet, {
  ReaderMenuAction,
} from '../ReaderMenu/ReaderMenuSheet';

const analytics = getAnalytics();

type HeaderProps = {
  showModal: (key: QuranModalTypes) => void;
  onOpenSettings: () => void;
  onOpenFavorites: () => void;
  onOpenKhatma: () => void;
  isLandscape: boolean;
};

/**
 * One slim row, so the page gets the screen:
 *  - right: where you are (surah, page, juz); each opens its index.
 *  - left: bookmark this page, search, and a menu for everything else.
 */
const Header = ({
  showModal,
  onOpenSettings,
  onOpenFavorites,
  onOpenKhatma,
  isLandscape,
}: HeaderProps) => {
  const theme = useAppTheme();
  const { soundType, changeSoundType, currentPage } = useHeaderActions();
  const { suraNames, juz } = getPageLocation(currentPage);
  const suraName = suraNames[0] ?? '';
  const isFavorite = useIsFavoritePage(currentPage);
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleFavorite = useCallback(() => {
    const added = favorites.toggle(currentPage);
    logEvent(analytics, added ? 'favorite_added' : 'favorite_removed', {
      page_number: currentPage,
    });
    Toast.show({
      type: added ? 'success' : 'info',
      position: 'bottom',
      visibilityTime: 1600,
      text1: added
        ? `أُضيفت صفحة ${currentPage} إلى المفضلة`
        : `أُزيلت صفحة ${currentPage} من المفضلة`,
    });
  }, [currentPage]);

  const onMenuAction = useCallback(
    (action: ReaderMenuAction) => {
      switch (action) {
        case 'favorites':
          return onOpenFavorites();
        case 'khatma':
          return onOpenKhatma();
        case 'settings':
          return onOpenSettings();
        case 'suras':
          return showModal(QuranModalTypes.Suras);
        case 'juz':
          return showModal(QuranModalTypes.Juz);
        case 'page':
          return showModal(QuranModalTypes.Page);
      }
    },
    [onOpenFavorites, onOpenKhatma, onOpenSettings, showModal],
  );

  const iconColor = theme.text;

  return (
    <View
      style={[
        styles.container,
        isLandscape && styles.containerLandscape,
        { backgroundColor: theme.header, borderBottomColor: theme.border },
      ]}
    >
      {/* Where you are */}
      <View style={styles.location}>
        <PressableFeedback
          onPress={() => showModal(QuranModalTypes.Suras)}
          accessibilityRole="button"
          accessibilityLabel={`سورة ${suraName}`}
          accessibilityHint="يفتح فهرس السور"
          hitSlop={{ top: 8, bottom: 8 }}
          style={styles.suraButton}
        >
          <AppText
            numberOfLines={1}
            style={[styles.suraName, { color: theme.text }]}
          >
            {suraName}
          </AppText>
          <AppIcon
            name="chevron-down"
            type="Ionicons"
            size={14}
            color={theme.mutedText}
          />
        </PressableFeedback>

        <PressableFeedback
          onPress={() => showModal(QuranModalTypes.Page)}
          accessibilityRole="button"
          accessibilityLabel={`صفحة ${currentPage}`}
          accessibilityHint="يفتح قائمة الصفحات"
          hitSlop={{ top: 8, bottom: 8 }}
          style={[styles.chip, { backgroundColor: theme.surfaceAlt }]}
        >
          <AppText
            numberOfLines={1}
            style={[styles.chipText, { color: theme.text }]}
          >
            صفحة {currentPage}
          </AppText>
        </PressableFeedback>

        {juz > 0 && (
          <PressableFeedback
            onPress={() => showModal(QuranModalTypes.Juz)}
            accessibilityRole="button"
            accessibilityLabel={`الجزء ${juz}`}
            accessibilityHint="يفتح قائمة الأجزاء"
            hitSlop={{ top: 8, bottom: 8 }}
            style={[styles.chip, { backgroundColor: theme.surfaceAlt }]}
          >
            <AppText
              numberOfLines={1}
              style={[styles.chipText, { color: theme.text }]}
            >
              جزء {juz}
            </AppText>
          </PressableFeedback>
        )}
      </View>

      {/* Actions */}
      <View style={styles.actions}>
        <HeaderIconButton
          icon={isFavorite ? 'bookmark' : 'bookmark-outline'}
          color={isFavorite ? theme.accent : iconColor}
          label={
            isFavorite ? 'إزالة الصفحة من المفضلة' : 'حفظ الصفحة في المفضلة'
          }
          selected={isFavorite}
          onPress={toggleFavorite}
        />
        <HeaderIconButton
          icon="magnify"
          color={iconColor}
          label="البحث في القرآن"
          onPress={() => showModal(QuranModalTypes.Search)}
        />
        <HeaderIconButton
          icon="dots-vertical"
          color={iconColor}
          label="القائمة"
          onPress={() => setMenuOpen(true)}
        />
      </View>

      <DownloadActivityLine />

      <ReaderMenuSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onAction={onMenuAction}
        soundType={soundType}
        onChangeSoundType={changeSoundType}
        currentPage={currentPage}
        suraName={suraName}
        juz={juz}
      />
    </View>
  );
};

const HeaderIconButton = ({
  icon,
  color,
  label,
  selected,
  onPress,
}: {
  icon: string;
  color: string;
  label: string;
  selected?: boolean;
  onPress: () => void;
}) => (
  <PressableFeedback
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={selected === undefined ? undefined : { selected }}
    hitSlop={4}
    style={styles.iconButton}
  >
    <AppIcon
      name={icon}
      type="MaterialCommunityIcons"
      size={24}
      color={color}
    />
  </PressableFeedback>
);

export default Header;
