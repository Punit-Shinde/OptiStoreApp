import React, { useEffect } from 'react';
import { View, StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Text } from './src/components/ui/Text';
import { AppProvider } from './src/lib/store';
import { AppNavigator } from './src/navigation/AppNavigator';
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
import { typed, useFields } from './src/stores/useFields';

export default function App() {
  const isDark = useColorScheme() === 'dark';
  const styles = isDark ? appStyles.dark : appStyles.light;
  const [{ isDbReady, errorMsg }, { isDbReady: setIsDbReady, errorMsg: setErrorMsg }] = useFields(() => ({
    isDbReady: false,
    errorMsg: typed<string | null>(null),
  }));
  const [fontsLoaded, fontError] = useFonts({
    PublicSans_400Regular,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
    PublicSans_800ExtraBold,
  });

  useEffect(() => {
    let isMounted = true;
    async function bootstrap() {
      try {
        await initDatabaseSchema();
        if (isMounted) setIsDbReady(true);
      } catch (err: any) {
        console.error('[App] Failed to initialize SQLite schema:', err);
        if (isMounted) setErrorMsg(err?.message || 'Database initialization error');
      }
    }
    bootstrap();
    return () => {
      isMounted = false;
    };
  }, [setErrorMsg, setIsDbReady]);

  return (
    <SafeAreaProvider>
      {errorMsg ? (
        <SafeAreaView style={styles.center}>
          <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
          <Text style={styles.errorTitle}>Could not open your store data</Text>
          <Text style={styles.errorSub}>{errorMsg}</Text>
        </SafeAreaView>
      ) : !isDbReady || (!fontsLoaded && !fontError) ? ( // If the font cannot load, carry on with the phone's own
        <View style={styles.center}>
          <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
          <BrandLoader />
        </View>
      ) : (
        <AppProvider>
          <PaperTheme>
            <AppNavigator />
            <CustomAlertModal />
          </PaperTheme>
        </AppProvider>
      )}
    </SafeAreaProvider>
  );
}
