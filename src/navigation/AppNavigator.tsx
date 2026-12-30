import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  BackHandler,
  Platform,
} from 'react-native';
import { Text } from '../components/ui/Text';
import { Skeleton } from '../components/ui/Skeleton';
import { useAppStore, type PrimaryTab } from '../lib/store';
import { HomeScreen, type HomeAction } from '../screens/HomeScreen';
import { POSScreen } from '../screens/POSScreen';
import { InventoryScreen } from '../screens/InventoryScreen';
import { KhataScreen } from '../screens/KhataScreen';
import { AccountingScreen } from '../screens/AccountingScreen';
import { CashRegisterScreen } from '../screens/CashRegisterScreen';
import { PayrollScreen } from '../screens/PayrollScreen';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { AccountScreen } from '../screens/AccountScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { IconifyIcon, type IconifyName } from '../components/ui/IconifyIcon';
import { AlertsPanel } from '../components/AlertsPanel';
import { Coachmarks } from '../components/Coachmarks';
import { StoreAssistant } from '../components/StoreAssistant';
import { ScanReviewScreen } from '../screens/ScanReviewScreen';
import type { ScanResult } from '../lib/scannerEngine';
import { HubSearchPanel } from '../components/HubSearchPanel';
import { getConfigValue, getDatabase, setConfigValue } from '../lib/db';
import { checkBackupHealth, type BackupHealthResult } from '../lib/watchdog';
import { FIXED } from '../styles/global';
import { useStyles } from '../styles/useStyles';

export type { PrimaryTab };

