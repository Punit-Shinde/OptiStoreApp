import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  BackHandler,
  Platform,
} from 'react-native';
import { useAppStore } from '../lib/store';
import { POSScreen } from '../screens/POSScreen';
import { InventoryScreen } from '../screens/InventoryScreen';
import { KhataScreen } from '../screens/KhataScreen';
import { AccountingScreen } from '../screens/AccountingScreen';
import { CashRegisterScreen } from '../screens/CashRegisterScreen';
import { PayrollScreen } from '../screens/PayrollScreen';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { CollaboratorsScreen } from '../screens/CollaboratorsScreen';
import { AccountScreen } from '../screens/AccountScreen';
import { PlansScreen } from '../screens/PlansScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { IconifyIcon, type IconifyName } from '../components/ui/IconifyIcon';
import { HubSearchPanel } from '../components/HubSearchPanel';
import { getDatabase } from '../lib/db';
import { checkBackupHealth, type BackupHealthResult } from '../lib/watchdog';

export type PrimaryTab = 'POS' | 'Inventory' | 'Register' | 'Khata' | 'Hub';

export type HubSubRoute =
  | 'Accounting'
  | 'CashRegister'
  | 'Payroll'
  | 'Analytics'
  | 'Settings'
  | 'Collaborators';

