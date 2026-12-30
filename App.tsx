import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet, SafeAreaView, StatusBar } from 'react-native';
import { Text } from './src/components/ui/Text';
import { AppProvider } from './src/lib/store';
import { AppNavigator } from './src/navigation/AppNavigator';
import { CustomAlertModal } from './src/components/ui/CustomAlertModal';
import { initDatabaseSchema } from './src/lib/db';
import { darkColors } from './src/styles/global';
import { PaperTheme } from './src/styles/PaperTheme';
import { useFonts } from 'expo-font';
import { PublicSans_400Regular } from '@expo-google-fonts/public-sans/400Regular';
import { PublicSans_600SemiBold } from '@expo-google-fonts/public-sans/600SemiBold';
import { PublicSans_700Bold } from '@expo-google-fonts/public-sans/700Bold';
import { PublicSans_800ExtraBold } from '@expo-google-fonts/public-sans/800ExtraBold';

export default function App() {
  const [isDbReady, setIsDbReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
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
  }, []);

  // If the font cannot load, carry on with the phone's own font
  if (!fontsLoaded && !fontError) return <View style={styles.center} />;

  if (errorMsg) {
    return (
      <SafeAreaView style={styles.center}>
        <StatusBar barStyle="light-content" />
        <Text style={styles.errorTitle}>Could not open your store data</Text>
        <Text style={styles.errorSub}>{errorMsg}</Text>
      </SafeAreaView>
    );
  }

  if (!isDbReady) {
    return (
      <SafeAreaView style={styles.center}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator size="large" color={darkColors.primary} />
        <Text style={styles.loadingText}>Opening your store...</Text>
        <Text style={styles.loadingSub}>This only takes a moment</Text>
      </SafeAreaView>
    );
  }

  return (
    <AppProvider>
      <PaperTheme>
        <AppNavigator />
        <CustomAlertModal />
      </PaperTheme>
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: darkColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '700',
    color: darkColors.text,
  },
  loadingSub: {
    marginTop: 6,
    fontSize: 12,
    color: darkColors.textSecondary,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: darkColors.danger,
    marginBottom: 8,
  },
  errorSub: {
    fontSize: 13,
    color: darkColors.textSecondary,
    textAlign: 'center',
  },
});
