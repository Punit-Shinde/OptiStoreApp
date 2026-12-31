import React, { useState, useMemo, useRef, useEffect } from 'react';
import { View, TouchableOpacity, ScrollView, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput } from './ui/Text';
import { animated, computed, HIT_SLOP, type ThemeColors } from '../styles/global';
import { IconifyIcon, type IconifyName } from './ui/IconifyIcon';
import { Badge } from './ui/Badge';
import type { AccountPage } from '../screens/account/AccountScreen';
import { TEST_TOOLS_ALLOWED } from '../devTools/flags';
import { useAppStore, type PrimaryTab } from '../lib/store';
import { useStyles } from '../styles/useStyles';
import { hubSearchPanelStyles as styles } from '../styles/screens/hubSearchPanel';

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
  onNavigateTab: (tab: PrimaryTab) => void;
  onOpenAccount: (page: AccountPage) => void;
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
  onOpenAccount,
  onLogout,
  colors,
  isDarkMode,
}) => {
  const { t } = useAppStore();
  const { s } = useStyles();
  const insets = useSafeAreaInsets();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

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
        breadcrumb: 'Staff > Add Staff',
        desc: 'Register employee, set monthly/daily salary & phone number',
        icon: 'lucide:user-plus',
        keywords: [
          'staff',
          'employee',
          'worker',
          'salary',
          'payroll',
          'hire',
          'add staff',
          'new staff',
          'wage',
          'team',
          'member',
        ],
        isPopular: true,
        action: () => onNavigateTab('Payroll'),
      },
      {
        id: 'staff-attendance',
        category: 'Team',
        title: 'Mark Daily Attendance',
        breadcrumb: 'Staff > Attendance Tracking',
        desc: 'Track Present, Half-Day, or Absent for active workforce',
        icon: 'lucide:check-square',
        keywords: ['attendance', 'present', 'absent', 'half day', 'punch', 'muster', 'daily attendance', 'roster'],
        isPopular: true,
        action: () => onNavigateTab('Payroll'),
      },
      {
        id: 'staff-advance',
        category: 'Team',
        title: 'Salary Advance Payout',
        breadcrumb: 'Staff > Pay Advance',
        desc: 'Record cash advances and deductions from upcoming payroll',
        icon: 'lucide:banknote',
        keywords: ['advance', 'loan', 'salary advance', 'payout', 'deduction', 'cash advance'],
        action: () => onNavigateTab('Payroll'),
      },
      {
        id: 'staff-directory',
        category: 'Team',
        title: 'Staff Directory & Wage Summary',
        breadcrumb: 'Staff > Staff Directory',
        desc: 'View all staff profiles, monthly totals, and contact cards',
        icon: 'lucide:users',
        keywords: ['staff list', 'directory', 'wages', 'employees', 'payroll list'],
        action: () => onNavigateTab('Payroll'),
      },

      // 2. Inventory & Stock Control
      {
        id: 'inv-add-prod',
        category: 'Inventory',
        title: 'Add New Product / SKU',
        breadcrumb: 'Inventory > Add Product',
        desc: 'Create retail/wholesale products with pricing, tax & photo',
        icon: 'lucide:plus-circle',
        keywords: [
          'add product',
          'new product',
          'create item',
          'sku',
          'barcode',
          'cost price',
          'retail price',
          'photo',
          'image',
        ],
        isPopular: true,
        action: () => onNavigateTab('Inventory'),
      },
      {
        id: 'inv-inward-scan',
        category: 'Inventory',
        title: 'Scan Supplier Bill',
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
        keywords: [
          'adjust stock',
          'damage',
          'return',
          'stock count',
          'increase stock',
          'decrease stock',
          'inventory count',
        ],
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
        keywords: [
          'raw materials',
          'bom',
          'bill of materials',
          'recipe',
          'manufacturing',
          'assembly',
          'production run',
        ],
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
        breadcrumb: 'Accounts > Income Statement',
        desc: 'Sales, cost of goods and profit',
        icon: 'lucide:calculator',
        keywords: ['pnl', 'profit', 'loss', 'revenue', 'margins', 'gross profit', 'net income', 'financial report'],
        isPopular: true,
        action: () => onNavigateTab('Accounting'),
      },
      {
        id: 'acc-expense',
        category: 'Finance',
        title: 'Add Operational Expense Voucher',
        breadcrumb: 'Accounts > Log Expense',
        desc: 'Record store rent, electricity, courier, tea & maintenance',
        icon: 'lucide:file-text',
        keywords: ['add expense', 'expense voucher', 'operating cost', 'rent', 'electricity', 'freight', 'overhead'],
        isPopular: true,
        action: () => onNavigateTab('Accounting'),
      },

      // 7. Account and settings
      {
        id: 'settings-store',
        category: 'Settings',
        title: 'Store Details',
        breadcrumb: 'Account > Store Details',
        desc: 'Store name, phone, address, GSTIN, UPI ID and bank',
        icon: 'lucide:store',
        keywords: [
          'store name',
          'shop name',
          'gst',
          'gstin',
          'trade name',
          'pan',
          'tax',
          'state',
          'address',
          'phone',
          'upi id',
          'bank',
          'ifsc',
          'legal',
        ],
        isPopular: true,
        action: () => onOpenAccount('store'),
      },
      {
        id: 'settings-printer',
        category: 'Settings',
        title: 'Printer',
        breadcrumb: 'Account > Printer',
        desc: 'Paper size and test bill',
        icon: 'lucide:printer',
        keywords: ['printer', 'print', 'thermal', 'receipt', 'paper', '58mm', '80mm', 'test print', 'bluetooth'],
        isPopular: true,
        action: () => onOpenAccount('printer'),
      },
      {
        id: 'settings-cloud-backup',
        category: 'Settings',
        title: 'Backup and Restore',
        breadcrumb: 'Account > Backup',
        desc: 'Save your data to Google Drive or a file, and bring it back',
        icon: 'lucide:cloud',
        keywords: ['backup', 'cloud backup', 'google drive', 'restore', 'export', 'share file'],
        isPopular: true,
        action: () => onOpenAccount('backup'),
      },
      {
        id: 'settings-theme',
        category: 'Settings',
        title: 'Light or Dark Mode',
        breadcrumb: 'Account > App Settings',
        desc: 'Change the colours of the app',
        icon: 'lucide:sun',
        keywords: ['theme', 'dark mode', 'light mode', 'appearance', 'colors', 'colours'],
        isPopular: true,
        action: () => onOpenAccount('app'),
      },
      {
        id: 'settings-language',
        category: 'Settings',
        title: 'Language',
        breadcrumb: 'Account > App Settings',
        desc: 'English or Hinglish',
        icon: 'lucide:globe',
        keywords: ['language', 'hindi', 'hinglish', 'english', 'bhasha'],
        action: () => onOpenAccount('app'),
      },
      {
        id: 'settings-local-ai',
        category: 'Settings',
        title: 'Local AI Models',
        breadcrumb: 'Account > App Settings',
        desc: 'Download and choose the AI model that runs on this phone',
        icon: 'lucide:sparkles',
        keywords: ['local ai', 'offline ai', 'model', 'download model', 'lite', 'balanced', 'assistant'],
        action: () => onOpenAccount('app'),
      },
      {
        id: 'settings-business-model',
        category: 'Settings',
        title: 'Business Type',
        breadcrumb: 'Account > Store Features',
        desc: 'Retail, wholesale, manufacturing or cafe',
        icon: 'lucide:layers',
        keywords: ['business type', 'business model', 'retail', 'wholesale', 'manufacturing', 'restaurant', 'cafe'],
        action: () => onOpenAccount('features'),
      },
      {
        id: 'settings-features',
        category: 'Settings',
        title: 'Turn Features On or Off',
        breadcrumb: 'Account > Store Features',
        desc: 'Khata, Cash Register, Staff and recipes',
        icon: 'lucide:toggle-right',
        keywords: ['features', 'modules', 'switch', 'turn off', 'hide', 'enable', 'disable'],
        action: () => onOpenAccount('features'),
      },
      {
        id: 'settings-clear-storage',
        category: 'Settings',
        title: 'Delete All Data',
        breadcrumb: 'Account > Backup > Advanced',
        desc: 'Remove all store records from this phone',
        icon: 'lucide:trash-2',
        keywords: ['clear storage', 'reset', 'wipe data', 'delete all', 'factory reset'],
        action: () => onOpenAccount('backup'),
      },

      ...(TEST_TOOLS_ALLOWED
        ? [
            {
              id: 'settings-testing',
              category: 'Settings' as const,
              title: 'Testing',
              breadcrumb: 'Account > Testing',
              desc: 'Sample store, saved copy, test date and erase everything',
              icon: 'lucide:check-square' as const,
              keywords: ['test', 'demo', 'dev', 'developer', 'sample data', 'fake date', 'erase'],
              action: () => onOpenAccount('testing'),
            },
          ]
        : []),

      // 8. Analytics & Reports
      {
        id: 'analytics-sales',
        category: 'Analytics',
        title: 'Sales Performance & Top SKUs',
        breadcrumb: 'Reports > Sales Reports',
        desc: 'View highest grossing products, average ticket size & trends',
        icon: 'lucide:bar-chart-2',
        keywords: ['analytics', 'top products', 'best sellers', 'sales report', 'performance', 'charts', 'revenue'],
        isPopular: true,
        action: () => onNavigateTab('Analytics'),
      },

      // 10. User Security & Subscriptions
      {
        id: 'sec-master-pin',
        category: 'Security',
        title: 'Password',
        breadcrumb: 'Account > Password',
        desc: 'Set or change the password for this phone',
        icon: 'lucide:lock',
        keywords: ['password', 'change password', 'security', 'login', 'recovery code'],
        isPopular: true,
        action: () => onOpenAccount('password'),
      },
      {
        id: 'sec-profile',
        category: 'Security',
        title: 'Your Profile',
        breadcrumb: 'Account > Edit',
        desc: 'Your name and role',
        icon: 'lucide:user',
        keywords: ['profile', 'user profile', 'account', 'email', 'name', 'credentials'],
        action: () => onOpenAccount('profile'),
      },
      {
        id: 'sec-logout',
        category: 'Security',
        title: 'Log Out',
        breadcrumb: 'Account > Log Out',
        desc: 'Your store data stays on this phone',
        icon: 'lucide:log-out',
        keywords: ['logout', 'sign out', 'exit', 'switch user', 'log off'],
        action: () => onLogout(),
      },
    ],
    [onNavigateTab, onOpenAccount, onLogout],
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
        style={[styles.bottomSearchTrigger, s.shadowDropdown, s.fillSurface, s.line]}
        activeOpacity={0.85}
        onPress={() => setIsSearchActive(true)}
      >
        <View style={[styles.searchIconBubble, s.softPrimary]}>
          <IconifyIcon name="bitcoin-icons:search-outline" size={18} color={colors.primary} />
        </View>

        <View style={styles.searchTriggerTextWrap}>
          <Text style={[styles.searchTriggerTitle, s.text]}>Jump to any screen or setting</Text>
          <Text style={[styles.searchTriggerSub, s.textMuted]} numberOfLines={1}>
            Try &quot;Add staff&quot;, &quot;GST&quot;, &quot;Scan bill&quot;, or &quot;Backup&quot;
          </Text>
        </View>

        <View style={[styles.searchShortcutPill, s.fillInput, s.line]}>
          <IconifyIcon name="lucide:sparkles" size={11} color={colors.primary} />
          <Text style={[styles.searchShortcutText, s.text]}>Find</Text>
        </View>
      </TouchableOpacity>
    );
  }

  /* ==========================================================================
   * 2. ACTIVE SEARCH STATE: Full Hub Search Panel with Top Search Bar
   * ========================================================================== */
  return (
    <Animated.View style={[styles.activePanelContainer, s.fillCanvas, animated.fade(fadeAnim)]}>
      {/* Top Search Header Bar */}
      <View style={[styles.topSearchBar, s.fillSurface, s.lineBottom, computed.padTop(insets.top + 8)]}>
        <View style={[styles.topSearchInputWrapper, s.fillInput, s.line]}>
          <IconifyIcon name="bitcoin-icons:search-outline" size={18} color={colors.textTertiary} />
          <TextInput
            ref={inputRef}
            style={[styles.topSearchInput, s.text]}
            placeholder={t.search.placeholder}
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!!searchQuery && (
            <TouchableOpacity
              onPress={handleClearSearch}
              style={styles.clearBtn}
              hitSlop={HIT_SLOP}
              accessibilityLabel="Clear search"
            >
              <IconifyIcon name="lucide:x" size={14} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity onPress={handleCloseSearch} style={styles.cancelSearchBtn} hitSlop={HIT_SLOP}>
          <Text style={[styles.cancelSearchText, s.textPrimary]}>Cancel</Text>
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
                style={[styles.categoryChip, isActive ? s.fillSelected : [s.fillSurface, s.line]]}
                activeOpacity={0.7}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    isActive ? [s.textSelected, s.weight800] : [s.textMuted, s.weight600],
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
        <Text style={[styles.resultsCountText, s.textMuted]}>
          {searchQuery ? `${filteredResults.length} Matching Actions & Settings` : 'Recommended & Quick Actions'}
        </Text>
        {searchQuery ? (
          <TouchableOpacity onPress={handleClearSearch} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[styles.resetSearchText, s.textPrimary]}>Reset</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Results List */}
      <ScrollView
        style={styles.resultsScrollView}
        contentContainerStyle={[styles.resultsContentContainer, computed.padBottom(Math.max(insets.bottom + 16, 28))]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {filteredResults.length === 0 ? (
          <View style={styles.emptyResultsWrap}>
            <View style={[styles.emptyIconCircle, s.fillInput]}>
              <IconifyIcon name="bitcoin-icons:search-outline" size={32} color={colors.textTertiary} />
            </View>
            <Text style={[styles.emptyTitle, s.text]}>No Matching Options</Text>
            <Text style={[styles.emptySub, s.textMuted]}>
              We couldn't find anything matching "{searchQuery}". Try searching for keywords like "staff", "product",
              "gst", "backup", or "theme".
            </Text>
          </View>
        ) : (
          filteredResults.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.resultCard, s.fillSurface, s.line]}
              activeOpacity={0.75}
              onPress={() => handleSelectResult(item)}
            >
              {/* Left Icon */}
              <View style={[styles.resultIconWrap, s.softPrimary]}>
                <IconifyIcon name={item.icon} size={20} color={colors.primary} />
              </View>

              {/* Middle Content */}
              <View style={styles.resultMainContent}>
                {/* Breadcrumb Row */}
                <View style={styles.breadcrumbRow}>
                  <Text style={[styles.breadcrumbText, s.textPrimary]} numberOfLines={1}>
                    {item.breadcrumb}
                  </Text>
                  <Badge label={item.category} variant="neutral" />
                </View>

                {/* Title */}
                <Text style={[styles.resultTitle, s.text]}>{item.title}</Text>

                {/* Description */}
                <Text style={[styles.resultDesc, s.textMuted]} numberOfLines={2}>
                  {item.desc}
                </Text>
              </View>

              {/* Right Arrow */}
              <View style={[styles.resultArrowWrap, s.fillInput]}>
                <IconifyIcon name="lucide:arrow-right" size={14} color={colors.textSecondary} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </Animated.View>
  );
};