export type HubSubRoute =
  | 'Accounting'
  | 'CashRegister'
  | 'Payroll'
  | 'Analytics'
  | 'Settings';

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
  const [accountVisible, setAccountVisible] = useState<boolean>(false);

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

  // Hub Universal Search State
  const [hubSearchActive, setHubSearchActive] = useState<boolean>(false);
  const [hubSearchQuery, setHubSearchQuery] = useState<string>('');

  // Backup Watchdog State (Phase 6 Spec)
  const [backupHealth, setBackupHealth] = useState<BackupHealthResult>({
    isHealthy: true,
    lastBackupTime: null,
    hoursElapsed: 0,
  });

  // Secondary sub-modals for Avatar Sheet actions
  const [profileModalVisible, setProfileModalVisible] = useState<boolean>(false);
  const [pinModalVisible, setPinModalVisible] = useState<boolean>(false);

  // Run Watchdog on mount and tab/subroute change
  useEffect(() => {
    let isSubscribed = true;
    (async () => {
      try {
        const db = await getDatabase();
        const health = await checkBackupHealth(db);
        if (isSubscribed) {
          setBackupHealth(health);
        }
      } catch (err) {
        console.warn('[AppNavigator] Watchdog check error:', err);
      }
    })();
    return () => {
      isSubscribed = false;
    };
  }, [activeTab, activeHubSubRoute]);

  // Safety fallback: redirect disabled tabs to Home
  useEffect(() => {
    if (activeTab === 'Register' && !featureFlags.enableCashRegister) {
      setActiveTab('Home');
    }
    if (activeTab === 'Khata' && !featureFlags.enableKhataCRM) {
      setActiveTab('Home');
    }
  }, [featureFlags.enableCashRegister, featureFlags.enableKhataCRM, activeTab]);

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
    setActiveTab(tab);
    if (subRoute !== undefined) {
      setActiveHubSubRoute(subRoute);
    }
  };

  const handleOpenModal = (modal: 'profile' | 'pin') => {
    setHubSearchActive(false);
    setHubSearchQuery('');
    if (modal === 'profile') setProfileModalVisible(true);
    if (modal === 'pin') setPinModalVisible(true);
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
      if (profileModalVisible) {
        setProfileModalVisible(false);
        return true;
      }
      if (pinModalVisible) {
        setPinModalVisible(false);
        return true;
      }
      if (alertsVisible) {
        setAlertsVisible(false);
        return true;
      }
      if (accountVisible) {
        setAccountVisible(false);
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
    profileModalVisible,
    pinModalVisible,
    alertsVisible,
    accountVisible,
    activeHubSubRoute,
    activeTab,
  ]);

  if (!isLoaded) {
    return (
      <SafeAreaView style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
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

  // Hub Action Items (2-Column Grid)
  const hubActions: {
    id: HubSubRoute;
    title: string;
    desc: string;
    icon: IconifyName;
    badge?: string;
  }[] = [
    ...(featureFlags.enableCashRegister
      ? [
          {
            id: 'CashRegister' as const,
            title: t.navigation.register,
            desc: 'Open or close a shift, cash in and cash out',
            icon: 'lucide:wallet' as const,
            badge: 'Cash',
          },
        ]
      : []),
    {
      id: 'Accounting',
      title: 'Accounting & P&L',
      desc: 'P&L, COGS, operational expenses & general ledger',
      icon: 'lucide:calculator',
      badge: 'Finance',
    },
    {
      id: 'Payroll',
      title: 'Staff & Payroll',
      desc: 'Wages, daily attendance tracking & salary advances',
      icon: 'lucide:user',
      badge: 'Team',
    },
    {
      id: 'Analytics',
      title: 'Business Analytics',
      desc: 'Sales performance, top SKUs & revenue insights',
      icon: 'lucide:bar-chart-2',
      badge: 'Reports',
    },
    {
      id: 'Settings',
      title: 'Store Settings',
      desc: 'GST rates, trade profile, business model & storage',
      icon: 'bitcoin-icons:settings-outline',
      badge: 'Config',
    },
  ];

  const renderBackBar = (title: string, onBack: () => void) => (
    <View style={[styles.subRouteBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <TouchableOpacity
        style={[styles.backArrowBtn, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
        onPress={onBack}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <IconifyIcon name="lucide:arrow-left" size={18} color={colors.text} />
      </TouchableOpacity>
      <Text style={[styles.subRouteTitle, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );

  // Render Sub-Screen inside Hub
  const renderHubContent = () => {
    if (activeHubSubRoute) {
      // Standardized Sub-route Renderer with "Back to Hub" Button
      const activeItem = hubActions.find((a) => a.id === activeHubSubRoute);

      return (
        <View style={{ flex: 1 }}>
          {/* Standardized Sub-route Navigation Top Bar */}
          {renderBackBar(activeItem?.title || activeHubSubRoute, () => setActiveHubSubRoute(null))}

          {/* Render Sub-Screen */}
          <View style={{ flex: 1 }}>
            {activeHubSubRoute === 'Accounting' && <AccountingScreen />}
            {activeHubSubRoute === 'CashRegister' && <CashRegisterScreen />}
            {activeHubSubRoute === 'Payroll' && <PayrollScreen />}
            {activeHubSubRoute === 'Analytics' && <AnalyticsScreen />}
            {activeHubSubRoute === 'Settings' && <SettingsScreen />}
          </View>
        </View>
      );
    }

    return (
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.hubScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.hubHeaderSection}>
            <Text style={[styles.hubMainTitle, { color: colors.text }]}>Operations & Management Hub</Text>
            <Text style={[styles.hubMainSub, { color: colors.textSecondary }]}>
              Access administrative modules, cash shifts, accounting, and compliance.
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.assistantCard, { backgroundColor: colors.primaryLight }]}
            activeOpacity={0.8}
            onPress={() => setAssistantVisible(true)}
            accessibilityRole="button"
          >
            <IconifyIcon name="lucide:message-circle" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.hubCardTitle, { color: colors.text, marginBottom: 2 }]}>Store Assistant</Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>Ask a question or make a change by typing</Text>
            </View>
            <IconifyIcon name="lucide:chevron-right" size={18} color={colors.primary} />
          </TouchableOpacity>

          {/* 2-Column Action Grid */}
          <View style={styles.hubGrid}>
            {hubActions.map((action) => (
              <TouchableOpacity
                key={action.id}
                style={[
                  styles.hubGridCard,
                  {
                    backgroundColor: colors.surface,
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => setActiveHubSubRoute(action.id)}
              >
                <View style={styles.hubCardTop}>
                  <View style={[styles.hubIconBadge, { backgroundColor: colors.surfaceElevated }]}>
                    <IconifyIcon name={action.icon} size={22} color={colors.text} />
                  </View>
                  {action.badge && <Badge label={action.badge} variant="neutral" />}
                </View>

                <Text style={[styles.hubCardTitle, { color: colors.text }]}>{action.title}</Text>
                <Text style={[styles.hubCardDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                  {action.desc}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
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
          <View style={{ flex: 1 }}>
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} />

      {/* 1. Header Bar Reorganization */}
      <View
        style={[
          styles.headerWrapper,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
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
            <Text style={[styles.brandTitle, { color: colors.text }]} numberOfLines={1}>
              {businessProfile.tradeName || 'Choudhary Enterprises'}
            </Text>
            <View style={[styles.verticalBadge, { backgroundColor: colors.border }]}>
              <Text style={[styles.verticalBadgeText, { color: colors.text }]}>
                {verticalLabel}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Right Action Cluster */}
          <View style={styles.rightCluster}>
            {/* Quick Search Button */}
            <TouchableOpacity
              style={[styles.headerIconBtn, { backgroundColor: colors.inputBg }]}
              activeOpacity={0.8}
              onPress={() => setHubSearchActive(true)}
            >
              <IconifyIcon
                name="lucide:search"
                size={18}
                color={colors.text}
              />
            </TouchableOpacity>

            {/* Alerts Bell Button */}
            <TouchableOpacity
              style={[styles.headerIconBtn, { backgroundColor: colors.inputBg }]}
              activeOpacity={0.8}
              onPress={() => setAlertsVisible(true)}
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
              style={[styles.headerAvatarBtn, { backgroundColor: colors.primary }]}
              activeOpacity={0.8}
              onPress={() => setAccountVisible(true)}
            >
              <Text style={[styles.headerAvatarText, { color: colors.onPrimary }]}>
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
        style={s.navBar}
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

      {/* 4. Global Quick Search Overlay */}
      {hubSearchActive && (
        <View style={[styles.globalSearchOverlay, { backgroundColor: colors.background }]}>
          <HubSearchPanel
            isSearchActive={hubSearchActive}
            setIsSearchActive={setHubSearchActive}
            searchQuery={hubSearchQuery}
            setSearchQuery={setHubSearchQuery}
            onNavigateTab={handleNavigateTab}
            onOpenModal={handleOpenModal}
            onLogout={logout}
            colors={colors}
            isDarkMode={isDarkMode}
          />
        </View>
      )}

      {/* User Avatar Sheet (Profile, Subscriptions, PIN Settings, Logout) */}
      <Modal
        visible={accountVisible}
        title="USER ACCOUNT & SECURITY"
        onClose={() => setAccountVisible(false)}
      >
        <View style={{ paddingBottom: 8 }}>
          {/* User Profile Card */}
          <View style={styles.drawerUserSection}>
            <View style={[styles.drawerAvatarCircle, { backgroundColor: colors.primary }]}>
              <Text style={[styles.drawerAvatarText, { color: colors.onPrimary }]}>
                {userSession?.name ? userSession.name.slice(0, 2).toUpperCase() : (businessProfile.tradeName ? businessProfile.tradeName.slice(0, 2).toUpperCase() : 'OS')}
              </Text>
              <View style={[styles.drawerOnlineDot, s.fillSuccess]} />
            </View>
            <Text style={[styles.drawerUserName, { color: colors.text }]}>
              {userSession?.name || businessProfile.tradeName || 'Store Manager'}
            </Text>
            <Text style={[styles.drawerUserEmail, { color: colors.textSecondary }]}>
              {userSession?.email || businessProfile.email || 'counter@store.local'}
            </Text>
            <Badge label={userSession?.role || 'Store Administrator'} variant="primary" style={{ marginTop: 6 }} />
          </View>

          <View style={[styles.drawerDivider, { backgroundColor: colors.divider }]} />

          {/* User Navigation Options (Operational store settings strictly removed) */}
          <View style={styles.drawerNavList}>
            {/* 1. User Profile */}
            <TouchableOpacity
              style={[styles.drawerNavRow, { backgroundColor: colors.inputBg }]}
              onPress={() => {
                setAccountVisible(false);
                setProfileModalVisible(true);
              }}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: colors.primaryLight }]}>
                <IconifyIcon name="lucide:user" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.drawerNavText, { color: colors.text }]}>User Profile</Text>
                <Text style={[styles.drawerNavSub, { color: colors.textSecondary }]}>Personal details & role</Text>
              </View>
              <IconifyIcon name="lucide:arrow-right" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* 2. Password */}
            <TouchableOpacity
              style={[styles.drawerNavRow, { backgroundColor: colors.inputBg }]}
              onPress={() => {
                setAccountVisible(false);
                setPinModalVisible(true);
              }}
            >
              <View style={[styles.actionIconWrap, s.softWarning]}>
                <IconifyIcon name="lucide:lock" size={18} color={colors.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.drawerNavText, { color: colors.text }]}>Password & Security</Text>
                <Text style={[styles.drawerNavSub, { color: colors.textSecondary }]}>Set or change your password</Text>
              </View>
              <IconifyIcon name="lucide:arrow-right" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={[styles.drawerDivider, { backgroundColor: colors.divider }]} />

          {/* Logout Button */}
          <TouchableOpacity
            style={[styles.logoutBtn, s.softDanger]}
            activeOpacity={0.8}
            onPress={() => {
              setAccountVisible(false);
              logout();
            }}
          >
            <IconifyIcon name="lucide:log-out" size={18} color={colors.danger} />
            <Text style={[styles.logoutBtnText, s.textDanger]}>Log Out from Device</Text>
          </TouchableOpacity>
        </View>
      </Modal>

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
          onBackupDone={async () => setBackupHealth(await checkBackupHealth(await getDatabase()))}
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
          handleNavigateTab(action.tab, action.subRoute ?? null);
        }}
        onReviewBill={(bill) => {
          setAssistantVisible(false);
          // iOS cannot open one modal while another is still closing
          setTimeout(() => setBillToReview(bill), 400);
        }}
      />

      {billToReview && (
        <Modal visible title="Supplier Bill" onClose={() => setBillToReview(null)}>
          <ScanReviewScreen scanResult={billToReview} onClose={() => setBillToReview(null)} onSaved={() => setBillToReview(null)} />
        </Modal>
      )}

      {/* User Profile View Modal */}
      <Modal
        visible={profileModalVisible}
        title="User Profile & Credentials"
        onClose={() => setProfileModalVisible(false)}
      >
        <AccountScreen section="profile" />
      </Modal>

      {/* Password Modal */}
      <Modal
        visible={pinModalVisible}
        title="Password & Security"
        onClose={() => setPinModalVisible(false)}
      >
        <AccountScreen section="security" />
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  globalSearchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    elevation: 20,
  },
  loadingContainer: {
    flex: 1,
  },
  headerWrapper: {
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0,
    borderBottomWidth: 1,
  },
  topNavbar: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  brandCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  verticalBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  verticalBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  alertIndicatorDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  headerAvatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    fontSize: 12.5,
    fontWeight: '900',
  },
  content: {
    flex: 1,
  },
  bottomTabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 22 : 36,
    paddingHorizontal: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    borderRadius: 10,
  },
  activeTabBtn: {},
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  activeTabLabel: {
    fontWeight: '800',
  },
  hubScroll: {
    padding: 16,
    paddingBottom: 32,
  },
  hubHeaderSection: {
    marginBottom: 16,
  },
  hubMainTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  hubMainSub: {
    fontSize: 12.5,
    marginTop: 4,
  },
  assistantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  hubGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  hubGridCard: {
    width: '48%',
    borderRadius: 14,
    padding: 14,
    justifyContent: 'space-between',
    minHeight: 148,
  },
  hubCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  hubIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  hubCardDesc: {
    fontSize: 11,
    lineHeight: 15,
    flex: 1,
  },
  subRouteBar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    gap: 12,
  },
  backArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subRouteTitle: {
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  drawerUserSection: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  drawerAvatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 8,
  },
  drawerAvatarText: {
    fontSize: 22,
    fontWeight: '900',
  },
  drawerOnlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 2,
    borderColor: FIXED.white,
  },
  drawerUserName: {
    fontSize: 16,
    fontWeight: '800',
  },
  drawerUserEmail: {
    fontSize: 12,
    marginTop: 2,
  },
  drawerDivider: {
    height: 1,
    marginVertical: 12,
  },
  drawerNavList: {
    gap: 8,
  },
  drawerNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    gap: 12,
  },
  actionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerNavText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  drawerNavSub: {
    fontSize: 11,
    marginTop: 1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  logoutBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
