import React, { useEffect, useRef } from 'react';
import {
  View,
  Image,
  Keyboard,
  TouchableOpacity,
  StatusBar,
  BackHandler,
  Platform,
  Modal as RNModal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/ui/Text';
import { BrandLoader } from '../components/ui/BrandLoader';
import { useAppStore, type PrimaryTab } from '../lib/store';
import { beginTour, endTour, isFirstDayDue } from '../lib/tourProgress';
import { runningTour, stopTour, type TourId } from '../lib/tours';
import { tourRef } from '../lib/tourTargets';
import { computed } from '../styles/global';
import { HomeScreen, type HomeAction } from '../screens/HomeScreen';
import { POSScreen } from '../screens/POSScreen';
import { InventoryScreen } from '../screens/Inventory';
import { KhataScreen } from '../screens/KhataScreen';
import { AccountingScreen } from '../screens/Accounting';
import { CashRegisterScreen } from '../screens/CashRegister';
import { PayrollScreen } from '../screens/Payroll';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { AccountScreen, pageBefore, type AccountPage } from '../screens/account/AccountScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { SetupScreen } from '../screens/setup/SetupScreen';
import { Modal } from '../components/ui/Modal';
import { Avatar } from '../components/ui/Avatar';
import { IconifyIcon, type IconifyName } from '../components/ui/IconifyIcon';
import { AlertsPanel } from '../components/AlertsPanel';
import { PageTour } from '../components/PageTour';
import { FanMenu } from '../components/FanMenu';
import { AssistantChat } from '../components/AssistantChat';
import { StartProblem } from '../components/StartProblem';
import { ScanReviewScreen } from '../screens/ScanReviewScreen';
import type { ScanResult } from '../lib/scannerEngine';
import { HubSearchPanel } from '../components/HubSearchPanel';
import { getShiftedDays } from '../devTools/clock';
import { getConfigValue, getDatabase, setConfigValue } from '../lib/db';
import { checkBackupHealth, type BackupHealthResult } from '../lib/watchdog';
import { BACKUP_EVERY_MS } from '../lib/storeAlerts';
import { confirmLogout } from '../lib/confirmLogout';
import { usePhoneAlerts } from '../lib/usePhoneAlerts';
import { useKeyboardHeight } from '../lib/useKeyboardHeight';
import { useStyles } from '../styles/useStyles';
import { appNavigatorStyles as styles } from '../styles/screens/appNavigator';
import { useStore } from 'zustand';
import { sessionResource } from '../stores/resource';
import { useRead } from '../stores/useResource';
import { typed, useFields } from '../stores/useFields';

/** Until it is known, no backup alert is shown */
const BACKUP_OK: BackupHealthResult = { isHealthy: true, lastBackupTime: null, hoursElapsed: 0 };
const backupHealthStore = sessionResource<BackupHealthResult>();
const refreshBackupHealth = () => backupHealthStore.run(async () => checkBackupHealth(await getDatabase()));

export const AppNavigator: React.FC = () => {
  const {
    colors,
    businessProfile,
    isLoaded,
    openStore,
    startFailed,
    products,
    invoices,
    isAuthenticated,
    needsSetup,
    phoneAlertsOn,
    userSession,
    logout,
    activeTab,
    setActiveTab,
    featureFlags,
    language,
    t,
  } = useAppStore(
    'colors',
    'businessProfile',
    'isLoaded',
    'openStore',
    'startFailed',
    'products',
    'invoices',
    'isAuthenticated',
    'needsSetup',
    'phoneAlertsOn',
    'userSession',
    'logout',
    'activeTab',
    'setActiveTab',
    'featureFlags',
    'language',
    't',
  );
  const { s } = useStyles();
  const insets = useSafeAreaInsets();

  const [
    { startWith, billToOpen, alertsVisible, accountPage },
    {
      startWith: setStartWith,
      billToOpen: setBillToOpen,
      alertsVisible: setAlertsVisible,
      accountPage: setAccountPage,
    },
  ] = useFields(() => ({
    // Core Navigation State (Phase 2 Spec)
    // What a Home button asked the next screen to open
    startWith: typed<'add-product' | 'scan-bill' | 'invoices' | null>(null),
    // The bill that Past Bills should open
    billToOpen: typed<string | null>(null),
    alertsVisible: false,
    accountPage: typed<AccountPage | null>(null),
  }));

  const [
    { assistantVisible, spokenQuestion, billToReview, snoozed },
    {
      assistantVisible: setAssistantVisible,
      spokenQuestion: setSpokenQuestion,
      billToReview: setBillToReview,
      snoozed: setSnoozed,
    },
  ] = useFields(() => ({
    assistantVisible: false,
    spokenQuestion: '',
    billToReview: typed<ScanResult | null>(null),
    // Alerts hidden by the user: a low stock item stays hidden until its stock changes
    snoozed: typed<{ backupUntil: number; items: Record<string, number> }>({
      backupUntil: 0,
      items: {},
    }),
  }));
  const updateSnoozed = (next: typeof snoozed) => {
    setSnoozed(next);
    setConfigValue('snoozed_alerts', JSON.stringify(next)).catch((err) =>
      console.warn('[AppNavigator] Could not save snoozed alerts:', err),
    );
  };

  const [{ menuOpen, replays }, { menuOpen: setMenuOpen, replays: setReplays }] = useFields(() => ({
    menuOpen: false,
    /** Goes up with each tour from Help, so the page behind it starts afresh and shows its buttons */
    replays: 0,
  }));
  const keyboardHeight = useKeyboardHeight();
  const tour = useStore(runningTour, (state) => state.tour);
  const tourIndex = useStore(runningTour, (state) => state.index);

  useEffect(() => {
    if (!isLoaded || !isAuthenticated) return;
    (async () => {
      try {
        const saved = await getConfigValue('snoozed_alerts');
        if (saved) setSnoozed(JSON.parse(saved));
      } catch (err) {
        console.warn('[AppNavigator] Could not load alert settings:', err);
      }
    })();
  }, [isLoaded, isAuthenticated, setSnoozed]);

  useEffect(() => {
    if (!isLoaded || !isAuthenticated || needsSetup) return;
    let isCurrent = true;
    isFirstDayDue(invoices.length)
      .then((isDue) => {
        if (isDue && isCurrent) return beginTour('firstDay', featureFlags, () => isCurrent);
      })
      .catch((err) => console.warn('[AppNavigator] Could not start the First Day tour:', err));
    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only offered when the app opens or the setup ends
  }, [isLoaded, isAuthenticated, needsSetup]);

  const [
    { hubSearchActive, hubSearchQuery },
    { hubSearchActive: setHubSearchActive, hubSearchQuery: setHubSearchQuery },
  ] = useFields(() => ({
    // Search state
    hubSearchActive: false,
    hubSearchQuery: '',
  }));
  const closeSearch = () => {
    setHubSearchActive(false);
    setHubSearchQuery('');
  };

  // The page and the window that the tour's step is about
  const tourWindow = useRef<'search' | 'assistant' | undefined>(undefined);
  useEffect(() => {
    const step = tour?.steps[tourIndex];
    const wanted = step?.window;
    if (step?.tab) setActiveTab(step.tab);
    const show = {
      search: (on: boolean) => (on ? setHubSearchActive(true) : closeSearch()),
      assistant: (on: boolean) => {
        setSpokenQuestion('');
        setAssistantVisible(on);
      },
    };
    const isOpen = { search: hubSearchActive, assistant: assistantVisible };
    const toClose = (['search', 'assistant'] as const).filter(
      // At the end, a window that was open before the tour stays
      (name) => name !== wanted && isOpen[name] && (tour || tourWindow.current === name),
    );
    toClose.forEach((name) => show[name](false));
    if (!wanted) {
      tourWindow.current = undefined;
      return;
    }
    if (isOpen[wanted]) return;
    tourWindow.current = wanted;
    // iOS cannot open one modal while another is still closing
    const timer = setTimeout(() => show[wanted](true), toClose.length && Platform.OS === 'ios' ? 400 : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each step
  }, [tour, tourIndex]);

  // Backup Watchdog State (Phase 6 Spec)
  const backupHealth = useStore(backupHealthStore, (state) => state.data) ?? BACKUP_OK;
  useRead(refreshBackupHealth, activeTab);

  // The next login starts on Home, not on the account page
  useEffect(() => {
    if (isAuthenticated) return;
    stopTour();
    setAccountPage(null);
    setMenuOpen(false);
    setActiveTab('Home');
  }, [isAuthenticated, setAccountPage, setActiveTab, setMenuOpen]);

  // Safety fallback: redirect disabled tabs to Home
  useEffect(() => {
    if (activeTab === 'Register' && !featureFlags.enableCashRegister) {
      setActiveTab('Home');
    }
    if (activeTab === 'Khata' && !featureFlags.enableKhataCRM) {
      setActiveTab('Home');
    }
    if (activeTab === 'Payroll' && !featureFlags.enableStaffPayroll) {
      setActiveTab('Home');
    }
  }, [featureFlags, activeTab, setActiveTab]);

  // Alerts Calculation (low-stock, pending invoices & backup watchdog)
  const lowStockItems = products.filter(
    (p) => p.stockQuantity <= p.reorderLevel && snoozed.items[p.id] !== p.stockQuantity,
  );
  // Forget a dismissed alert once the stock moves, so the item can warn again
  useEffect(() => {
    const kept = Object.entries(snoozed.items).filter(([id, qty]) => {
      const product = products.find((p) => p.id === id);
      return !product || product.stockQuantity === qty;
    });
    if (kept.length < Object.keys(snoozed.items).length) {
      updateSnoozed({ ...snoozed, items: Object.fromEntries(kept) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- updateSnoozed only wraps a state setter
  }, [products, snoozed]);

  const showBackupAlert = !backupHealth.isHealthy && Date.now() >= snoozed.backupUntil;
  const pendingInvoices = invoices.filter((i) => i.status === 'Pending');
  const alertsCount = lowStockItems.length + pendingInvoices.length + (showBackupAlert ? 1 : 0);

  // The same alerts in the phone's status bar and on the app icon
  const isSnoozed = !backupHealth.isHealthy && !showBackupAlert;
  usePhoneAlerts({
    language,
    on: !isLoaded || startFailed || (isAuthenticated && phoneAlertsOn),
    wait: !isLoaded || startFailed || needsSetup || !!tour,
    lowStock: lowStockItems.map((p) => p.name),
    pendingBills: pendingInvoices.length,
    backupOverdue: showBackupAlert,
    backupDueAt: isSnoozed
      ? snoozed.backupUntil
      : backupHealth.isHealthy && backupHealth.lastBackupTime
        ? backupHealth.lastBackupTime + BACKUP_EVERY_MS
        : null,
    onOpen: () => {
      endTour();
      closeSearch();
      setMenuOpen(false);
      setAssistantVisible(false);
      setAlertsVisible(true);
    },
  });

  // Search Navigation Handlers
  const handleNavigateTab = (tab: PrimaryTab) => {
    setHubSearchActive(false);
    setHubSearchQuery('');
    setStartWith(null);
    setAccountPage(null);
    setActiveTab(tab);
  };

  const openAccount = (page: AccountPage) => {
    setHubSearchActive(false);
    setHubSearchQuery('');
    setAccountPage(page);
  };

  // Hardware Android Back Button Handler
  useEffect(() => {
    // The setup after sign up has its own steps to go back through
    if (needsSetup) return;
    const onBackPress = () => {
      if (tour) {
        endTour();
        return true;
      }
      if (menuOpen) {
        setMenuOpen(false);
        return true;
      }
      if (assistantVisible) {
        setAssistantVisible(false);
        return true;
      }
      if (hubSearchActive) {
        setHubSearchActive(false);
        setHubSearchQuery('');
        return true;
      }
      if (alertsVisible) {
        setAlertsVisible(false);
        return true;
      }
      if (accountPage) {
        setAccountPage(pageBefore(accountPage));
        return true;
      }
      if (activeTab !== 'Home') {
        setActiveTab('Home');
        return true;
      }
      return false; // Let OS exit app
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the rest only sets state
  }, [needsSetup, tour, menuOpen, assistantVisible, hubSearchActive, alertsVisible, accountPage, activeTab]);

  if (!isLoaded) {
    return (
      <View style={[styles.loadingContainer, s.fillCanvas]}>
        <BrandLoader />
      </View>
    );
  }

  if (startFailed) {
    return <StartProblem onRetry={openStore} />;
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  if (needsSetup) {
    return <SetupScreen />;
  }

  const startTourFromHelp = (id: TourId) => {
    Keyboard.dismiss();
    setMenuOpen(false);
    setStartWith(null);
    setAccountPage(null);
    setReplays((count) => count + 1);
    void beginTour(id, featureFlags);
  };
  // For a screen reader, which could otherwise still press what is behind the tour
  const behindTour = tour ? 'no-hide-descendants' : 'auto';

  const openTab = (tab: PrimaryTab, start: typeof startWith = null) => {
    setStartWith(start);
    setActiveTab(tab);
  };
  const openBill = (id: string) => {
    setBillToOpen(id);
    openTab('POS', 'invoices');
  };
  const handleHomeAction = (action: HomeAction) => {
    if (action === 'alerts') return setAlertsVisible(true);
    if (action === 'new-bill') return openTab('POS');
    if (action === 'invoices') return openTab('POS', 'invoices');
    if (action === 'register') return openTab('Register');
    if (action === 'khata' || action === 'receive-payment') return openTab('Khata');
    openTab('Inventory', action);
  };

  // In order of use: the menu puts the first ones on its inner ring
  const pages: { tab: PrimaryTab; label: string; icon: IconifyName; isOn?: boolean }[] = [
    { tab: 'Home', label: t.navigation.home, icon: 'lucide:home' },
    { tab: 'POS', label: t.navigation.pos, icon: 'lucide:shopping-bag' },
    { tab: 'Inventory', label: t.navigation.inventory, icon: 'lucide:box' },
    { tab: 'Khata', label: t.navigation.khata, icon: 'lucide:users', isOn: featureFlags.enableKhataCRM },
    { tab: 'Register', label: t.navigation.register, icon: 'lucide:wallet', isOn: featureFlags.enableCashRegister },
    { tab: 'Payroll', label: t.navigation.staff, icon: 'lucide:user', isOn: featureFlags.enableStaffPayroll },
    { tab: 'Accounting', label: t.navigation.accounts, icon: 'lucide:calculator' },
    { tab: 'Analytics', label: t.navigation.reports, icon: 'lucide:bar-chart-2' },
  ];
  const menuItems = pages
    .filter((page) => page.isOn !== false)
    .map(({ tab, label, icon }) => ({
      id: tab,
      // Hinglish names carry the English word in brackets, which does not fit here
      label: label.replace(/ \(.*/, ''),
      icon,
      active: tab === activeTab,
      onPress: () => openTab(tab),
    }));
  const cornerBottom = Math.max(insets.bottom, 4) + 12;

  // Render Primary Tab Viewport
  const renderPrimaryContent = () => {
    switch (activeTab) {
      case 'Home':
        return (
          <HomeScreen
            lowStockCount={lowStockItems.length}
            pendingCount={pendingInvoices.length}
            backupOverdue={showBackupAlert}
            onAction={handleHomeAction}
            onOpenBill={openBill}
          />
        );
      case 'POS':
        return (
          <POSScreen
            startOn={startWith === 'invoices' ? 'invoices' : undefined}
            onStarted={() => setStartWith(null)}
            openBillId={billToOpen}
            onBillOpened={() => setBillToOpen(null)}
            onAddProduct={() => handleHomeAction('add-product')}
          />
        );
      case 'Inventory':
        return (
          <InventoryScreen
            startWith={startWith === 'add-product' || startWith === 'scan-bill' ? startWith : undefined}
            onStarted={() => setStartWith(null)}
          />
        );
      case 'Register':
        return <CashRegisterScreen />;
      case 'Khata':
        return <KhataScreen />;
      case 'Payroll':
        return <PayrollScreen />;
      case 'Accounting':
        return <AccountingScreen />;
      case 'Analytics':
        return <AnalyticsScreen />;
    }
  };

  return (
    <SafeAreaView style={[styles.container, s.fillCanvas]} edges={['left', 'right']}>
      <StatusBar barStyle={colors.statusBarStyle} />

      {/* 1. Header Bar Reorganization */}
      <View
        style={[styles.headerWrapper, s.fillSurface, s.lineBottom, computed.padTop(insets.top)]}
        importantForAccessibility={behindTour}
      >
        <View style={styles.topNavbar}>
          {/* App logo and name. Opens Home. */}
          <TouchableOpacity
            style={styles.brandCluster}
            activeOpacity={0.7}
            onPress={() => setActiveTab('Home')}
            accessibilityRole="button"
            accessibilityHint="Opens Home"
          >
            <Image source={require('../../assets/logo.png')} style={styles.brandLogo} accessible={false} />
            <View style={s.fill}>
              <Text style={[styles.brandTitle, s.text]} numberOfLines={1}>
                OptiStore
              </Text>
              <Text style={[styles.brandNote, s.textMuted]} numberOfLines={1}>
                {t.hero.app}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Right Action Cluster */}
          <View style={styles.rightCluster}>
            {/* Alerts Bell Button */}
            <TouchableOpacity
              ref={tourRef('home.alerts')}
              style={[styles.headerIconBtn, s.fillButton]}
              activeOpacity={0.8}
              onPress={() => setAlertsVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={alertsCount ? `Alerts, ${alertsCount} items` : 'Alerts'}
            >
              <IconifyIcon name="bitcoin-icons:notification-outline" size={20} color={colors.text} />
              {alertsCount > 0 && <View style={[styles.alertIndicatorDot, s.fillDanger]} />}
            </TouchableOpacity>

            {/* User Avatar Badge */}
            <TouchableOpacity
              ref={tourRef('header.account')}
              activeOpacity={0.8}
              onPress={() => openAccount('account')}
              accessibilityRole="button"
              accessibilityLabel="Account and settings"
            >
              <View style={s.avatarRing}>
                <Avatar
                  value={userSession?.avatar}
                  name={userSession?.name || businessProfile.tradeName || 'OS'}
                  size="small"
                />
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {getShiftedDays() !== 0 && (
        <Text style={s.testBar}>
          Test date: {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
        </Text>
      )}

      {/* 2. Main Screen Viewport */}
      <View
        key={replays}
        style={[styles.content, computed.padBottom(insets.bottom)]}
        importantForAccessibility={behindTour}
      >
        {renderPrimaryContent()}
      </View>

      {/* 3. Bottom buttons: search, assistant and menu, out of the way while typing */}
      {(!keyboardHeight || menuOpen) && !hubSearchActive && (
        <FanMenu
          items={menuItems}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          onSearch={() => setHubSearchActive(true)}
          onAssistant={(spoken = '') => {
            setSpokenQuestion(spoken);
            setAssistantVisible(true);
          }}
          bottom={cornerBottom}
          locked={!!tour}
        />
      )}

      {/* Account and settings, over the page */}
      {accountPage && (
        <View
          style={[
            styles.globalSearchOverlay,
            s.fillSurface,
            computed.padTop(insets.top),
            computed.padBottom(insets.bottom),
          ]}
        >
          <AccountScreen
            page={accountPage}
            backupHealth={backupHealth}
            onOpen={setAccountPage}
            onBackupChanged={refreshBackupHealth}
            onStartTour={startTourFromHelp}
            onAskAssistant={() => {
              setAccountPage(null);
              setSpokenQuestion('');
              setAssistantVisible(true);
            }}
          />
        </View>
      )}

      {/* 4. Search, in place of the bottom buttons */}
      <HubSearchPanel
        visible={hubSearchActive}
        bottom={cornerBottom}
        // The phone's back button in the window closes the tour, which then closes the window
        onClose={tour ? endTour : closeSearch}
        searchQuery={hubSearchQuery}
        setSearchQuery={setHubSearchQuery}
        onInventoryAction={handleHomeAction}
        onNavigateTab={handleNavigateTab}
        onOpenAccount={openAccount}
        onLogout={() => confirmLogout(logout)}
      />

      {/* System Notifications & Alerts Modal */}
      <Modal
        visible={alertsVisible}
        title={alertsCount ? `Alerts (${alertsCount})` : 'Alerts'}
        onClose={() => setAlertsVisible(false)}
      >
        <AlertsPanel
          backupHealth={backupHealth}
          showBackup={showBackupAlert}
          lowStockItems={lowStockItems}
          pendingInvoices={pendingInvoices}
          onBackupDone={refreshBackupHealth}
          onRemindLater={() => updateSnoozed({ ...snoozed, backupUntil: Date.now() + 24 * 60 * 60 * 1000 })}
          onDismissItem={(p) => updateSnoozed({ ...snoozed, items: { ...snoozed.items, [p.id]: p.stockQuantity } })}
          onUndoDismiss={(p) => {
            const { [p.id]: _, ...items } = snoozed.items;
            updateSnoozed({ ...snoozed, items });
          }}
          onOpenBill={(id) => {
            setAlertsVisible(false);
            // iOS cannot open one modal while another is still closing
            setTimeout(() => openBill(id), Platform.OS === 'ios' ? 400 : 0);
          }}
        />
      </Modal>

      {/* Store Assistant */}
      <AssistantChat
        visible={assistantVisible}
        spoken={spokenQuestion}
        page={activeTab}
        onClose={tour ? endTour : () => setAssistantVisible(false)}
        onNavigate={(action) => {
          setAssistantVisible(false);
          if (action.type === 'account') openAccount(action.page);
          else handleNavigateTab(action.tab);
        }}
        onReviewBill={(bill) => {
          setAssistantVisible(false);
          // iOS cannot open one modal while another is still closing
          setTimeout(() => setBillToReview(bill), 400);
        }}
      />

      {billToReview && (
        <RNModal visible animationType="slide" onRequestClose={() => setBillToReview(null)}>
          <ScanReviewScreen
            scanResult={billToReview}
            onClose={() => setBillToReview(null)}
            onSaved={() => setBillToReview(null)}
          />
        </RNModal>
      )}

      <PageTour />
    </SafeAreaView>
  );
};
