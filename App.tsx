import React, { useCallback, useEffect } from 'react';
import { View, StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from './src/lib/store';
import { AppNavigator } from './src/navigation/AppNavigator';
import { RecoveryCodeSheet } from './src/components/RecoveryCodeSheet';
import { StartProblem } from './src/components/StartProblem';
import { CustomAlertModal } from './src/components/ui/CustomAlertModal';
import { initDatabaseSchema } from './src/lib/db';
import { PaperTheme } from './src/styles/PaperTheme';
import { useFonts } from 'expo-font';
import { PublicSans_400Regular } from '@expo-google-fonts/public-sans/400Regular';
import { PublicSans_600SemiBold } from '@expo-google-fonts/public-sans/600SemiBold';
import { PublicSans_700Bold } from '@expo-google-fonts/public-sans/700Bold';
import { PublicSans_800ExtraBold } from '@expo-google-fonts/public-sans/800ExtraBold';
import { BrandLoader } from './src/components/ui/BrandLoader';
import { appStyles } from './src/styles/screens/app';
import { useFields } from './src/stores/useFields';

export default function App() {
  const isDark = useColorScheme() === 'dark';
  const styles = isDark ? appStyles.dark : appStyles.light;
  const [{ isDbReady, hasFailed }, { isDbReady: setIsDbReady, hasFailed: setHasFailed }] = useFields(() => ({
    isDbReady: false,
    hasFailed: false,
  }));
  const [fontsLoaded, fontError] = useFonts({
    PublicSans_400Regular,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
    PublicSans_800ExtraBold,
  });

  const bootstrap = useCallback(async () => {
    try {
      await initDatabaseSchema();
      setIsDbReady(true);
      setHasFailed(false);
    } catch (err) {
      console.error('[App] Failed to initialize SQLite schema:', err);
      setHasFailed(true);
    }
  }, [setHasFailed, setIsDbReady]);
  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  return (
    <SafeAreaProvider>
      {hasFailed ? (
        <PaperTheme>
          <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
          <StartProblem onRetry={bootstrap} />
          <CustomAlertModal />
        </PaperTheme>
      ) : !isDbReady || (!fontsLoaded && !fontError) ? ( // If the font cannot load, carry on with the phone's own
        <View style={styles.center}>
          <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
          <BrandLoader />
        </View>
      ) : (
        <AppProvider>
          <PaperTheme>
            <AppNavigator />
            <RecoveryCodeSheet />
            <CustomAlertModal />
          </PaperTheme>
        </AppProvider>
      )}
    </SafeAreaProvider>
  );
}