export const AppNavigator: React.FC = () => {
  const {
    colors,
    themeMode,
    businessProfile,
    businessType,
    isLoaded,
    products,
    invoices,
    customers,
    isAuthenticated,
    userSession,
    logout,
    activeTab,
    setActiveTab,
    featureFlags,
    t,
  } = useAppStore();

  const isDarkMode =
    colors.background === '#09090B' ||
    colors.text === '#FAFAFA' ||
    themeMode === 'dark';

  // Core Navigation State (Phase 2 Spec)
  const [activeHubSubRoute, setActiveHubSubRoute] = useState<HubSubRoute | null>(null);
  const [alertsVisible, setAlertsVisible] = useState<boolean>(false);
  const [accountVisible, setAccountVisible] = useState<boolean>(false);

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
  const [plansModalVisible, setPlansModalVisible] = useState<boolean>(false);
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

  // Safety fallback: redirect disabled tabs to POS
  useEffect(() => {
    if (activeTab === 'Register' && !featureFlags.enableCashRegister) {
      setActiveTab('POS');
    }
    if (activeTab === 'Khata' && !featureFlags.enableKhataCRM) {
      setActiveTab('POS');
    }
  }, [featureFlags.enableCashRegister, featureFlags.enableKhataCRM, activeTab]);

  // Alerts Calculation (low-stock, pending invoices & backup watchdog)
  const lowStockItems = products.filter((p) => p.stockQuantity <= p.reorderLevel);
  const pendingInvoices = invoices.filter((i) => i.status === 'Pending');
  const overdueCustomers = customers.filter((c) => (c.currentBalance || 0) > 0);
  const alertsCount =
    lowStockItems.length + pendingInvoices.length + (backupHealth.isHealthy ? 0 : 1);

  // Search Navigation Handlers
  const handleNavigateTab = (tab: PrimaryTab, subRoute?: HubSubRoute | null) => {
    setHubSearchActive(false);
    setHubSearchQuery('');
    setActiveTab(tab);
    if (subRoute !== undefined) {
      setActiveHubSubRoute(subRoute);
    }
  };

  const handleOpenModal = (modal: 'profile' | 'plans' | 'pin') => {
    setHubSearchActive(false);
    setHubSearchQuery('');
    if (modal === 'profile') setProfileModalVisible(true);
    if (modal === 'plans') setPlansModalVisible(true);
    if (modal === 'pin') setPinModalVisible(true);
  };

  // Hardware Android Back Button Handler
  useEffect(() => {
    const onBackPress = () => {
      if (hubSearchActive) {
        setHubSearchActive(false);
        setHubSearchQuery('');
        return true;
      }
      if (profileModalVisible) {
        setProfileModalVisible(false);
        return true;
      }
      if (plansModalVisible) {
        setPlansModalVisible(false);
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
      if (activeTab !== 'POS') {
        setActiveTab('POS');
        return true;
      }
      return false; // Let OS exit app
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [
    hubSearchActive,
    profileModalVisible,
    plansModalVisible,
    pinModalVisible,
    alertsVisible,
    accountVisible,
    activeHubSubRoute,
    activeTab,
  ]);

  if (!isLoaded) {
    return (
      <SafeAreaView style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.text }]}>Loading OptiStore Engine...</Text>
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

  // Hub Action Items (2-Column Grid)
  const hubActions: {
    id: HubSubRoute;
    title: string;
    desc: string;
    icon: IconifyName;
    badge?: string;
  }[] = [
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
    {
      id: 'Collaborators',
      title: 'Collaborators',
      desc: 'Multi-user roles, staff access permissions & invites',
      icon: 'lucide:shield',
      badge: 'Access',
    },
  ];

  // Render Sub-Screen inside Hub
  const renderHubContent = () => {
    if (activeHubSubRoute) {
      // Standardized Sub-route Renderer with "Back to Hub" Button
      const activeItem = hubActions.find((a) => a.id === activeHubSubRoute);

      return (
        <View style={{ flex: 1 }}>
          {/* Standardized Sub-route Navigation Top Bar */}
          <View
            style={[
              styles.subRouteBar,
              { backgroundColor: colors.surface, borderBottomColor: colors.border },
            ]}
          >
            <TouchableOpacity
              style={[styles.backArrowBtn, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
              onPress={() => setActiveHubSubRoute(null)}
              activeOpacity={0.7}
            >
              <IconifyIcon name="lucide:arrow-left" size={18} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.subRouteTitle, { color: colors.text }]} numberOfLines={1}>
              {activeItem?.title || activeHubSubRoute}
            </Text>
          </View>

          {/* Render Sub-Screen */}
          <View style={{ flex: 1 }}>
            {activeHubSubRoute === 'Accounting' && <AccountingScreen />}
            {activeHubSubRoute === 'CashRegister' && <CashRegisterScreen />}
            {activeHubSubRoute === 'Payroll' && <PayrollScreen />}
            {activeHubSubRoute === 'Analytics' && <AnalyticsScreen />}
            {activeHubSubRoute === 'Settings' && <SettingsScreen />}
            {activeHubSubRoute === 'Collaborators' && <CollaboratorsScreen />}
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

          {/* 2-Column Action Grid */}
          <View style={styles.hubGrid}>
            {hubActions.map((action) => (
              <TouchableOpacity
                key={action.id}
                style={[
                  styles.hubGridCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => setActiveHubSubRoute(action.id)}
              >
                <View style={styles.hubCardTop}>
                  <View style={[styles.hubIconBadge, { backgroundColor: colors.primaryLight }]}>
                    <IconifyIcon name={action.icon} size={22} color={colors.primary} />
                  </View>
                  {action.badge && <Badge label={action.badge} variant="neutral" />}
                </View>

                <Text style={[styles.hubCardTitle, { color: colors.text }]}>{action.title}</Text>
                <Text style={[styles.hubCardDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                  {action.desc}
                </Text>

                <View style={styles.hubCardArrowRow}>
                  <Text style={[styles.hubCardArrowText, { color: colors.primary }]}>Open Module</Text>
                  <IconifyIcon name="lucide:arrow-right" size={14} color={colors.primary} />
                </View>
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
      case 'POS':
        return <POSScreen />;
      case 'Inventory':
        return <InventoryScreen />;
      case 'Register':
        return <CashRegisterScreen />;
      case 'Khata':
        return <KhataScreen />;
      case 'Hub':
        return renderHubContent();
      default:
        return <POSScreen />;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />

      {/* 1. Header Bar Reorganization */}
      <View
        style={[
          styles.headerWrapper,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.topNavbar}>
          {/* Left Brand Cluster (Resets to POS on press) */}
          <TouchableOpacity
            style={styles.brandCluster}
            activeOpacity={0.7}
            onPress={() => {
              setActiveTab('POS');
              setActiveHubSubRoute(null);
            }}
          >
            <Text style={[styles.brandTitle, { color: colors.text }]} numberOfLines={1}>
              {businessProfile.tradeName || 'Choudhary Enterprises'}
            </Text>
            <View style={[styles.verticalBadge, { backgroundColor: colors.primaryLight }]}>
              <Text style={[styles.verticalBadgeText, { color: colors.primary }]}>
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
              {alertsCount > 0 && <View style={styles.alertIndicatorDot} />}
            </TouchableOpacity>

            {/* User Avatar Badge */}
            <TouchableOpacity
              style={[styles.headerAvatarBtn, { backgroundColor: colors.primary }]}
              activeOpacity={0.8}
              onPress={() => setAccountVisible(true)}
            >
              <Text style={[styles.headerAvatarText, { color: colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF' }]}>
                {userSession?.name ? userSession.name.slice(0, 2).toUpperCase() : 'BW'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 2. Main Screen Viewport */}
      <View style={styles.content}>{renderPrimaryContent()}</View>

      {/* 3. Fixed Bottom-Anchored 5-Tab Bar */}
      <View
        style={[
          styles.bottomTabBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
          },
        ]}
      >
        {/* Tab 1: 🛒 POS */}
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'POS' && styles.activeTabBtn]}
          onPress={() => {
            setActiveTab('POS');
            setActiveHubSubRoute(null);
          }}
          activeOpacity={0.8}
        >
          <IconifyIcon
            name="lucide:shopping-bag"
            size={20}
            color={activeTab === 'POS' ? colors.primary : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'POS' ? colors.primary : colors.textSecondary },
              activeTab === 'POS' && styles.activeTabLabel,
            ]}
          >
            {t.navigation.pos}
          </Text>
        </TouchableOpacity>

        {/* Tab 2: 📦 Inventory */}
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'Inventory' && styles.activeTabBtn]}
          onPress={() => {
            setActiveTab('Inventory');
            setActiveHubSubRoute(null);
          }}
          activeOpacity={0.8}
        >
          <IconifyIcon
            name="lucide:box"
            size={20}
            color={activeTab === 'Inventory' ? colors.primary : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'Inventory' ? colors.primary : colors.textSecondary },
              activeTab === 'Inventory' && styles.activeTabLabel,
            ]}
          >
            {t.navigation.inventory}
          </Text>
        </TouchableOpacity>

        {/* Tab 3: 💵 Cash Register (conditionally rendered) */}
        {featureFlags.enableCashRegister && (
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'Register' && styles.activeTabBtn]}
            onPress={() => {
              setActiveTab('Register');
              setActiveHubSubRoute(null);
            }}
            activeOpacity={0.8}
          >
            <IconifyIcon
              name="lucide:wallet"
              size={20}
              color={activeTab === 'Register' ? colors.primary : colors.textSecondary}
            />
            <Text
              style={[
                styles.tabLabel,
                { color: activeTab === 'Register' ? colors.primary : colors.textSecondary },
                activeTab === 'Register' && styles.activeTabLabel,
              ]}
            >
              {t.navigation.register}
            </Text>
          </TouchableOpacity>
        )}

        {/* Tab 4: 👥 Khata (conditionally rendered) */}
        {featureFlags.enableKhataCRM && (
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'Khata' && styles.activeTabBtn]}
            onPress={() => {
              setActiveTab('Khata');
              setActiveHubSubRoute(null);
            }}
            activeOpacity={0.8}
          >
            <IconifyIcon
              name="lucide:users"
              size={20}
              color={activeTab === 'Khata' ? colors.primary : colors.textSecondary}
            />
            <Text
              style={[
                styles.tabLabel,
                { color: activeTab === 'Khata' ? colors.primary : colors.textSecondary },
                activeTab === 'Khata' && styles.activeTabLabel,
              ]}
            >
              {t.navigation.khata}
            </Text>
          </TouchableOpacity>
        )}

        {/* Tab 5: Hub */}
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'Hub' && styles.activeTabBtn]}
          onPress={() => {
            setActiveTab('Hub');
            setActiveHubSubRoute(null);
          }}
          activeOpacity={0.8}
        >
          <IconifyIcon
            name="lucide:grid"
            size={20}
            color={activeTab === 'Hub' ? colors.primary : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'Hub' ? colors.primary : colors.textSecondary },
              activeTab === 'Hub' && styles.activeTabLabel,
            ]}
          >
            {t.navigation.hub}
          </Text>
        </TouchableOpacity>
      </View>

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
              <Text style={[styles.drawerAvatarText, { color: colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF' }]}>
                {userSession?.name ? userSession.name.slice(0, 2).toUpperCase() : 'BW'}
              </Text>
              <View style={styles.drawerOnlineDot} />
            </View>
            <Text style={[styles.drawerUserName, { color: colors.text }]}>
              {userSession?.name || 'Bruce Wayne (Store Admin)'}
            </Text>
            <Text style={[styles.drawerUserEmail, { color: colors.textSecondary }]}>
              {userSession?.email || 'admin@wayne-enterprises.com'}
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

            {/* 2. Subscription Plan */}
            <TouchableOpacity
              style={[styles.drawerNavRow, { backgroundColor: colors.inputBg }]}
              onPress={() => {
                setAccountVisible(false);
                setPlansModalVisible(true);
              }}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: colors.successLight }]}>
                <IconifyIcon name="lucide:credit-card" size={18} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.drawerNavText, { color: colors.text }]}>Subscription Plan</Text>
                <Text style={[styles.drawerNavSub, { color: colors.textSecondary }]}>Pro Enterprise • Renews 2027</Text>
              </View>
              <IconifyIcon name="lucide:arrow-right" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* 3. Master PIN Settings */}
            <TouchableOpacity
              style={[styles.drawerNavRow, { backgroundColor: colors.inputBg }]}
              onPress={() => {
                setAccountVisible(false);
                setPinModalVisible(true);
              }}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: 'rgba(234, 179, 8, 0.15)' }]}>
                <IconifyIcon name="lucide:lock" size={18} color="#EAB308" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.drawerNavText, { color: colors.text }]}>Master PIN & Security</Text>
                <Text style={[styles.drawerNavSub, { color: colors.textSecondary }]}>Terminal lock & 2FA controls</Text>
              </View>
              <IconifyIcon name="lucide:arrow-right" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={[styles.drawerDivider, { backgroundColor: colors.divider }]} />

          {/* Logout Button */}
          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.8}
            onPress={() => {
              setAccountVisible(false);
              logout();
            }}
          >
            <IconifyIcon name="lucide:log-out" size={18} color="#EF4444" />
            <Text style={styles.logoutBtnText}>Log Out from Device</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* System Notifications & Alerts Modal */}
      <Modal
        visible={alertsVisible}
        title={`Operational Alerts (${alertsCount})`}
        onClose={() => setAlertsVisible(false)}
      >
        <View style={{ paddingBottom: 8 }}>
          {alertsCount === 0 ? (
            <View style={{ alignItems: 'center', padding: 24 }}>
              <IconifyIcon name="lucide:sparkles" size={32} color={colors.success} />
              <Text style={[styles.notifTitle, { color: colors.text, marginTop: 8 }]}>All Systems Normal</Text>
              <Text style={[styles.notifSub, { color: colors.textSecondary, textAlign: 'center', marginTop: 4 }]}>
                No low stock alerts or pending payments requiring attention.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {!backupHealth.isHealthy && (
                <View>
                  <View style={styles.alertHeaderRow}>
                    <IconifyIcon name="lucide:cloud-off" size={16} color="#EF4444" />
                    <Text style={[styles.alertHeaderTitle, { color: '#EF4444' }]}>
                      Cloud Protection Alert
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.notifCard, { backgroundColor: 'rgba(239, 68, 68, 0.08)', borderColor: '#EF4444', borderWidth: 1 }]}
                    onPress={() => {
                      setAlertsVisible(false);
                      setActiveTab('Hub');
                      setActiveHubSubRoute('Settings');
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <IconifyIcon name="lucide:alert-triangle" size={14} color={colors.danger} />
                        <Text style={[styles.notifItemTitle, { color: colors.danger, fontWeight: '800' }]}>
                          Cloud Backup Overdue
                        </Text>
                      </View>
                      <Text style={[styles.notifItemSub, { color: colors.text, marginTop: 3 }]}>
                        Last successful backup was{' '}
                        {backupHealth.hoursElapsed === Infinity
                          ? 'never recorded'
                          : `${backupHealth.hoursElapsed} hours ago`}
                        . Ensure internet connectivity or run a manual backup in Store Settings.
                      </Text>
                    </View>
                    <Badge label="BACKUP NOW" variant="danger" />
                  </TouchableOpacity>
                </View>
              )}

              {lowStockItems.length > 0 && (
                <View>
                  <View style={styles.alertHeaderRow}>
                    <IconifyIcon name="lucide:alert-triangle" size={16} color="#EF4444" />
                    <Text style={[styles.alertHeaderTitle, { color: '#EF4444' }]}>
                      Low Stock Items ({lowStockItems.length})
                    </Text>
                  </View>
                  {lowStockItems.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.notifCard, { backgroundColor: colors.inputBg }]}
                      onPress={() => {
                        setAlertsVisible(false);
                        setActiveTab('Inventory');
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.notifItemTitle, { color: colors.text }]}>{p.name}</Text>
                        <Text style={[styles.notifItemSub, { color: colors.textSecondary }]}>
                          Stock: {p.stockQuantity} {p.unit} (Reorder: {p.reorderLevel})
                        </Text>
                      </View>
                      <Badge label={p.stockQuantity === 0 ? 'OUT OF STOCK' : 'LOW STOCK'} variant="danger" />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {pendingInvoices.length > 0 && (
                <View style={{ marginTop: 8 }}>
                  <View style={styles.alertHeaderRow}>
                    <IconifyIcon name="lucide:receipt" size={16} color="#F59E0B" />
                    <Text style={[styles.alertHeaderTitle, { color: '#F59E0B' }]}>
                      Pending Invoices ({pendingInvoices.length})
                    </Text>
                  </View>
                  {pendingInvoices.map((inv) => (
                    <TouchableOpacity
                      key={inv.id}
                      style={[styles.notifCard, { backgroundColor: colors.inputBg }]}
                      onPress={() => {
                        setAlertsVisible(false);
                        setActiveTab('POS');
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.notifItemTitle, { color: colors.text }]}>{inv.invoiceNumber}</Text>
                        <Text style={[styles.notifItemSub, { color: colors.textSecondary }]}>
                          {inv.customerName} • {inv.date}
                        </Text>
                      </View>
                      <Text style={[styles.notifPrice, { color: '#F59E0B' }]}>₹{inv.totalAmount.toFixed(2)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      </Modal>

      {/* User Profile View Modal */}
      <Modal
        visible={profileModalVisible}
        title="User Profile & Credentials"
        onClose={() => setProfileModalVisible(false)}
      >
        <AccountScreen />
      </Modal>

      {/* Subscription Plans Modal */}
      <Modal
        visible={plansModalVisible}
        title="Plans & Subscriptions"
        onClose={() => setPlansModalVisible(false)}
      >
        <PlansScreen />
      </Modal>

      {/* Master PIN & Security Modal */}
      <Modal
        visible={pinModalVisible}
        title="Master PIN & Terminal Security"
        onClose={() => setPinModalVisible(false)}
      >
        <AccountScreen />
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '700',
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
    backgroundColor: '#EF4444',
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
  hubGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  hubGridCard: {
    width: '48%',
    borderRadius: 14,
    borderWidth: 1,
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
  hubCardArrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
  },
  hubCardArrowText: {
    fontSize: 11.5,
    fontWeight: '800',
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
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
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
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    gap: 8,
  },
  logoutBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '800',
  },
  alertHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  alertHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
  },
  notifTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  notifSub: {
    fontSize: 12,
  },
  notifItemTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  notifItemSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  notifPrice: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
