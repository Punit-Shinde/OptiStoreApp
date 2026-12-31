import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  BackHandler,
  Modal as RNModal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/ui/Text';
import { Skeleton } from '../components/ui/Skeleton';
import { useAppStore, type PrimaryTab } from '../lib/store';
import { computed, HIT_SLOP } from '../styles/global';
import { HomeScreen, type HomeAction } from '../screens/HomeScreen';
import { POSScreen } from '../screens/POSScreen';
import { InventoryScreen } from '../screens/InventoryScreen';
import { KhataScreen } from '../screens/KhataScreen';
import { AccountingScreen } from '../screens/AccountingScreen';
import { CashRegisterScreen } from '../screens/CashRegisterScreen';
import { PayrollScreen } from '../screens/PayrollScreen';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { AccountScreen, type AccountPage } from '../screens/account/AccountScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { Modal } from '../components/ui/Modal';
import { MenuList, type MenuItem } from '../components/ui/MenuList';
import { IconifyIcon, type IconifyName } from '../components/ui/IconifyIcon';
import { AlertsPanel } from '../components/AlertsPanel';
import { Coachmarks } from '../components/Coachmarks';
import { StoreAssistant } from '../components/StoreAssistant';
import { ScanReviewScreen } from '../screens/ScanReviewScreen';
import type { ScanResult } from '../lib/scannerEngine';
import { HubSearchPanel } from '../components/HubSearchPanel';
import { getConfigValue, getDatabase, setConfigValue } from '../lib/db';
import { checkBackupHealth, type BackupHealthResult } from '../lib/watchdog';
import { useStyles } from '../styles/useStyles';
import { appNavigatorStyles as styles } from '../styles/screens';

export type { PrimaryTab };

export type HubSubRoute =
  | 'Accounting'
  | 'CashRegister'
  | 'Payroll'
  | 'Analytics';

