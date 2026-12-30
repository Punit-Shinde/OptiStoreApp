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
import { useStyles } from '../styles/useStyles';
import { appNavigatorStyles as styles } from '../styles/screens';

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
      desc: 'Profit and loss, expenses and GST',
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

  // Render Sub-Screen inside Hub
  const renderHubContent = () => {
    if (activeHubSubRoute) {
      // Standardized Sub-route Renderer with "Back to Hub" Button
      const activeItem = hubActions.find((a) => a.id === activeHubSubRoute);

      return (
        <View style={s.fill}>
          {/* Standardized Sub-route Navigation Top Bar */}
          {renderBackBar(activeItem?.title || activeHubSubRoute, () => setActiveHubSubRoute(null))}

          {/* Render Sub-Screen */}
          <View style={s.fill}>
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
      <View style={s.fill}>
        <ScrollView contentContainerStyle={styles.hubScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.hubHeaderSection}>
            <Text style={[styles.hubMainTitle, s.text]}>Operations & Management Hub</Text>
            <Text style={[styles.hubMainSub, s.textMuted]}>
              Access administrative modules, cash shifts, accounting, and compliance.
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.assistantCard, s.softPrimary]}
            activeOpacity={0.8}
            onPress={() => setAssistantVisible(true)}
            accessibilityRole="button"
          >
            <IconifyIcon name="lucide:message-circle" size={22} color={colors.primary} />
            <View style={s.fill}>
              <Text style={[styles.hubCardTitle, s.text, s.mb2]}>Store Assistant</Text>
              <Text style={[s.size12, s.textMuted]}>Ask a question or make a change by typing</Text>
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
                  s.fillSurface,
                ]}
                activeOpacity={0.8}
                onPress={() => setActiveHubSubRoute(action.id)}
              >
                <View style={styles.hubCardTop}>
                  <View style={[styles.hubIconBadge, s.fillElevated]}>
                    <IconifyIcon name={action.icon} size={22} color={colors.text} />
                  </View>
                  {action.badge && <Badge label={action.badge} variant="neutral" />}
                </View>

                <Text style={[styles.hubCardTitle, s.text]}>{action.title}</Text>
                <Text style={[styles.hubCardDesc, s.textMuted]}>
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
              onPress={() => setAccountVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Account and security"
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

      {/* 4. Global Quick Search Overlay */}
      {hubSearchActive && (
        <View style={[styles.globalSearchOverlay, s.fillCanvas]}>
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
        title="Account & Security"
        onClose={() => setAccountVisible(false)}
      >
        <View style={s.pb8}>
          {/* User Profile Card */}
          <View style={styles.drawerUserSection}>
            <View style={[styles.drawerAvatarCircle, s.fillPrimary]}>
              <Text style={[styles.drawerAvatarText, s.textOnPrimary]}>
                {userSession?.name ? userSession.name.slice(0, 2).toUpperCase() : (businessProfile.tradeName ? businessProfile.tradeName.slice(0, 2).toUpperCase() : 'OS')}
              </Text>
              <View style={[styles.drawerOnlineDot, s.fillSuccess]} />
            </View>
            <Text style={[styles.drawerUserName, s.text]}>
              {userSession?.name || businessProfile.tradeName || 'Store Manager'}
            </Text>
            <Text style={[styles.drawerUserEmail, s.textMuted]}>
              {userSession?.email || businessProfile.email || 'counter@store.local'}
            </Text>
            <Badge label={userSession?.role || 'Store Administrator'} variant="primary" style={s.mt6} />
          </View>

          <View style={[styles.drawerDivider, s.fillBorder]} />

          {/* User Navigation Options (Operational store settings strictly removed) */}
          <View style={styles.drawerNavList}>
            {/* 1. User Profile */}
            <TouchableOpacity
              style={[styles.drawerNavRow, s.fillInput]}
              onPress={() => {
                setAccountVisible(false);
                setProfileModalVisible(true);
              }}
            >
              <View style={[styles.actionIconWrap, s.softPrimary]}>
                <IconifyIcon name="lucide:user" size={18} color={colors.primary} />
              </View>
              <View style={s.fill}>
                <Text style={[styles.drawerNavText, s.text]}>User Profile</Text>
                <Text style={[styles.drawerNavSub, s.textMuted]}>Personal details & role</Text>
              </View>
              <IconifyIcon name="lucide:arrow-right" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* 2. Password */}
            <TouchableOpacity
              style={[styles.drawerNavRow, s.fillInput]}
              onPress={() => {
                setAccountVisible(false);
                setPinModalVisible(true);
              }}
            >
              <View style={[styles.actionIconWrap, s.softWarning]}>
                <IconifyIcon name="lucide:lock" size={18} color={colors.warning} />
              </View>
              <View style={s.fill}>
                <Text style={[styles.drawerNavText, s.text]}>Password & Security</Text>
                <Text style={[styles.drawerNavSub, s.textMuted]}>Set or change your password</Text>
              </View>
              <IconifyIcon name="lucide:arrow-right" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={[styles.drawerDivider, s.fillBorder]} />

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
        <RNModal visible animationType="slide" onRequestClose={() => setBillToReview(null)}>
          <ScanReviewScreen scanResult={billToReview} onClose={() => setBillToReview(null)} onSaved={() => setBillToReview(null)} />
        </RNModal>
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
