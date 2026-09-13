import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { type ThemeColors } from '../lib/theme';
import { IconifyIcon, type IconifyName } from './ui/IconifyIcon';
import { Badge } from './ui/Badge';
import { type PrimaryTab, type HubSubRoute } from '../navigation/AppNavigator';
import { useAppStore } from '../lib/store';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface HubSearchItem {
  id: string;
  category: 'Team' | 'Inventory' | 'Billing' | 'Finance' | 'Settings' | 'Security' | 'Analytics';
  title: string;
  breadcrumb: string;
  desc: string;
  icon: IconifyName;
  keywords: string[];
  action: () => void;
  isPopular?: boolean;
}

interface HubSearchPanelProps {
  isSearchActive: boolean;
  setIsSearchActive: (active: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onNavigateTab: (tab: PrimaryTab, subRoute?: HubSubRoute | null) => void;
  onOpenModal: (modal: 'profile' | 'plans' | 'pin') => void;
  onLogout: () => void;
  colors: ThemeColors;
  isDarkMode: boolean;
}

export const HubSearchPanel: React.FC<HubSearchPanelProps> = ({
  isSearchActive,
  setIsSearchActive,
  searchQuery,
  setSearchQuery,
  onNavigateTab,
  onOpenModal,
  onLogout,
  colors,
  isDarkMode,
}) => {
  const { t } = useAppStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const inputRef = useRef<TextInput>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const primaryContrast = isDarkMode ? '#09090B' : '#FFFFFF';

  // Animation when activating search
  useEffect(() => {
    if (isSearchActive) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        inputRef.current?.focus();
      });
    } else {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start();
    }
  }, [isSearchActive, fadeAnim]);

  // Master App Registry of Searchable Features, Options & Deep Settings
  const searchRegistry: HubSearchItem[] = useMemo(
    () => [
      // 1. Staff & Payroll
      {
        id: 'staff-add',
        category: 'Team',
        title: 'Add New Staff Member',
        breadcrumb: 'Staff & Payroll > Add Staff',
        desc: 'Register employee, set monthly/daily salary & phone number',
        icon: 'lucide:user-plus',
        keywords: ['staff', 'employee', 'worker', 'salary', 'payroll', 'hire', 'add staff', 'new staff', 'wage', 'team', 'member'],
        isPopular: true,
        action: () => onNavigateTab('Hub', 'Payroll'),
      },
      {
        id: 'staff-attendance',
        category: 'Team',
        title: 'Mark Daily Attendance',
        breadcrumb: 'Staff & Payroll > Attendance Tracking',
        desc: 'Track Present, Half-Day, or Absent for active workforce',
        icon: 'lucide:check-square',
        keywords: ['attendance', 'present', 'absent', 'half day', 'punch', 'muster', 'daily attendance', 'roster'],
        isPopular: true,
        action: () => onNavigateTab('Hub', 'Payroll'),
      },
      {
        id: 'staff-advance',
        category: 'Team',
        title: 'Salary Advance Payout',
        breadcrumb: 'Staff & Payroll > Disburse Advance',
        desc: 'Record cash advances and deductions from upcoming payroll',
        icon: 'lucide:banknote',
        keywords: ['advance', 'loan', 'salary advance', 'payout', 'deduction', 'cash advance'],
        action: () => onNavigateTab('Hub', 'Payroll'),
      },
      {
        id: 'staff-directory',
        category: 'Team',
        title: 'Staff Directory & Wage Summary',
        breadcrumb: 'Staff & Payroll > Staff Directory',
        desc: 'View all staff profiles, monthly totals, and contact cards',
        icon: 'lucide:users',
        keywords: ['staff list', 'directory', 'wages', 'employees', 'payroll list'],
        action: () => onNavigateTab('Hub', 'Payroll'),
      },

      // 2. Inventory & Stock Control
      {
        id: 'inv-add-prod',
        category: 'Inventory',
        title: 'Add New Product / SKU',
        breadcrumb: 'Inventory > Add Product',
        desc: 'Create retail/wholesale products with pricing, tax & photo',
        icon: 'lucide:plus-circle',
        keywords: ['add product', 'new product', 'create item', 'sku', 'barcode', 'cost price', 'retail price', 'photo', 'image'],
        isPopular: true,
        action: () => onNavigateTab('Inventory'),
      },
      {
        id: 'inv-inward-scan',
        category: 'Inventory',
        title: 'Inward Stock Scanner (Bill OCR)',
        breadcrumb: 'Inventory > Scan Inward Stock',
        desc: 'Scan supplier invoices to automatically restock catalog',
        icon: 'lucide:file-scan',
        keywords: ['inward stock', 'scan bill', 'supplier bill', 'ocr', 'purchase invoice', 'restock', 'camera scan'],
        isPopular: true,
        action: () => onNavigateTab('Inventory'),
      },
      {
        id: 'inv-adjust-stock',
        category: 'Inventory',
        title: 'Adjust Stock Quantity',
        breadcrumb: 'Inventory > Stock Adjustment',
        desc: 'Quickly add or deduct physical inventory units',
        icon: 'lucide:sliders-horizontal',
        keywords: ['adjust stock', 'damage', 'return', 'stock count', 'increase stock', 'decrease stock', 'inventory count'],
        action: () => onNavigateTab('Inventory'),
      },
      {
        id: 'inv-low-stock',
        category: 'Inventory',
        title: 'Low Stock & Reorder Alerts',
        breadcrumb: 'Inventory > Low Stock Filter',
        desc: 'View items that have reached or dropped below reorder level',
        icon: 'lucide:alert-triangle',
        keywords: ['low stock', 'reorder level', 'out of stock', 'replenish', 'critical inventory'],
        isPopular: true,
        action: () => onNavigateTab('Inventory'),
      },
      {
        id: 'inv-raw-bom',
        category: 'Inventory',
        title: 'Raw Materials & BOM Assemblies',
        breadcrumb: 'Inventory > Assemblies & BOM',
        desc: 'Manage raw material bill-of-materials and trigger production runs',
        icon: 'lucide:layers',
        keywords: ['raw materials', 'bom', 'bill of materials', 'recipe', 'manufacturing', 'assembly', 'production run'],
        action: () => onNavigateTab('Inventory'),
      },

      // 3. POS Billing & Counter Sales
      {
        id: 'pos-billing',
        category: 'Billing',
        title: 'POS Counter Billing',
        breadcrumb: 'POS > New Sale & Checkout',
        desc: 'Fast barcode scanning, cart management, and instant receipt',
        icon: 'lucide:shopping-bag',
        keywords: ['pos', 'billing', 'new sale', 'invoice', 'checkout', 'counter sale', 'cart', 'retail billing'],
        isPopular: true,
        action: () => onNavigateTab('POS'),
      },
      {
        id: 'pos-upi-qr',
        category: 'Billing',
        title: 'Dynamic UPI QR Code Payment',
        breadcrumb: 'POS > UPI Dynamic QR',
        desc: 'Generate exact-amount Bharat QR codes on-screen for customers',
        icon: 'lucide:scan-barcode',
        keywords: ['upi', 'qr code', 'gpay', 'phonepe', 'paytm', 'bhim', 'scan and pay', 'digital payment'],
        action: () => onNavigateTab('POS'),
      },
      {
        id: 'pos-split-tender',
        category: 'Billing',
        title: 'Split Tender & Multi-Payment',
        breadcrumb: 'POS > Custom Split',
        desc: 'Accept multi-mode payments across Cash, UPI, and Khata credit',
        icon: 'lucide:wallet',
        keywords: ['split payment', 'custom split', 'multi tender', 'cash upi', 'partial khata'],
        action: () => onNavigateTab('POS'),
      },

      // 4. Cash Register & Day End Shifts
      {
        id: 'reg-open-shift',
        category: 'Finance',
        title: 'Open Cash Register Shift',
        breadcrumb: 'Cash Register > Open Shift',
        desc: 'Set morning opening cash float to start POS shifts',
        icon: 'lucide:wallet',
        keywords: ['open shift', 'cash float', 'opening balance', 'cash register', 'drawer', 'shift start'],
        isPopular: true,
        action: () => onNavigateTab('Register'),
      },
      {
        id: 'reg-cash-in-out',
        category: 'Finance',
        title: 'Cash In / Cash Out Movements',
        breadcrumb: 'Cash Register > Cash Movement',
        desc: 'Log cash drops, bank deposits, and cash withdrawals',
        icon: 'lucide:banknote',
        keywords: ['cash in', 'cash out', 'cash movement', 'drawer drop', 'petty cash'],
        action: () => onNavigateTab('Register'),
      },
      {
        id: 'reg-close-shift',
        category: 'Finance',
        title: 'Close Shift & EOD Audit',
        breadcrumb: 'Cash Register > Shift Audit',
        desc: 'Audit expected vs actual cash and commit end-of-day summary',
        icon: 'lucide:check-circle-2',
        keywords: ['close shift', 'eod', 'end of day', 'tally cash', 'cash audit', 'closing float'],
        action: () => onNavigateTab('Register'),
      },

      // 5. Khata & Customer Ledgers
      {
        id: 'khata-add-customer',
        category: 'Finance',
        title: 'Add New Customer Profile',
        breadcrumb: 'Khata > Add Customer',
        desc: 'Register customer phone, address, credit limit & tier',
        icon: 'lucide:user-plus',
        keywords: ['add customer', 'new customer', 'client', 'buyer', 'khata account', 'credit limit'],
        isPopular: true,
        action: () => onNavigateTab('Khata'),
      },
      {
        id: 'khata-repayment',
        category: 'Finance',
        title: 'Record Khata Repayment',
        breadcrumb: 'Khata > Receive Payment',
        desc: 'Credit payment against outstanding customer khata balance',
        icon: 'lucide:indian-rupee',
        keywords: ['repayment', 'khata pay', 'receive credit', 'settle balance', 'customer repayment'],
        isPopular: true,
        action: () => onNavigateTab('Khata'),
      },
      {
        id: 'khata-whatsapp-remind',
        category: 'Finance',
        title: 'WhatsApp Due Reminders',
        breadcrumb: 'Khata > Payment Reminders',
        desc: 'Send one-tap payment request messages to overdue customers',
        icon: 'lucide:message-square',
        keywords: ['whatsapp', 'payment reminder', 'overdue notice', 'due payment', 'khata reminder'],
        action: () => onNavigateTab('Khata'),
      },

      // 6. Accounting & P&L
      {
        id: 'acc-pnl',
        category: 'Finance',
        title: 'Profit & Loss (P&L) Statement',
        breadcrumb: 'Accounting & P&L > Income Statement',
        desc: 'Live revenue, COGS, gross margin & net operating profit',
        icon: 'lucide:calculator',
        keywords: ['pnl', 'profit', 'loss', 'revenue', 'margins', 'gross profit', 'net income', 'financial report'],
        isPopular: true,
        action: () => onNavigateTab('Hub', 'Accounting'),
      },
      {
        id: 'acc-expense',
        category: 'Finance',
        title: 'Add Operational Expense Voucher',
        breadcrumb: 'Accounting & P&L > Log Expense',
        desc: 'Record store rent, electricity, courier, tea & maintenance',
        icon: 'lucide:file-text',
        keywords: ['add expense', 'expense voucher', 'operating cost', 'rent', 'electricity', 'freight', 'overhead'],
        isPopular: true,
        action: () => onNavigateTab('Hub', 'Accounting'),
      },

      // 7. Store Settings & Legal Profile
      {
        id: 'settings-theme',
        category: 'Settings',
        title: 'Appearance & Theme Mode',
        breadcrumb: 'Store Settings > Appearance & Theme',
        desc: 'Switch between Dark Mode, Light Mode, and System Theme',
        icon: 'lucide:sun',
        keywords: ['theme', 'dark mode', 'light mode', 'appearance', 'system theme', 'colors', 'black mode'],
        isPopular: true,
        action: () => onNavigateTab('Hub', 'Settings'),
      },
      {
        id: 'settings-business-model',
        category: 'Settings',
        title: 'Business Model & Vertical Setup',
        breadcrumb: 'Store Settings > Business Model',
        desc: 'Configure retail, wholesale, manufacturing, or cafe features',
        icon: 'lucide:store',
        keywords: ['business model', 'vertical', 'retail', 'wholesale', 'manufacturing', 'restaurant', 'cafe config'],
        action: () => onNavigateTab('Hub', 'Settings'),
      },
      {
        id: 'settings-gstin',
        category: 'Settings',
        title: 'GSTIN & Legal Trade Profile',
        breadcrumb: 'Store Settings > Trade Profile & Tax',
        desc: 'Update Trade Name, Legal Entity, GSTIN, PAN, and State',
        icon: 'lucide:receipt',
        keywords: ['gst', 'gstin', 'trade name', 'legal profile', 'pan', 'tax settings', 'state code', 'address'],
        isPopular: true,
        action: () => onNavigateTab('Hub', 'Settings'),
      },
      {
        id: 'settings-cloud-backup',
        category: 'Settings',
        title: 'Google Drive Cloud Backup',
        breadcrumb: 'Store Settings > Cloud Protection',
        desc: 'Backup SQLite database to Google Drive or export .db file',
        icon: 'lucide:cloud',
        keywords: ['backup', 'cloud backup', 'google drive', 'sync', 'database backup', 'export db', 'protection'],
        isPopular: true,
        action: () => onNavigateTab('Hub', 'Settings'),
      },
      {
        id: 'settings-clear-storage',
        category: 'Settings',
        title: 'Clear Local Storage & Database Reset',
        breadcrumb: 'Store Settings > Database & Storage',
        desc: 'Clear database caches or load sample business datasets',
        icon: 'lucide:trash-2',
        keywords: ['clear storage', 'reset database', 'sample data', 'wipe data', 'factory reset', 'purge db'],
        action: () => onNavigateTab('Hub', 'Settings'),
      },
      {
        id: 'settings-integrations',
        category: 'Settings',
        title: 'Integrations & API Channels',
        breadcrumb: 'Store Settings > Connected Integrations',
        desc: 'Configure WhatsApp Cloud API, Razorpay, and Webhooks',
        icon: 'lucide:link',
        keywords: ['integrations', 'whatsapp api', 'razorpay', 'webhook', 'sms', 'connected apps'],
        action: () => onNavigateTab('Hub', 'Settings'),
      },

      // 8. Collaborators & Access Permissions
      {
        id: 'collab-invite',
        category: 'Team',
        title: 'Invite New Collaborator',
        breadcrumb: 'Collaborators > Send Invitation',
        desc: 'Add team members with role-based permissions (Cashier, Admin)',
        icon: 'lucide:shield',
        keywords: ['invite', 'collaborator', 'team member', 'access', 'staff permission', 'share store'],
        action: () => onNavigateTab('Hub', 'Collaborators'),
      },
      {
        id: 'collab-roles',
        category: 'Team',
        title: 'Role Permissions & Access Control',
        breadcrumb: 'Collaborators > Manage Roles',
        desc: 'Control who can view accounting, adjust stock, or apply discounts',
        icon: 'lucide:shield',
        keywords: ['roles', 'permissions', 'access control', 'security roles', 'admin permission'],
        action: () => onNavigateTab('Hub', 'Collaborators'),
      },

      // 9. Analytics & Reports
      {
        id: 'analytics-sales',
        category: 'Analytics',
        title: 'Sales Performance & Top SKUs',
        breadcrumb: 'Business Analytics > Sales Reports',
        desc: 'View highest grossing products, average ticket size & trends',
        icon: 'lucide:bar-chart-2',
        keywords: ['analytics', 'top products', 'best sellers', 'sales report', 'performance', 'charts', 'revenue'],
        isPopular: true,
        action: () => onNavigateTab('Hub', 'Analytics'),
      },

      // 10. User Security & Subscriptions
      {
        id: 'sec-master-pin',
        category: 'Security',
        title: 'Master PIN & Terminal Lock',
        breadcrumb: 'User Security > Master PIN',
        desc: 'Set 4-digit security PIN for manager overrides and screen lock',
        icon: 'lucide:lock',
        keywords: ['master pin', 'pin', 'terminal lock', 'security passcode', 'manager pin', 'screen lock'],
        isPopular: true,
        action: () => onOpenModal('pin'),
      },
      {
        id: 'sec-plans',
        category: 'Security',
        title: 'Subscription Plans & Licenses',
        breadcrumb: 'User Account > Subscription Plan',
        desc: 'Manage Pro Enterprise subscriptions and multi-store license',
        icon: 'lucide:sparkles',
        keywords: ['subscription', 'plans', 'pro plan', 'upgrade', 'enterprise', 'license', 'pricing'],
        isPopular: true,
        action: () => onOpenModal('plans'),
      },
      {
        id: 'sec-profile',
        category: 'Security',
        title: 'User Profile & Personal Info',
        breadcrumb: 'User Account > User Profile',
        desc: 'Manage administrator name, email, credentials and avatar',
        icon: 'lucide:user',
        keywords: ['profile', 'user profile', 'account', 'email', 'name', 'credentials'],
        action: () => onOpenModal('profile'),
      },
      {
        id: 'sec-logout',
        category: 'Security',
        title: 'Log Out Device',
        breadcrumb: 'User Account > Sign Out',
        desc: 'Safely end active session and lock device terminal',
        icon: 'lucide:log-out',
        keywords: ['logout', 'sign out', 'exit', 'switch user', 'log off'],
        action: () => onLogout(),
      },
    ],
    [onNavigateTab, onOpenModal, onLogout]
  );

  // Filter Search Items based on Query and Category Chip
  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return searchRegistry.filter((item) => {
      // Category filter
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }

      if (!q) {
        return item.isPopular ?? true;
      }

      const matchTitle = item.title.toLowerCase().includes(q);
      const matchBreadcrumb = item.breadcrumb.toLowerCase().includes(q);
      const matchDesc = item.desc.toLowerCase().includes(q);
      const matchKeywords = item.keywords.some((kw) => kw.toLowerCase().includes(q));

      return matchTitle || matchBreadcrumb || matchDesc || matchKeywords;
    });
  }, [searchQuery, selectedCategory, searchRegistry]);

  const categories = ['All', 'Team', 'Inventory', 'Billing', 'Finance', 'Settings', 'Security', 'Analytics'];

  const handleSelectResult = (item: HubSearchItem) => {
    setIsSearchActive(false);
    setSearchQuery('');
    item.action();
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    inputRef.current?.focus();
  };

  const handleCloseSearch = () => {
    setIsSearchActive(false);
    setSearchQuery('');
  };

  /* ==========================================================================
   * 1. IDLE STATE: Sleek Bottom Search Bar inside Hub
   * ========================================================================== */
  if (!isSearchActive) {
    return (
      <TouchableOpacity
        style={[
          styles.bottomSearchTrigger,
          {
            backgroundColor: colors.surface,
            borderColor: colors.cardBorder,
            shadowColor: '#000',
          },
        ]}
        activeOpacity={0.85}
        onPress={() => setIsSearchActive(true)}
      >
        <View style={[styles.searchIconBubble, { backgroundColor: colors.primaryLight }]}>
          <IconifyIcon name="bitcoin-icons:search-outline" size={18} color={colors.primary} />
        </View>

        <View style={styles.searchTriggerTextWrap}>
          <Text style={[styles.searchTriggerTitle, { color: colors.text }]}>
            Quick Search & Action Command
          </Text>
          <Text style={[styles.searchTriggerSub, { color: colors.textSecondary }]} numberOfLines={1}>
            Search any option e.g. Add Staff, GST, Inward Stock, Backup...
          </Text>
        </View>

        <View style={[styles.searchShortcutPill, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <IconifyIcon name="lucide:sparkles" size={11} color={colors.primary} />
          <Text style={[styles.searchShortcutText, { color: colors.text }]}>Find</Text>
        </View>
      </TouchableOpacity>
    );
  }

  /* ==========================================================================
   * 2. ACTIVE SEARCH STATE: Full Hub Search Panel with Top Search Bar
   * ========================================================================== */
  return (
    <Animated.View style={[styles.activePanelContainer, { backgroundColor: colors.background, opacity: fadeAnim }]}>
      {/* Top Search Header Bar */}
      <View style={[styles.topSearchBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={[styles.topSearchInputWrapper, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <IconifyIcon name="bitcoin-icons:search-outline" size={18} color={colors.textTertiary} />
          <TextInput
            ref={inputRef}
            style={[styles.topSearchInput, { color: colors.text }]}
            placeholder={t.search.placeholder}
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!!searchQuery && (
            <TouchableOpacity onPress={handleClearSearch} style={styles.clearBtn}>
              <IconifyIcon name="lucide:x" size={14} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity onPress={handleCloseSearch} style={styles.cancelSearchBtn}>
          <Text style={[styles.cancelSearchText, { color: colors.primary }]}>Cancel</Text>
        </TouchableOpacity>
      </View>

      {/* Category Filter Chips */}
      <View style={styles.categoryScrollWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoryScrollView}
          contentContainerStyle={styles.categoryChipsContainer}
        >
          {categories.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryChip,
                  {
                    backgroundColor: isActive ? colors.primary : colors.surface,
                    borderColor: isActive ? colors.primary : colors.border,
                  },
                ]}
                activeOpacity={0.7}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    {
                      color: isActive ? primaryContrast : colors.textSecondary,
                      fontWeight: isActive ? '800' : '600',
                    },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Results Header Status */}
      <View style={styles.resultsHeaderRow}>
        <Text style={[styles.resultsCountText, { color: colors.textSecondary }]}>
          {searchQuery ? `${filteredResults.length} Matching Actions & Settings` : 'Recommended & Quick Actions'}
        </Text>
        {searchQuery ? (
          <TouchableOpacity onPress={handleClearSearch} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[styles.resetSearchText, { color: colors.primary }]}>Reset</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Results List */}
      <ScrollView
        style={styles.resultsScrollView}
        contentContainerStyle={styles.resultsContentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {filteredResults.length === 0 ? (
          <View style={styles.emptyResultsWrap}>
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.inputBg }]}>
              <IconifyIcon name="bitcoin-icons:search-outline" size={32} color={colors.textTertiary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Matching Options</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              We couldn't find anything matching "{searchQuery}". Try searching for keywords like "staff", "product", "gst", "backup", or "theme".
            </Text>
          </View>
        ) : (
          filteredResults.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.resultCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.cardBorder,
                },
              ]}
              activeOpacity={0.75}
              onPress={() => handleSelectResult(item)}
            >
              {/* Left Icon */}
              <View style={[styles.resultIconWrap, { backgroundColor: colors.primaryLight }]}>
                <IconifyIcon name={item.icon} size={20} color={colors.primary} />
              </View>

              {/* Middle Content */}
              <View style={styles.resultMainContent}>
                {/* Breadcrumb Row */}
                <View style={styles.breadcrumbRow}>
                  <Text style={[styles.breadcrumbText, { color: colors.primary }]} numberOfLines={1}>
                    {item.breadcrumb}
                  </Text>
                  <Badge label={item.category} variant="neutral" />
                </View>

                {/* Title */}
                <Text style={[styles.resultTitle, { color: colors.text }]}>{item.title}</Text>

                {/* Description */}
                <Text style={[styles.resultDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                  {item.desc}
                </Text>
              </View>

              {/* Right Arrow */}
              <View style={[styles.resultArrowWrap, { backgroundColor: colors.inputBg }]}>
                <IconifyIcon name="lucide:arrow-right" size={14} color={colors.textSecondary} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  // 1. Idle Bottom Search Trigger
  bottomSearchTrigger: {
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 8,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    elevation: 3,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  searchIconBubble: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchTriggerTextWrap: {
    flex: 1,
  },
  searchTriggerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  searchTriggerSub: {
    fontSize: 11,
    marginTop: 2,
  },
  searchShortcutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  searchShortcutText: {
    fontSize: 11,
    fontWeight: '800',
  },

  // 2. Active Search Panel
  activePanelContainer: {
    flex: 1,
  },
  topSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  topSearchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  topSearchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    padding: 0,
  },
  clearBtn: {
    padding: 4,
  },
  cancelSearchBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  cancelSearchText: {
    fontSize: 14,
    fontWeight: '800',
  },
  categoryScrollWrap: {
    height: 46,
    flexGrow: 0,
    flexShrink: 0,
    justifyContent: 'center',
    marginVertical: 4,
  },
  categoryScrollView: {
    flexGrow: 0,
    height: 38,
  },
  categoryChipsContainer: {
    paddingHorizontal: 14,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChipText: {
    fontSize: 12,
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
  },
  resultsCountText: {
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  resetSearchText: {
    fontSize: 12,
    fontWeight: '800',
  },
  resultsScrollView: {
    flex: 1,
  },
  resultsContentContainer: {
    paddingHorizontal: 14,
    paddingBottom: Platform.OS === 'android' ? 56 : 28,
    gap: 10,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  resultIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultMainContent: {
    flex: 1,
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  breadcrumbText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.1,
    flex: 1,
    marginRight: 8,
  },
  resultTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  resultDesc: {
    fontSize: 12,
    marginTop: 3,
    lineHeight: 16,
  },
  resultArrowWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyResultsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