export const AppNavigator: React.FC = () => {
  const {
    colors,
    themeMode,
    businessProfile,
    businessType,
    isLoaded,
    products,
    invoices,
    isAuthenticated,
    userSession,
    logout,
    activeTab,
    setActiveTab,
    featureFlags,
    t,
  } = useAppStore();
  const { s } = useStyles();
  const insets = useSafeAreaInsets();

  const isDarkMode = colors.statusBarStyle === 'light-content';

  // Core Navigation State (Phase 2 Spec)
  const [activeHubSubRoute, setActiveHubSubRoute] = useState<HubSubRoute | null>(null);
  // Register has no tab of its own, so Back returns to the tab it was opened from
  const tabBeforeRegister = useRef<PrimaryTab>('Home');
  useEffect(() => {
    if (activeTab !== 'Register') tabBeforeRegister.current = activeTab;
  }, [activeTab]);
  // What a Home button asked the next screen to open
  const [startWith, setStartWith] = useState<'add-product' | 'scan-bill' | 'invoices' | null>(null);
  const [alertsVisible, setAlertsVisible] = useState<boolean>(false);
  const [accountPage, setAccountPage] = useState<AccountPage | null>(null);

  const [assistantVisible, setAssistantVisible] = useState<boolean>(false);
  const [billToReview, setBillToReview] = useState<ScanResult | null>(null);

  // Alerts hidden by the user: a low stock item stays hidden until its stock changes
  const [snoozed, setSnoozed] = useState<{ backupUntil: number; items: Record<string, number> }>({ backupUntil: 0, items: {} });
  const updateSnoozed = (next: typeof snoozed) => {
    setSnoozed(next);
    setConfigValue('snoozed_alerts', JSON.stringify(next)).catch((err) =>
      console.warn('[AppNavigator] Could not save snoozed alerts:', err)
    );
  };

  // First-time guide, shown once and only to stores without any bills
  const [guideVisible, setGuideVisible] = useState<boolean>(false);
  const [tabBarHeight, setTabBarHeight] = useState<number>(0);
  const finishGuide = () => {
    setGuideVisible(false);
    setActiveTab('Home');
    setConfigValue('first_time_guide_done', '1').catch((err) =>
      console.warn('[AppNavigator] Could not save guide status:', err)
    );
  };

  useEffect(() => {
    if (!isLoaded || !isAuthenticated) return;
    (async () => {
      try {
        const saved = await getConfigValue('snoozed_alerts');
        if (saved) setSnoozed(JSON.parse(saved));
        if (invoices.length === 0 && !(await getConfigValue('first_time_guide_done'))) setGuideVisible(true);
      } catch (err) {
        console.warn('[AppNavigator] Could not load alert and guide settings:', err);
      }
    })();
  }, [isLoaded, isAuthenticated]);

  // Search state
  const [hubSearchActive, setHubSearchActive] = useState<boolean>(false);
  const [hubSearchQuery, setHubSearchQuery] = useState<string>('');

  // Backup Watchdog State (Phase 6 Spec)
  const [backupHealth, setBackupHealth] = useState<BackupHealthResult>({
    isHealthy: true,
    lastBackupTime: null,
    hoursElapsed: 0,
  });

  const refreshBackupHealth = async () => {
    try {
      setBackupHealth(await checkBackupHealth(await getDatabase()));
    } catch (err) {
      console.warn('[AppNavigator] Watchdog check error:', err);
    }
  };
  useEffect(() => {
    refreshBackupHealth();
  }, [activeTab, activeHubSubRoute]);

  // The next login starts on Home, not on the account page
  useEffect(() => {
    if (isAuthenticated) return;
    setAccountPage(null);
    setActiveHubSubRoute(null);
    setActiveTab('Home');
  }, [isAuthenticated]);

  // Safety fallback: redirect disabled tabs to Home
  useEffect(() => {
    if (activeTab === 'Register' && !featureFlags.enableCashRegister) {
      setActiveTab('Home');
    }
    if (activeTab === 'Khata' && !featureFlags.enableKhataCRM) {
      setActiveTab('Home');
    }
    if (activeHubSubRoute === 'Payroll' && !featureFlags.enableStaffPayroll) {
      setActiveHubSubRoute(null);
    }
  }, [featureFlags, activeTab, activeHubSubRoute]);

  // Alerts Calculation (low-stock, pending invoices & backup watchdog)
  const lowStockItems = products.filter(
    (p) => p.stockQuantity <= p.reorderLevel && snoozed.items[p.id] !== p.stockQuantity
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
  }, [products, snoozed]);

  const showBackupAlert = !backupHealth.isHealthy && Date.now() >= snoozed.backupUntil;
  const pendingInvoices = invoices.filter((i) => i.status === 'Pending');
  const alertsCount =
    lowStockItems.length + pendingInvoices.length + (showBackupAlert ? 1 : 0);

  // Search Navigation Handlers
  const handleNavigateTab = (tab: PrimaryTab, subRoute?: HubSubRoute | null) => {
    setHubSearchActive(false);
    setHubSearchQuery('');
    setStartWith(null);
    setAccountPage(null);
    setActiveTab(tab);
    if (subRoute !== undefined) {
      setActiveHubSubRoute(subRoute);
    }
  };

  const openAccount = (page: AccountPage) => {
    setHubSearchActive(false);
    setHubSearchQuery('');
    setAccountPage(page);
  };

  // Hardware Android Back Button Handler
  useEffect(() => {
    const onBackPress = () => {
      if (guideVisible) {
        finishGuide();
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
        setAccountPage(accountPage === 'account' ? null : 'account');
        return true;
      }
      if (activeHubSubRoute !== null) {
        setActiveHubSubRoute(null);
        return true;
      }
      if (activeTab === 'Register') {
        setActiveTab(tabBeforeRegister.current);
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
  }, [
    guideVisible,
    assistantVisible,
    hubSearchActive,
    alertsVisible,
    accountPage,
    activeHubSubRoute,
    activeTab,
  ]);

  if (!isLoaded) {
    return (
      <SafeAreaView style={[styles.loadingContainer, s.fillCanvas]} edges={['top', 'bottom', 'left', 'right']}>
        <Skeleton page />
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  const verticalLabel =
    businessType === 'manufacturing'
      ? 'Manufacturing'
      : businessType === 'wholesale'
      ? 'Wholesale'
      : businessType === 'cafe-restaurant'
      ? 'Cafe & F&B'
      : businessType === 'retail-wholesale'
      ? 'Retail / B2B'
      : 'Retail Counter';

  const openTab = (tab: PrimaryTab, start: typeof startWith = null) => {
    setStartWith(start);
    setActiveHubSubRoute(null);
    setActiveTab(tab);
  };
  const handleHomeAction = (action: HomeAction) => {
    if (action === 'alerts') return setAlertsVisible(true);
    if (action === 'new-bill') return openTab('POS');
    if (action === 'invoices') return openTab('POS', 'invoices');
    if (action === 'register') return openTab('Register');
    if (action === 'khata' || action === 'receive-payment') return openTab('Khata');
    openTab('Inventory', action);
  };

  const tabs = (
    [
      { tab: 'Home', label: t.navigation.home, icon: 'lucide:home' },
      { tab: 'POS', label: t.navigation.pos, icon: 'lucide:shopping-bag' },
      { tab: 'Inventory', label: t.navigation.inventory, icon: 'lucide:box' },
      { tab: 'Khata', label: t.navigation.khata, icon: 'lucide:users' },
      { tab: 'Hub', label: t.navigation.hub, icon: 'lucide:grid' },
    ] as { tab: PrimaryTab; label: string; icon: IconifyName }[]
  ).filter((x) => x.tab !== 'Khata' || featureFlags.enableKhataCRM);
  const highlighted = activeTab === 'Register' ? tabBeforeRegister.current : activeTab;

  const morePages: { id: HubSubRoute; title: string; icon: IconifyName; isOn: boolean }[] = [
    { id: 'CashRegister', title: t.navigation.register, icon: 'lucide:wallet', isOn: featureFlags.enableCashRegister },
    { id: 'Payroll', title: 'Staff', icon: 'lucide:users', isOn: featureFlags.enableStaffPayroll },
    { id: 'Accounting', title: 'Accounts', icon: 'lucide:calculator', isOn: true },
    { id: 'Analytics', title: 'Reports', icon: 'lucide:bar-chart-2', isOn: true },
  ];
  const moreItems: MenuItem[] = [
    { title: 'Store Assistant', icon: 'lucide:message-circle', onPress: () => setAssistantVisible(true) },
    ...morePages.filter((page) => page.isOn).map(({ id, title, icon }) => ({ title, icon, onPress: () => setActiveHubSubRoute(id) })),
  ];

  const renderBackBar = (title: string, onBack: () => void) => (
    <View style={[styles.subRouteBar, s.fillSurface, s.lineBottom]}>
      <TouchableOpacity
        style={[styles.backArrowBtn, s.fillInput, s.line]}
        onPress={onBack}
        activeOpacity={0.7}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <IconifyIcon name="lucide:arrow-left" size={18} color={colors.text} />
      </TouchableOpacity>
      <Text style={[styles.subRouteTitle, s.text]} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );

  // The More tab: a short list, or the page opened from it
  const renderHubContent = () => {
    if (!activeHubSubRoute) {
      return (
        <ScrollView contentContainerStyle={s.screenContent} showsVerticalScrollIndicator={false}>
          <MenuList items={moreItems} />
        </ScrollView>
      );
    }
    return (
      <View style={s.fill}>
        {renderBackBar(morePages.find((page) => page.id === activeHubSubRoute)?.title || '', () => setActiveHubSubRoute(null))}
        <View style={s.fill}>
          {activeHubSubRoute === 'Accounting' && <AccountingScreen />}
          {activeHubSubRoute === 'CashRegister' && <CashRegisterScreen />}
          {activeHubSubRoute === 'Payroll' && <PayrollScreen />}
          {activeHubSubRoute === 'Analytics' && <AnalyticsScreen />}
        </View>
      </View>
    );
  };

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
          />
        );
      case 'POS':
        return <POSScreen startOn={startWith === 'invoices' ? 'invoices' : undefined} onStarted={() => setStartWith(null)} />;
      case 'Inventory':
        return (
          <InventoryScreen
            startWith={startWith === 'add-product' || startWith === 'scan-bill' ? startWith : undefined}
            onStarted={() => setStartWith(null)}
          />
        );
      case 'Register':
        return (
          <View style={s.fill}>
            {renderBackBar(t.navigation.register, () => setActiveTab(tabBeforeRegister.current))}
            <CashRegisterScreen />
          </View>
        );
      case 'Khata':
        return <KhataScreen />;
      case 'Hub':
        return renderHubContent();
    }
  };

  return (
    <SafeAreaView style={[styles.container, s.fillCanvas]} edges={['left', 'right']}>
      <StatusBar barStyle={colors.statusBarStyle} />

      {/* 1. Header Bar Reorganization */}
      <View
        style={[
          styles.headerWrapper,
          s.fillSurface,
          s.lineBottom,
          computed.padTop(insets.top),
        ]}
      >
        <View style={styles.topNavbar}>
          {/* Left Brand Cluster (Goes to Home on press) */}
          <TouchableOpacity
            style={styles.brandCluster}
            activeOpacity={0.7}
            onPress={() => {
              setActiveTab('Home');
              setActiveHubSubRoute(null);
            }}
          >
            <Text style={[styles.brandTitle, s.text]} numberOfLines={1}>
              {businessProfile.tradeName || 'Choudhary Enterprises'}
            </Text>
            <View style={[styles.verticalBadge, s.fillBorder]}>
              <Text style={[styles.verticalBadgeText, s.textMuted]}>
                {verticalLabel}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Right Action Cluster */}
          <View style={styles.rightCluster}>
            {/* Quick Search Button */}
            <TouchableOpacity
              style={[styles.headerIconBtn, s.fillInput]}
              activeOpacity={0.8}
              onPress={() => setHubSearchActive(true)}
              accessibilityRole="button"
              accessibilityLabel="Search app"
            >
              <IconifyIcon
                name="lucide:search"
                size={18}
                color={colors.text}
              />
            </TouchableOpacity>

            {/* Alerts Bell Button */}
            <TouchableOpacity
              style={[styles.headerIconBtn, s.fillInput]}
              activeOpacity={0.8}
              onPress={() => setAlertsVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={alertsCount ? `Alerts, ${alertsCount} items` : 'Alerts'}
            >
              <IconifyIcon
                name="bitcoin-icons:notification-outline"
                size={20}
                color={colors.text}
              />
              {alertsCount > 0 && <View style={[styles.alertIndicatorDot, s.fillDanger]} />}
            </TouchableOpacity>

            {/* User Avatar Badge */}
            <TouchableOpacity
              style={[styles.headerAvatarBtn, s.fillPrimary]}
              activeOpacity={0.8}
              onPress={() => openAccount('account')}
              accessibilityRole="button"
              accessibilityLabel="Account and settings"
            >
              <Text style={[styles.headerAvatarText, s.textOnPrimary]}>
                {userSession?.name ? userSession.name.slice(0, 2).toUpperCase() : (businessProfile.tradeName ? businessProfile.tradeName.slice(0, 2).toUpperCase() : 'OS')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 2. Main Screen Viewport */}
      <View style={styles.content}>{renderPrimaryContent()}</View>

      {/* 3. Fixed Bottom-Anchored 5-Tab Bar */}
      <View
        onLayout={(e) => setTabBarHeight(e.nativeEvent.layout.height)}
        style={[s.navBar, computed.padBottom(Math.max(insets.bottom, 10))]}
      >
        {tabs.map(({ tab, label, icon }) => {
          const active = tab === highlighted;
          return (
            <TouchableOpacity
              key={tab}
              style={s.navTab}
              onPress={() => openTab(tab)}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <IconifyIcon name={icon} size={20} color={active ? colors.primary : colors.textSecondary} />
              <Text style={[s.navLabel, active && s.navLabelActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {guideVisible && tabBarHeight > 0 && (
        <Coachmarks
          tabs={tabs.map((x) => x.tab)}
          cashRegister={featureFlags.enableCashRegister}
          tabBarHeight={tabBarHeight}
          onDone={finishGuide}
        />
      )}

      {/* Account and settings, over the tabs */}
      {accountPage && (
        <View style={[styles.globalSearchOverlay, s.fillSurface, computed.padTop(insets.top), computed.padBottom(insets.bottom)]}>
          <AccountScreen page={accountPage} backupHealth={backupHealth} onOpen={setAccountPage} onBackupChanged={refreshBackupHealth} />
        </View>
      )}

      {/* 4. Global Quick Search Overlay */}
      {hubSearchActive && (
        <View style={[styles.globalSearchOverlay, s.fillCanvas]}>
          <HubSearchPanel
            isSearchActive={hubSearchActive}
            setIsSearchActive={setHubSearchActive}
            searchQuery={hubSearchQuery}
            setSearchQuery={setHubSearchQuery}
            onNavigateTab={handleNavigateTab}
            onOpenAccount={openAccount}
            onLogout={logout}
            colors={colors}
            isDarkMode={isDarkMode}
          />
        </View>
      )}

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
          onOpenInvoices={() => {
            setAlertsVisible(false);
            openTab('POS', 'invoices');
          }}
        />
      </Modal>

      {/* Store Assistant */}
      <StoreAssistant
        visible={assistantVisible}
        onClose={() => setAssistantVisible(false)}
        onNavigate={(action) => {
          setAssistantVisible(false);
          if (action.type === 'account') openAccount(action.page);
          else handleNavigateTab(action.tab, action.subRoute ?? null);
        }}
        onReviewBill={(bill) => {
          setAssistantVisible(false);
          // iOS cannot open one modal while another is still closing
          setTimeout(() => setBillToReview(bill), 400);
        }}
      />

      {billToReview && (
        <RNModal visible animationType="slide" onRequestClose={() => setBillToReview(null)}>
          <ScanReviewScreen scanResult={billToReview} onClose={() => setBillToReview(null)} onSaved={() => setBillToReview(null)} />
        </RNModal>
      )}

    </SafeAreaView>
  );
};
