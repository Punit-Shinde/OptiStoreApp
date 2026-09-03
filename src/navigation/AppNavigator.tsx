import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TextInput,
} from 'react-native';
import { useAppStore } from '../lib/store';
import { DashboardScreen } from '../screens/DashboardScreen';
import { BillingScreen } from '../screens/BillingScreen';
import { InventoryScreen } from '../screens/InventoryScreen';
import { ProductsScreen } from '../screens/ProductsScreen';
import { SuppliersScreen } from '../screens/SuppliersScreen';
import { CustomersScreen } from '../screens/CustomersScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { AccountScreen } from '../screens/AccountScreen';
import { CollaboratorsScreen } from '../screens/CollaboratorsScreen';
import { PlansScreen } from '../screens/PlansScreen';
import { AccountingScreen } from '../screens/AccountingScreen';
import { PayrollScreen } from '../screens/PayrollScreen';
import { CashRegisterScreen } from '../screens/CashRegisterScreen';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { IconifyIcon, type IconifyName } from '../components/ui/IconifyIcon';

export type TabName =
  | 'Dashboard'
  | 'Billing'
  | 'Inventory'
  | 'Products'
  | 'Suppliers'
  | 'Customers'
  | 'Accounting'
  | 'Payroll'
  | 'CashRegister'
  | 'Analytics'
  | 'Settings'
  | 'Account'
  | 'Collaborators'
  | 'Plans';

