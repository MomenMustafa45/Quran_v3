import { View } from 'react-native';
import React, { useCallback } from 'react';
import { QuranSuraType } from '../../../../database/types/quranSuras';
import { QuranJuzType } from '../../../../database/types/qraunJuz';
import { styles } from './styles';
import { useAppSelector } from '../../../../store/hooks/storeHooks';
import AppButton from '../../../../components/AppButton/AppButton';
import { QuranModalTypes } from '../../hooks/useQuranModals';
import { COLORS } from '../../../../constants/colors';
import { BUTTON_CONFIGS, HeaderBtnAction } from './utils/headerBtns';
import useHeaderActions from '../../hooks/useHeaderActions';
import LandScapeHeader from '../LandScapeHeader/LandScapeHeader';
import DownloadActivityLine from '../../../../components/DownloadActivityLine/DownloadActivityLine';

export const soundTypeWord = {
  page: 'صفحة',
  word: 'كلمة',
  ayah: 'ايه',
};

type HeaderProps = {
  suras: QuranSuraType[];
  juzs: QuranJuzType[];
  showModal: (key: QuranModalTypes) => void;
  onOpenSettings: () => void;
  isLandscape: boolean;
};

const Header = ({
  suras,
  juzs,
  showModal,
  onOpenSettings,
  isLandscape,
}: HeaderProps) => {
  const isDarkMode = useAppSelector(state => state.page.isDarkMode);
  const { juz, sura, soundType, switchSoundTypeHandler, currentPage } =
    useHeaderActions({
      suras,
      juzs,
    });

  const onPressBtnHandler = useCallback(
    (action: HeaderBtnAction) => {
      if (action.type === 'modal') {
        showModal(action.modal);
      } else if (action.type === 'settings') {
        onOpenSettings();
      } else {
        switchSoundTypeHandler();
      }
    },
    [showModal, onOpenSettings, switchSoundTypeHandler],
  );

  if (isLandscape)
    return (
      <LandScapeHeader
        currentJuz={juz?.juz_number || 0}
        currentPage={currentPage}
        sura={sura?.result?.name_arabic || ''}
        showModal={showModal}
      />
    );

  return (
    <View
      style={[
        styles.headerContainer,
        {
          backgroundColor: isDarkMode
            ? COLORS.calligraphyBlack
            : COLORS.backgroundBeige,
        },
      ]}
    >
      {/* right */}
      <View style={styles.btnsContainer}>
        {BUTTON_CONFIGS.map(btn => (
          <AppButton
            key={btn.id}
            iconName={btn.iconName}
            iconType={btn.iconType}
            title={btn.getTitle({ currentPage, juz, soundType, sura })}
            onPress={() => onPressBtnHandler(btn.action)}
            style={{
              backgroundColor: isDarkMode ? COLORS.dark : COLORS.mutedOlive,
            }}
          />
        ))}
      </View>
      <DownloadActivityLine />
    </View>
  );
};

export default Header;
