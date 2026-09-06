import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, SafeAreaView, StatusBar } from 'react-native';
import { AppProvider } from './src/lib/store';
import { AppNavigator } from './src/navigation/AppNavigator';
import { CustomAlertModal } from './src/components/ui/CustomAlertModal';
import { initDatabaseSchema } from './src/lib/db';

export default function App() {
  const [isDbReady, setIsDbReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  if (errorMsg) {
    return (
      <SafeAreaView style={styles.center}>
        <StatusBar barStyle="dark-content" />
        <Text style={styles.errorTitle}>Database Initialization Failed</Text>
        <Text style={styles.errorSub}>{errorMsg}</Text>
      </SafeAreaView>
    );
  }

  if (!isDbReady) {
    return (
      <SafeAreaView style={styles.center}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color="#156DFF" />
        <Text style={styles.loadingText}>Initializing OptiStore Local SQLite...</Text>
        <Text style={styles.loadingSub}>Configuring WAL Mode & Database Schemas</Text>
      </SafeAreaView>
    );
  }

  return (
    <AppProvider>
      <AppNavigator />
      <CustomAlertModal />
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  loadingSub: {
    marginTop: 6,
    fontSize: 12,
    color: '#94A3B8',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#EF4444',
    marginBottom: 8,
  },
  errorSub: {
    fontSize: 13,
    color: '#CBD5E1',
    textAlign: 'center',
  },
});
