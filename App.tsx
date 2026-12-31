import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
} from 'react-native';
import AppContainer from './src/navigation';
import Toast from 'react-native-toast-message';
import { Provider } from 'react-redux';
import { store } from './src/store/store';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useEffect } from 'react';
import { initReviewPrompt } from './src/utils/reviewPrompt';
import { useAppTheme } from './src/constants/theme';
import useDayNightClock from './src/hooks/useDayNightClock';

/**
 * The status bar follows the app's own theme (not the phone's), and the
 * area behind it takes the header color so it reads as part of the header.
 * The bottom inset takes the screen background.
 */
function AppShell() {
  const theme = useAppTheme();
  useDayNightClock();

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: theme.header }]}
    >
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <SafeAreaView
        edges={['bottom']}
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <AppContainer />
          <Toast />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaView>
  );
}

function App() {
  useEffect(() => {
    initReviewPrompt();
  }, []);

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <Provider store={store}>
          <AppShell />
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default App;