export const AppNavigator: React.FC = () => {
  const { colors, businessProfile, isLoaded, products, invoices, customers, setThemeMode, isAuthenticated, logout } = useAppStore();
  const [activeTab, setActiveTab] = useState<TabName>('Dashboard');

  // Modals for Search, All-Pages Menu, Notifications, and Account Drawer
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [menuModalVisible, setMenuModalVisible] = useState(false);
  const [menuDropdownOpen, setMenuDropdownOpen] = useState(false);
  const [notificationsModalVisible, setNotificationsModalVisible] = useState(false);
  const [accountDrawerVisible, setAccountDrawerVisible] = useState(false);

  // Global Search state
  const [searchQuery, setSearchQuery] = useState('');

  if (!isLoaded) {
    return (
      <SafeAreaView style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.text }]}>Loading OptiStore Mobile...</Text>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  const isLightMode = colors.background === '#FFFFFF';

  // Floating Nav Dynamic Theme Colors
  const navPillBg = isLightMode ? '#FFFFFF' : '#171717';
  const navPillBorder = isLightMode ? '#E5E5E5' : '#282828';

  const navActiveCircleBg = isLightMode ? '#171717' : '#FFFFFF';
  const navActiveIconColor = isLightMode ? '#FFFFFF' : '#000000';

  const navInactiveCircleBg = isLightMode ? '#F5F5F5' : '#262626';
  const navInactiveIconColor = isLightMode ? '#171717' : '#FFFFFF';

  // System Notifications calculation
  const lowStockItems = products.filter((p) => p.stockQuantity <= p.reorderLevel);
  const pendingInvoices = invoices.filter((i) => i.status === 'Pending');
  const totalNotifications = lowStockItems.length + pendingInvoices.length;

  const moduleOptions: { id: TabName; label: string; icon: IconifyName; desc: string; tag: string }[] = [
    { id: 'Dashboard', label: 'Home Screen (Dashboard)', icon: 'bitcoin-icons:home-outline', desc: 'Real-time sales & stock summary', tag: 'Home' },
    { id: 'Billing', label: 'Sales / POS Module', icon: 'lucide:shopping-bag', desc: 'BillingScreen POS checkout & invoices', tag: 'Sales' },
    { id: 'Inventory', label: 'Inventory Module', icon: 'lucide:box', desc: 'InventoryScreen + Products catalog', tag: 'Stock' },
    { id: 'Suppliers', label: 'Supplier Management Module', icon: 'lucide:truck', desc: 'SuppliersScreen management & orders', tag: 'Suppliers' },
    { id: 'Customers', label: 'Customer Ledger Module', icon: 'lucide:users', desc: 'CustomersScreen CRM, credit & dues', tag: 'Ledger' },
    { id: 'Accounting', label: 'Accounting Module', icon: 'lucide:calculator', desc: 'P&L, Expenses, GST & General Ledger', tag: 'Finance' },
    { id: 'Payroll', label: 'Payroll Module', icon: 'lucide:user', desc: 'Staff wages, attendance & advances', tag: 'Payroll' },
    { id: 'CashRegister', label: 'Cash Register Module', icon: 'lucide:wallet', desc: 'Daily cash position & verification', tag: 'Cash' },
    { id: 'Analytics', label: 'Analytics Module', icon: 'lucide:bar-chart-2', desc: 'Business intelligence & trends', tag: 'Analytics' },
    { id: 'Settings', label: 'Settings Module', icon: 'bitcoin-icons:settings-outline', desc: 'Business settings & preferences', tag: 'Settings' },
  ];

  const pagesList: { id: TabName; label: string; icon: IconifyName; desc: string; badge?: string }[] = [
    ...moduleOptions.map(m => ({ id: m.id, label: m.label, icon: m.icon, desc: m.desc, badge: m.tag })),
    { id: 'Products', label: 'Products Catalog', icon: 'lucide:tag', desc: 'Manage SKUs, prices & classification' },
    { id: 'Account', label: 'Account & Profile', icon: 'lucide:user', desc: 'Personal profile & security' },
    { id: 'Collaborators', label: 'Team & Collaborators', icon: 'lucide:shield', desc: 'Roles & invite management' },
    { id: 'Plans', label: 'Plans & Subscriptions', icon: 'lucide:credit-card', desc: 'Pricing & billing plans' },
  ];

  const quickActionsList = [
    {
      id: 'create_bill',
      label: 'Create New Bill / Sales Invoice',
      icon: 'lucide:plus' as const,
      action: () => {
        setSearchModalVisible(false);
        setActiveTab('Billing');
      },
    },
    {
      id: 'add_product',
      label: 'Add New Product to Catalog',
      icon: 'lucide:tag' as const,
      action: () => {
        setSearchModalVisible(false);
        setActiveTab('Products');
      },
    },
    {
      id: 'add_supplier',
      label: 'Add New Supplier Contact',
      icon: 'lucide:truck' as const,
      action: () => {
        setSearchModalVisible(false);
        setActiveTab('Suppliers');
      },
    },
    {
      id: 'add_customer',
      label: 'Add New Customer Profile',
      icon: 'lucide:users' as const,
      action: () => {
        setSearchModalVisible(false);
        setActiveTab('Customers');
      },
    },
    {
      id: 'toggle_theme',
      label: 'Toggle Light / Dark Mode',
      icon: isLightMode ? ('lucide:moon' as const) : ('lucide:sun' as const),
      action: () => {
        setThemeMode(isLightMode ? 'dark' : 'light');
      },
    },
  ];

  // Filtered items for Global Search
  const query = searchQuery.trim().toLowerCase();

  const matchingPages = query
    ? pagesList.filter(
        (p) =>
          p.label.toLowerCase().includes(query) ||
          p.desc.toLowerCase().includes(query) ||
          p.id.toLowerCase().includes(query)
      )
    : pagesList;

  const matchingActions = query
    ? quickActionsList.filter(
        (a) => a.label.toLowerCase().includes(query) || a.id.toLowerCase().includes(query)
      )
    : quickActionsList;

  const matchingProducts = query
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.sku.toLowerCase().includes(query) ||
          p.category.toLowerCase().includes(query)
      )
    : [];

  const matchingInvoices = query
    ? invoices.filter(
        (i) =>
          i.invoiceNumber.toLowerCase().includes(query) ||
          i.customerName.toLowerCase().includes(query)
      )
    : [];

  const matchingCustomers = query
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(query) ||
          c.phone.includes(query) ||
          (c.email && c.email.toLowerCase().includes(query))
      )
    : [];

  const renderScreen = () => {
    switch (activeTab) {
      case 'Billing':
        return <BillingScreen />;
      case 'Inventory':
        return <InventoryScreen />;
      case 'Products':
        return <ProductsScreen />;
      case 'Suppliers':
        return <SuppliersScreen />;
      case 'Customers':
        return <CustomersScreen />;
      case 'Accounting':
        return <AccountingScreen />;
      case 'Payroll':
        return <PayrollScreen />;
      case 'CashRegister':
        return <CashRegisterScreen />;
      case 'Analytics':
        return <AnalyticsScreen />;
      case 'Settings':
        return <SettingsScreen />;
      case 'Account':
        return <AccountScreen />;
      case 'Collaborators':
        return <CollaboratorsScreen />;
      case 'Plans':
        return <PlansScreen />;
      case 'Dashboard':
      default:
        return (
          <DashboardScreen
            navigation={{
              navigate: (tab: TabName) => setActiveTab(tab),
            }}
          />
        );
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />

      {/* Top Header Navbar */}
      <View style={[styles.topNavbar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.brandRow} onPress={() => setActiveTab('Dashboard')}>
          <Text style={[styles.brandLogo, { color: colors.primary }]}>OptiStore</Text>
          <Text style={[styles.storeName, { color: colors.textSecondary }]}>
            • {businessProfile.tradeName}
          </Text>
        </TouchableOpacity>

        {/* Right Header Avatar Badge */}
        <TouchableOpacity
          style={[styles.headerAvatarBtn, { backgroundColor: '#156DFF' }]}
          activeOpacity={0.8}
          onPress={() => setAccountDrawerVisible(true)}
        >
          <Text style={styles.headerAvatarText}>BW</Text>
        </TouchableOpacity>
      </View>

      {/* Main Screen Content */}
      <View style={styles.content}>{renderScreen()}</View>

      {/* Floating 5-Button Pill Navigation Bar */}
      <View style={styles.floatingNavContainer}>
        <View
          style={[
            styles.floatingPillBar,
            {
              backgroundColor: navPillBg,
              borderColor: navPillBorder,
              shadowColor: '#000000',
              shadowOpacity: isLightMode ? 0.12 : 0.35,
            },
          ]}
        >
          {/* Button 1: Home */}
          {(() => {
            const isActive = activeTab === 'Dashboard' && !searchModalVisible && !menuModalVisible && !notificationsModalVisible;
            return (
              <TouchableOpacity
                style={[
                  styles.navCircleBtn,
                  { backgroundColor: isActive ? navActiveCircleBg : navInactiveCircleBg },
                ]}
                onPress={() => {
                  setActiveTab('Dashboard');
                  setSearchModalVisible(false);
                  setMenuModalVisible(false);
                  setNotificationsModalVisible(false);
                }}
              >
                <IconifyIcon
                  name="bitcoin-icons:home-outline"
                  size={22}
                  color={isActive ? navActiveIconColor : navInactiveIconColor}
                />
              </TouchableOpacity>
            );
          })()}

          {/* Button 2: Global Search */}
          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              { backgroundColor: searchModalVisible ? navActiveCircleBg : navInactiveCircleBg },
            ]}
            onPress={() => setSearchModalVisible(true)}
          >
            <IconifyIcon
              name="bitcoin-icons:search-outline"
              size={22}
              color={searchModalVisible ? navActiveIconColor : navInactiveIconColor}
            />
          </TouchableOpacity>

          {/* Button 3: All Pages Menu */}
          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              { backgroundColor: menuModalVisible ? navActiveCircleBg : navInactiveCircleBg },
            ]}
            onPress={() => setMenuModalVisible(true)}
          >
            <IconifyIcon
              name="bitcoin-icons:menu-outline"
              size={22}
              color={menuModalVisible ? navActiveIconColor : navInactiveIconColor}
            />
          </TouchableOpacity>

          {/* Button 4: Notifications */}
          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              { backgroundColor: notificationsModalVisible ? navActiveCircleBg : navInactiveCircleBg },
            ]}
            onPress={() => setNotificationsModalVisible(true)}
          >
            <View style={{ position: 'relative' }}>
              <IconifyIcon
                name="bitcoin-icons:notification-outline"
                size={22}
                color={notificationsModalVisible ? navActiveIconColor : navInactiveIconColor}
              />
              {totalNotifications > 0 && <View style={styles.redDotBadge} />}
            </View>
          </TouchableOpacity>

          {/* Button 5: Settings */}
          {(() => {
            const isActive = activeTab === 'Settings' && !searchModalVisible && !menuModalVisible && !notificationsModalVisible;
            return (
              <TouchableOpacity
                style={[
                  styles.navCircleBtn,
                  { backgroundColor: isActive ? navActiveCircleBg : navInactiveCircleBg },
                ]}
                onPress={() => {
                  setActiveTab('Settings');
                  setSearchModalVisible(false);
                  setMenuModalVisible(false);
                  setNotificationsModalVisible(false);
                }}
              >
                <IconifyIcon
                  name="bitcoin-icons:settings-outline"
                  size={22}
                  color={isActive ? navActiveIconColor : navInactiveIconColor}
                />
              </TouchableOpacity>
            );
          })()}
        </View>
      </View>

      {/* Account Dropdown / Drawer Modal (Matching Screenshot) */}
      <Modal
        visible={accountDrawerVisible}
        title="ACCOUNT"
        onClose={() => setAccountDrawerVisible(false)}
      >
        <ScrollView style={{ maxHeight: 520 }} showsVerticalScrollIndicator={false}>
          {/* User Profile Header */}
          <View style={styles.drawerUserSection}>
            <View style={styles.drawerAvatarWrap}>
              <View style={styles.drawerAvatarCircle}>
                <Text style={styles.drawerAvatarText}>BW</Text>
              </View>
              {/* Green online badge */}
              <View style={styles.drawerOnlineDot} />
            </View>
            <Text style={[styles.drawerUserName, { color: colors.text }]}>Bruce Wayne (Batman)</Text>
            <Text style={[styles.drawerUserEmail, { color: colors.textSecondary }]}>batman@wayne.com</Text>
          </View>

          <View style={[styles.drawerDivider, { backgroundColor: colors.divider }]} />

          {/* Navigation Options */}
          <View style={styles.drawerNavList}>
            {/* 1. Profile */}
            <TouchableOpacity
              style={styles.drawerNavRow}
              onPress={() => {
                setAccountDrawerVisible(false);
                setActiveTab('Account');
              }}
            >
              <IconifyIcon name="lucide:user" size={18} color={colors.textSecondary} />
              <Text style={[styles.drawerNavText, { color: colors.text }]}>Profile</Text>
            </TouchableOpacity>

            {/* 2. Subscriptions */}
            <TouchableOpacity
              style={styles.drawerNavRow}
              onPress={() => {
                setAccountDrawerVisible(false);
                setActiveTab('Plans');
              }}
            >
              <IconifyIcon name="lucide:credit-card" size={18} color={colors.textSecondary} />
              <Text style={[styles.drawerNavText, { color: colors.text }]}>Subscriptions</Text>
            </TouchableOpacity>

            {/* 3. Account Settings */}
            <TouchableOpacity
              style={styles.drawerNavRow}
              onPress={() => {
                setAccountDrawerVisible(false);
                setActiveTab('Settings');
              }}
            >
              <IconifyIcon name="bitcoin-icons:settings-outline" size={18} color={colors.textSecondary} />
              <Text style={[styles.drawerNavText, { color: colors.text }]}>Account Settings</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.drawerDivider, { backgroundColor: colors.divider }]} />

          {/* Promotional Upgrade Card */}
          <View style={styles.promoCard}>
            {/* 35% OFF Badge */}
            <View style={styles.promoBadge}>
              <Text style={styles.promoBadgeText}>35% OFF</Text>
            </View>

            <Text style={styles.promoTitle}>Power up Productivity!</Text>
            <Text style={styles.promoDesc}>Unlock multi-tenant warehouses and priority support.</Text>

            <TouchableOpacity
              style={styles.upgradeBtn}
              activeOpacity={0.88}
              onPress={() => {
                setAccountDrawerVisible(false);
                setActiveTab('Plans');
              }}
            >
              <Text style={styles.upgradeBtnText}>Upgrade to Pro →</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.drawerDivider, { backgroundColor: colors.divider }]} />

          {/* Logout Button */}
          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.8}
            onPress={() => {
              setAccountDrawerVisible(false);
              logout();
            }}
          >
            <IconifyIcon name="lucide:log-out" size={16} color="#E82628" />
            <Text style={styles.logoutBtnText}>Logout</Text>
          </TouchableOpacity>
        </ScrollView>
      </Modal>

      {/* Command Palette Global Search Modal */}
      <Modal
        visible={searchModalVisible}
        title="Command Palette Search"
        onClose={() => setSearchModalVisible(false)}
      >
        <View style={[styles.cmdSearchBar, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
          <IconifyIcon name="bitcoin-icons:search-outline" size={18} color={colors.textTertiary} />
          <TextInput
            placeholder="Search pages, products, customers, invoices, settings..."
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
            style={[styles.cmdSearchInput, { color: colors.text }]}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
              <Text style={{ color: colors.textSecondary, fontWeight: '700', fontSize: 12 }}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
          {!query ? (
            <View>
              {/* CATEGORY 1: PAGES & VIEWS */}
              <Text style={[styles.categoryHeader, { color: colors.textSecondary }]}>PAGES & VIEWS</Text>
              {pagesList.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.cmdRow, { borderBottomColor: colors.divider }]}
                  onPress={() => {
                    setActiveTab(p.id);
                    setSearchModalVisible(false);
                  }}
                >
                  <View style={[styles.cmdIconBadge, { backgroundColor: colors.primaryLight }]}>
                    <IconifyIcon name={p.icon} size={18} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.cmdTitle, { color: colors.text }]}>{p.label}</Text>
                  </View>
                </TouchableOpacity>
              ))}

              {/* CATEGORY 2: ACTIONS & TOOLS */}
              <Text style={[styles.categoryHeader, { color: colors.textSecondary, marginTop: 16 }]}>ACTIONS & TOOLS</Text>
              {quickActionsList.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={[styles.cmdRow, { borderBottomColor: colors.divider }]}
                  onPress={a.action}
                >
                  <View style={[styles.cmdIconBadge, { backgroundColor: colors.successLight }]}>
                    <IconifyIcon name={a.icon} size={16} color={colors.success} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.cmdTitle, { color: colors.text }]}>{a.label}</Text>
                  </View>
                  <Badge label="Action" variant="neutral" />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View>
              {/* Matching Pages & Views */}
              {matchingPages.length > 0 && (
                <View style={styles.searchSection}>
                  <Text style={[styles.categoryHeader, { color: colors.primary }]}>
                    PAGES & VIEWS ({matchingPages.length})
                  </Text>
                  {matchingPages.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.cmdRow, { borderBottomColor: colors.divider }]}
                      onPress={() => {
                        setActiveTab(p.id);
                        setSearchModalVisible(false);
                      }}
                    >
                      <View style={[styles.cmdIconBadge, { backgroundColor: colors.primaryLight }]}>
                        <IconifyIcon name={p.icon} size={18} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.cmdTitle, { color: colors.text }]}>{p.label}</Text>
                        <Text style={[styles.cmdSub, { color: colors.textSecondary }]}>{p.desc}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Matching Actions & Tools */}
              {matchingActions.length > 0 && (
                <View style={styles.searchSection}>
                  <Text style={[styles.categoryHeader, { color: colors.success }]}>
                    ACTIONS & TOOLS ({matchingActions.length})
                  </Text>
                  {matchingActions.map((a) => (
                    <TouchableOpacity
                      key={a.id}
                      style={[styles.cmdRow, { borderBottomColor: colors.divider }]}
                      onPress={a.action}
                    >
                      <View style={[styles.cmdIconBadge, { backgroundColor: colors.successLight }]}>
                        <IconifyIcon name={a.icon} size={16} color={colors.success} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.cmdTitle, { color: colors.text }]}>{a.label}</Text>
                      </View>
                      <Badge label="Action" variant="neutral" />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Product Matches */}
              {matchingProducts.length > 0 && (
                <View style={styles.searchSection}>
                  <Text style={[styles.categoryHeader, { color: colors.primary }]}>
                    PRODUCTS ({matchingProducts.length})
                  </Text>
                  {matchingProducts.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.cmdRow, { borderBottomColor: colors.divider }]}
                      onPress={() => {
                        setSearchModalVisible(false);
                        setActiveTab('Products');
                      }}
                    >
                      <View style={[styles.cmdIconBadge, { backgroundColor: colors.primaryLight }]}>
                        <IconifyIcon name="lucide:box" size={16} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.cmdTitle, { color: colors.text }]}>{p.name}</Text>
                        <Text style={[styles.cmdSub, { color: colors.textSecondary }]}>
                          SKU: {p.sku} • Stock: {p.stockQuantity} {p.unit}
                        </Text>
                      </View>
                      <Text style={[styles.cmdPrice, { color: colors.primary }]}>₹{p.sellingPrice}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Invoice Matches */}
              {matchingInvoices.length > 0 && (
                <View style={styles.searchSection}>
                  <Text style={[styles.categoryHeader, { color: colors.primary }]}>
                    INVOICES ({matchingInvoices.length})
                  </Text>
                  {matchingInvoices.map((inv) => (
                    <TouchableOpacity
                      key={inv.id}
                      style={[styles.cmdRow, { borderBottomColor: colors.divider }]}
                      onPress={() => {
                        setSearchModalVisible(false);
                        setActiveTab('Billing');
                      }}
                    >
                      <View style={[styles.cmdIconBadge, { backgroundColor: colors.primaryLight }]}>
                        <IconifyIcon name="lucide:receipt" size={16} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.cmdTitle, { color: colors.text }]}>{inv.invoiceNumber}</Text>
                        <Text style={[styles.cmdSub, { color: colors.textSecondary }]}>
                          {inv.customerName} • {inv.date}
                        </Text>
                      </View>
                      <Text style={[styles.cmdPrice, { color: colors.text }]}>₹{inv.totalAmount.toFixed(2)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Customer Matches */}
              {matchingCustomers.length > 0 && (
                <View style={styles.searchSection}>
                  <Text style={[styles.categoryHeader, { color: colors.primary }]}>
                    CUSTOMERS ({matchingCustomers.length})
                  </Text>
                  {matchingCustomers.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.cmdRow, { borderBottomColor: colors.divider }]}
                      onPress={() => {
                        setSearchModalVisible(false);
                        setActiveTab('Customers');
                      }}
                    >
                      <View style={[styles.cmdIconBadge, { backgroundColor: colors.primaryLight }]}>
                        <IconifyIcon name="lucide:users" size={16} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.cmdTitle, { color: colors.text }]}>{c.name}</Text>
                        <Text style={[styles.cmdSub, { color: colors.textSecondary }]}>
                          {c.phone} • Tier: {c.tier}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {matchingPages.length === 0 &&
                matchingActions.length === 0 &&
                matchingProducts.length === 0 &&
                matchingInvoices.length === 0 &&
                matchingCustomers.length === 0 && (
                  <Text style={[styles.searchHint, { color: colors.textSecondary }]}>
                    No items match "{searchQuery}".
                  </Text>
                )}
            </View>
          )}
        </ScrollView>
      </Modal>

      {/* All Pages Drawer Modal with Module Selector Dropdown */}
      <Modal
        visible={menuModalVisible}
        title="Navigation Menu & Modules"
        onClose={() => {
          setMenuModalVisible(false);
          setMenuDropdownOpen(false);
        }}
      >
        {/* Module Dropdown Selector */}
        <View style={styles.dropdownSection}>
          <Text style={[styles.dropdownSectionLabel, { color: colors.textSecondary }]}>
            SELECT ACTIVE MODULE ▼
          </Text>
          <TouchableOpacity
            style={[
              styles.dropdownHeaderBtn,
              { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
            ]}
            onPress={() => setMenuDropdownOpen(!menuDropdownOpen)}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <IconifyIcon
                name={(moduleOptions.find((m) => m.id === activeTab)?.icon || 'lucide:grid') as IconifyName}
                size={18}
                color={colors.primary}
              />
              <Text style={[styles.dropdownCurrentText, { color: colors.text }]}>
                {moduleOptions.find((m) => m.id === activeTab)?.label || 'Select Module'}
              </Text>
            </View>
            <IconifyIcon
              name={menuDropdownOpen ? 'lucide:chevron-up' : 'lucide:chevron-down'}
              size={18}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {menuDropdownOpen && (
            <View
              style={[
                styles.dropdownOptionsList,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {moduleOptions.map((opt) => (
                <TouchableOpacity
                  key={opt.id}
                  style={[
                    styles.dropdownOptionRow,
                    { borderBottomColor: colors.divider },
                    activeTab === opt.id && { backgroundColor: colors.primaryLight },
                  ]}
                  onPress={() => {
                    setActiveTab(opt.id);
                    setMenuDropdownOpen(false);
                    setMenuModalVisible(false);
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <IconifyIcon name={opt.icon} size={16} color={colors.primary} />
                    <Text style={[styles.dropdownOptionText, { color: colors.text }]}>
                      {opt.label}
                    </Text>
                  </View>
                  {activeTab === opt.id && <Badge label="ACTIVE" variant="primary" />}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <Text style={[styles.dropdownSectionLabel, { color: colors.textSecondary, marginTop: 14, marginBottom: 8 }]}>
          ALL MODULES & PAGES
        </Text>

        <ScrollView style={{ maxHeight: 340 }}>
          {pagesList.map((p) => {
            const isCurrent = activeTab === p.id;
            return (
              <TouchableOpacity
                key={p.id}
                style={[
                  styles.menuPageRow,
                  {
                    backgroundColor: isCurrent ? colors.primaryLight : colors.inputBg,
                    borderColor: isCurrent ? colors.primary : colors.inputBorder,
                  },
                ]}
                onPress={() => {
                  setActiveTab(p.id);
                  setMenuModalVisible(false);
                }}
              >
                <View style={[styles.cmdIconBadge, { backgroundColor: isCurrent ? colors.primary : colors.inputBg, marginRight: 12 }]}>
                  <IconifyIcon name={p.icon} size={18} color={isCurrent ? '#FFFFFF' : colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuPageTitle, { color: isCurrent ? colors.primary : colors.text }]}>
                    {p.label}
                  </Text>
                  <Text style={[styles.menuPageDesc, { color: colors.textSecondary }]}>{p.desc}</Text>
                </View>
                {isCurrent && <Badge label="ACTIVE" variant="primary" />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        visible={notificationsModalVisible}
        title="System Notifications & Alerts"
        onClose={() => setNotificationsModalVisible(false)}
      >
        <ScrollView style={{ maxHeight: 380 }}>
          {totalNotifications === 0 ? (
            <View style={{ alignItems: 'center', padding: 24 }}>
              <IconifyIcon name="lucide:sparkles" size={32} color={colors.success} />
              <Text style={[styles.notifTitle, { color: colors.text, textAlign: 'center', marginTop: 8 }]}>All Systems Normal</Text>
              <Text style={[styles.notifSub, { color: colors.textSecondary, textAlign: 'center', marginTop: 4 }]}>
                No low stock alerts or pending payments requiring attention.
              </Text>
            </View>
          ) : (
            <View>
              {lowStockItems.length > 0 && (
                <View style={styles.notifSection}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <IconifyIcon name="lucide:alert-triangle" size={16} color={colors.danger} />
                    <Text style={[styles.notifSectionTitle, { color: colors.danger, marginBottom: 0 }]}>
                      Low Stock Alerts ({lowStockItems.length})
                    </Text>
                  </View>
                  {lowStockItems.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.notifRow, { borderBottomColor: colors.divider }]}
                      onPress={() => {
                        setNotificationsModalVisible(false);
                        setActiveTab('Inventory');
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.notifTitle, { color: colors.text }]}>{p.name}</Text>
                        <Text style={[styles.notifSub, { color: colors.textSecondary }]}>
                          Stock: {p.stockQuantity} {p.unit} (Reorder level: {p.reorderLevel})
                        </Text>
                      </View>
                      <Badge label={p.stockQuantity === 0 ? 'OUT OF STOCK' : 'LOW STOCK'} variant="danger" />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {pendingInvoices.length > 0 && (
                <View style={styles.notifSection}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <IconifyIcon name="lucide:receipt" size={16} color={colors.warning} />
                    <Text style={[styles.notifSectionTitle, { color: colors.warning, marginBottom: 0 }]}>
                      Pending Payments ({pendingInvoices.length})
                    </Text>
                  </View>
                  {pendingInvoices.map((inv) => (
                    <TouchableOpacity
                      key={inv.id}
                      style={[styles.notifRow, { borderBottomColor: colors.divider }]}
                      onPress={() => {
                        setNotificationsModalVisible(false);
                        setActiveTab('Billing');
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.notifTitle, { color: colors.text }]}>{inv.invoiceNumber}</Text>
                        <Text style={[styles.notifSub, { color: colors.textSecondary }]}>
                          Customer: {inv.customerName} • Date: {inv.date}
                        </Text>
                      </View>
                      <Text style={[styles.cmdPrice, { color: colors.warning }]}>₹{inv.totalAmount.toFixed(2)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  topNavbar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLogo: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  storeName: {
    fontSize: 13,
    marginLeft: 6,
    fontWeight: '500',
  },
  headerAvatarBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  content: {
    flex: 1,
  },
  floatingNavContainer: {
    position: 'absolute',
    bottom: 16,
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  floatingPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 36,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    width: '100%',
    shadowRadius: 12,
    elevation: 10,
  },
  navCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  redDotBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
  },
  drawerUserSection: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  drawerAvatarWrap: {
    position: 'relative',
    marginBottom: 8,
  },
  drawerAvatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#156DFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerAvatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  drawerOnlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  drawerUserName: {
    fontSize: 15,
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
    gap: 4,
  },
  drawerNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    gap: 12,
  },
  drawerNavText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  promoCard: {
    backgroundColor: '#6366F1',
    borderRadius: 18,
    padding: 16,
    marginVertical: 4,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  promoBadge: {
    backgroundColor: '#FACC15',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  promoBadgeText: {
    color: '#000000',
    fontSize: 10,
    fontWeight: '900',
  },
  promoTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  promoDesc: {
    color: '#E0E7FF',
    fontSize: 11.5,
    marginTop: 4,
    lineHeight: 16,
  },
  upgradeBtn: {
    backgroundColor: '#F59E0B',
    borderRadius: 20,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  upgradeBtnText: {
    color: '#000000',
    fontSize: 12.5,
    fontWeight: '800',
  },
  logoutBtn: {
    backgroundColor: '#FFE7E6',
    borderRadius: 22,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
    marginBottom: 8,
  },
  logoutBtnText: {
    color: '#E82628',
    fontSize: 13.5,
    fontWeight: '700',
  },
  cmdSearchBar: {
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  cmdSearchInput: {
    flex: 1,
    fontSize: 14,
    marginLeft: 8,
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryHeader: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 4,
  },
  cmdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  cmdIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cmdTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  cmdSub: {
    fontSize: 12,
    marginTop: 2,
  },
  cmdPrice: {
    fontSize: 14,
    fontWeight: '800',
  },
  searchHint: {
    fontSize: 13,
    textAlign: 'center',
    marginVertical: 20,
  },
  searchSection: {
    marginBottom: 14,
  },
  menuPageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  menuPageTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  menuPageDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  notifSection: {
    marginBottom: 16,
  },
  notifSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  notifSub: {
    fontSize: 12,
    marginTop: 2,
  },
  dropdownSection: {
    marginBottom: 8,
  },
  dropdownSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  dropdownHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  dropdownCurrentText: {
    fontSize: 14,
    fontWeight: '800',
  },
  dropdownOptionsList: {
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
    overflow: 'hidden',
  },
  dropdownOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  dropdownOptionText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
