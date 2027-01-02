import React, { useMemo, useRef, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  Animated,
  Easing,
  Modal,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput } from './ui/Text';
import { inHinglish } from '../lib/translate';
import { animated, computed, HIT_SLOP } from '../styles/global';
import { IconifyIcon, type IconifyName } from './ui/IconifyIcon';
import { PageTour } from './PageTour';
import type { AccountPage } from '../screens/account/AccountScreen';
import { useAppStore, type PrimaryTab } from '../lib/store';
import { runningTour, useTourRunning } from '../lib/tours';
import { tourRef } from '../lib/tourTargets';
import { useKeyboardOverlap } from '../lib/useKeyboardOverlap';
import { useStyles } from '../styles/useStyles';
import { hubSearchPanelStyles as styles } from '../styles/screens/hubSearchPanel';
import { useFields } from '../stores/useFields';

const dailyActions = [
  'pos-billing',
  'inv-add-prod',
  'khata-repayment',
  'staff-attendance',
  'inv-inward-scan',
  'inv-low-stock',
  'acc-expense',
];
const priority = (id: string) => {
  const index = dailyActions.indexOf(id);
  return index < 0 ? dailyActions.length : index;
};

export interface HubSearchItem {
  id: string;
  category: 'Billing' | 'Stock' | 'Money' | 'Staff' | 'Reports' | 'Settings' | 'My Account';
  title: string;
  breadcrumb: string;
  desc: string;
  icon: IconifyName;
  keywords: string[];
  action: () => void;
  isPopular?: boolean;
}

interface HubSearchPanelProps {
  visible: boolean;
  /** Where the bottom buttons start: the search box takes their place */
  bottom: number;
  onClose: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onInventoryAction: (action: 'add-product' | 'scan-bill') => void;
  onNavigateTab: (tab: PrimaryTab) => void;
  onOpenAccount: (page: AccountPage) => void;
  onLogout: () => void;
}

/** Search for any page or setting: a search box above the keyboard, with the results in a drawer over it. */
export const HubSearchPanel: React.FC<HubSearchPanelProps> = ({
  visible,
  bottom,
  onClose,
  searchQuery,
  setSearchQuery,
  onInventoryAction,
  onNavigateTab,
  onOpenAccount,
  onLogout,
}) => {
  const { t, testToolsOn } = useAppStore('t', 'testToolsOn');
  const { s, colors } = useStyles();
  const behindTour = useTourRunning() ? 'no-hide-descendants' : 'auto';
  const insets = useSafeAreaInsets();
  const [
    { selectedCategory, moreCategories },
    { selectedCategory: setSelectedCategory, moreCategories: setMoreCategories },
  ] = useFields(() => ({
    selectedCategory: 'All',
    moreCategories: true,
  }));
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { height } = useWindowDimensions();
  const slideY = useRef(new Animated.Value(0)).current;
  const layer = useRef<React.ComponentRef<typeof View>>(null);
  const keyboard = useKeyboardOverlap(layer, visible);

  useEffect(() => {
    if (!visible) return;
    setSelectedCategory('All');
    slideY.setValue(height);
    Animated.timing(slideY, {
      toValue: 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each opening
  }, [visible]);

  // Android opens the keyboard only once the window is on screen
  const focusSoon = () => {
    // The keyboard would hide what the tour shows
    if (runningTour.getState().tour) return;
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  // Master App Registry of Searchable Features, Options & Deep Settings
  const searchRegistry: HubSearchItem[] = useMemo(
    () => [
      // 1. Staff & Payroll
      {
        id: 'staff-add',
        category: 'Staff',
        title: 'Add Staff',
        breadcrumb: 'Staff > Add Staff',
        desc: 'Name, phone and pay',
        icon: 'lucide:user-plus',
        keywords: [
          'add new staff member',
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
        category: 'Staff',
        title: 'Mark Attendance',
        breadcrumb: 'Staff > Attendance',
        desc: 'Full day, half day or absent',
        icon: 'lucide:check-square',
        keywords: [
          'mark daily attendance staff tracking',
          'attendance',
          'present',
          'absent',
          'half day',
          'punch',
          'muster',
          'daily attendance',
          'roster',
        ],
        isPopular: true,
        action: () => onNavigateTab('Payroll'),
      },
      {
        id: 'staff-advance',
        category: 'Staff',
        title: 'Pay Advance',
        breadcrumb: 'Staff > Pay Advance',
        desc: 'Give salary early. It is cut from the next pay.',
        icon: 'lucide:banknote',
        keywords: [
          'salary advance payout staff pay',
          'advance',
          'loan',
          'salary advance',
          'payout',
          'deduction',
          'cash advance',
        ],
        action: () => onNavigateTab('Payroll'),
      },
      {
        id: 'staff-directory',
        category: 'Staff',
        title: 'Staff List and Salary',
        breadcrumb: 'Staff > Salary and Calendar',
        desc: 'See each person, their days and pay',
        icon: 'lucide:users',
        keywords: ['staff directory & wage summary', 'staff list', 'directory', 'wages', 'employees', 'payroll list'],
        action: () => onNavigateTab('Payroll'),
      },

      // 2. Inventory & Stock Control
      {
        id: 'inv-add-prod',
        category: 'Stock',
        title: 'Add Product',
        breadcrumb: 'Stock > Add Product',
        desc: 'Name, price, GST and photo',
        icon: 'lucide:plus-circle',
        keywords: [
          'add new product sku inventory',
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
        action: () => onInventoryAction('add-product'),
      },
      {
        id: 'inv-inward-scan',
        category: 'Stock',
        title: 'Scan Supplier Bill',
        breadcrumb: 'Stock > Scan Supplier Bill',
        desc: 'Take a photo of the bill to add its items to stock',
        icon: 'lucide:file-scan',
        keywords: [
          'scan supplier bill inventory inward stock',
          'inward stock',
          'scan bill',
          'supplier bill',
          'ocr',
          'purchase invoice',
          'restock',
          'camera scan',
        ],
        isPopular: true,
        action: () => onInventoryAction('scan-bill'),
      },
      {
        id: 'inv-adjust-stock',
        category: 'Stock',
        title: 'Change Stock',
        breadcrumb: 'Stock > Change',
        desc: 'Add or take away pieces',
        icon: 'lucide:sliders-horizontal',
        keywords: [
          'adjust stock quantity inventory adjustment',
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
        category: 'Stock',
        title: 'Low Stock',
        breadcrumb: 'Stock > Low Stock',
        desc: 'Items that are running out',
        icon: 'lucide:alert-triangle',
        keywords: [
          'low stock & reorder alerts inventory filter',
          'low stock',
          'reorder level',
          'out of stock',
          'replenish',
          'critical inventory',
        ],
        isPopular: true,
        action: () => onNavigateTab('Inventory'),
      },
      {
        id: 'inv-raw-bom',
        category: 'Stock',
        title: 'Recipes and Raw Materials',
        breadcrumb: 'Stock > Raw Materials',
        desc: 'What goes into the items you make',
        icon: 'lucide:layers',
        keywords: [
          'raw materials & bom assemblies inventory',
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
        title: 'New Bill',
        breadcrumb: 'Billing > New Bill',
        desc: 'Tap items or scan barcodes, then take payment',
        icon: 'lucide:shopping-bag',
        keywords: [
          'make a bill',
          'pos counter billing new sale & checkout',
          'pos',
          'billing',
          'new sale',
          'invoice',
          'checkout',
          'counter sale',
          'cart',
          'retail billing',
        ],
        isPopular: true,
        action: () => onNavigateTab('POS'),
      },
      {
        id: 'pos-upi-qr',
        category: 'Billing',
        title: 'UPI Payment with QR',
        breadcrumb: 'Billing > Take Payment',
        desc: 'Show a QR code with the exact amount',
        icon: 'lucide:scan-barcode',
        keywords: [
          'dynamic upi qr code payment pos',
          'upi',
          'qr code',
          'gpay',
          'phonepe',
          'paytm',
          'bhim',
          'scan and pay',
          'digital payment',
        ],
        action: () => onNavigateTab('POS'),
      },
      {
        id: 'pos-split-tender',
        category: 'Billing',
        title: 'Part Cash, Part UPI',
        breadcrumb: 'Billing > Take Payment',
        desc: 'Take one bill in cash, UPI and udhar',
        icon: 'lucide:wallet',
        keywords: [
          'split tender & multi payment pos custom',
          'split payment',
          'custom split',
          'multi tender',
          'cash upi',
          'partial khata',
        ],
        action: () => onNavigateTab('POS'),
      },

      // 4. Cash Register & Day End Shifts
      {
        id: 'reg-open-shift',
        category: 'Money',
        title: 'Open Cash Drawer',
        breadcrumb: 'Cash > Open',
        desc: 'Enter the cash you start the day with',
        icon: 'lucide:wallet',
        keywords: [
          'open cash register shift',
          'open shift',
          'cash float',
          'opening balance',
          'cash register',
          'drawer',
          'shift start',
        ],
        isPopular: true,
        action: () => onNavigateTab('Register'),
      },
      {
        id: 'reg-cash-in-out',
        category: 'Money',
        title: 'Add or Take Out Cash',
        breadcrumb: 'Cash > Add or Take Out',
        desc: 'Write down cash that goes in or out',
        icon: 'lucide:banknote',
        keywords: [
          'cash in out movements register movement',
          'cash in',
          'cash out',
          'cash movement',
          'drawer drop',
          'petty cash',
        ],
        action: () => onNavigateTab('Register'),
      },
      {
        id: 'reg-close-shift',
        category: 'Money',
        title: 'Count Cash and Close',
        breadcrumb: 'Cash > Close',
        desc: 'Count your cash at the end of the day',
        icon: 'lucide:check-circle-2',
        keywords: [
          'close shift & eod audit cash register',
          'close shift',
          'eod',
          'end of day',
          'tally cash',
          'cash audit',
          'closing float',
        ],
        action: () => onNavigateTab('Register'),
      },

      // 5. Khata & Customer Ledgers
      {
        id: 'khata-add-customer',
        category: 'Money',
        title: 'Add Customer',
        breadcrumb: 'Khata > Add Customer',
        desc: 'Name, phone, address and udhar limit',
        icon: 'lucide:user-plus',
        keywords: [
          'add new customer profile khata',
          'add customer',
          'new customer',
          'client',
          'buyer',
          'khata account',
          'credit limit',
        ],
        isPopular: true,
        action: () => onNavigateTab('Khata'),
      },
      {
        id: 'khata-repayment',
        category: 'Money',
        title: 'Receive Payment',
        breadcrumb: 'Khata > Got Payment',
        desc: 'When a customer pays back udhar',
        icon: 'lucide:indian-rupee',
        keywords: [
          'record khata repayment receive payment',
          'repayment',
          'khata pay',
          'receive credit',
          'settle balance',
          'customer repayment',
        ],
        isPopular: true,
        action: () => onNavigateTab('Khata'),
      },
      {
        id: 'khata-whatsapp-remind',
        category: 'Money',
        title: 'Send Udhar Reminder',
        breadcrumb: 'Khata > Send Reminder',
        desc: 'Ask for payment on WhatsApp',
        icon: 'lucide:message-square',
        keywords: [
          'whatsapp due reminders khata payment',
          'whatsapp',
          'payment reminder',
          'overdue notice',
          'due payment',
          'khata reminder',
        ],
        action: () => onNavigateTab('Khata'),
      },

      // 6. Accounting & P&L
      {
        id: 'acc-pnl',
        category: 'Money',
        title: 'Profit and Loss',
        breadcrumb: 'Accounts > Profit',
        desc: 'Sales, costs and what is left',
        icon: 'lucide:calculator',
        keywords: [
          'profit & loss p&l statement accounts income',
          'pnl',
          'profit',
          'loss',
          'revenue',
          'margins',
          'gross profit',
          'net income',
          'financial report',
        ],
        isPopular: true,
        action: () => onNavigateTab('Accounting'),
      },
      {
        id: 'acc-expense',
        category: 'Money',
        title: 'Add Expense',
        breadcrumb: 'Accounts > Add Expense',
        desc: 'Rent, electricity, tea and repairs',
        icon: 'lucide:file-text',
        keywords: [
          'add operational expense voucher accounts log',
          'add expense',
          'expense voucher',
          'operating cost',
          'rent',
          'electricity',
          'freight',
          'overhead',
        ],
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
          'logo',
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
        title: 'AI Settings',
        breadcrumb: 'Account > App Settings > AI Settings',
        desc: 'Model, reply style, memory, shop notes and old chats',
        icon: 'lucide:sparkles',
        keywords: [
          'local ai models account app settings',
          'local ai',
          'offline ai',
          'model',
          'download model',
          'reply style',
          'memory',
          'shop notes',
          'delete chats',
          'lite',
          'balanced',
          'assistant',
        ],
        action: () => onOpenAccount('ai'),
      },
      {
        id: 'settings-business-model',
        category: 'Settings',
        title: 'Store Type',
        breadcrumb: 'Account > Store Features',
        desc: 'Retail, wholesale, making products or cafe',
        icon: 'lucide:layers',
        keywords: [
          'business type account store features',
          'business type',
          'business model',
          'retail',
          'wholesale',
          'manufacturing',
          'restaurant',
          'cafe',
        ],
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

      {
        id: 'settings-tours',
        category: 'Settings',
        title: 'Product Tours',
        breadcrumb: 'Account > Help',
        desc: 'Short tours of each page',
        icon: 'lucide:help-circle',
        keywords: [
          'product tours',
          'tour',
          'guide',
          'learn',
          'show me',
          'training',
          'sikho',
          'seekho',
          'sikhao',
          'kaise',
        ],
        action: () => onOpenAccount('help'),
      },
      {
        id: 'settings-help',
        category: 'Settings',
        title: 'Help',
        breadcrumb: 'Account > Help',
        desc: 'Tours and common questions',
        icon: 'lucide:help-circle',
        keywords: ['help', 'guide', 'how to', 'faq', 'question', 'support', 'tour', 'madad'],
        action: () => onOpenAccount('help'),
      },
      {
        id: 'settings-about',
        category: 'Settings',
        title: 'About OptiStore',
        breadcrumb: 'Account > About',
        desc: 'Version, privacy and terms',
        icon: 'lucide:info',
        keywords: ['about', 'version', 'privacy', 'terms', 'conditions', 'legal'],
        action: () => onOpenAccount('about'),
      },

      ...(testToolsOn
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
        category: 'Reports',
        title: 'Sales Report',
        breadcrumb: 'Reports',
        desc: 'Sales, best sellers and average bill',
        icon: 'lucide:bar-chart-2',
        keywords: [
          'sales performance & top skus reports',
          'analytics',
          'top products',
          'best sellers',
          'sales report',
          'performance',
          'charts',
          'revenue',
        ],
        isPopular: true,
        action: () => onNavigateTab('Analytics'),
      },

      // 10. User Security & Subscriptions
      {
        id: 'sec-master-pin',
        category: 'My Account',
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
        category: 'My Account',
        title: 'Your Profile',
        breadcrumb: 'Account > Edit',
        desc: 'Your name and role',
        icon: 'lucide:user',
        keywords: ['profile', 'user profile', 'account', 'email', 'name', 'credentials'],
        action: () => onOpenAccount('profile'),
      },
      {
        id: 'sec-logout',
        category: 'My Account',
        title: 'Log Out',
        breadcrumb: 'Account > Log Out',
        desc: 'Your store data stays on this phone',
        icon: 'lucide:log-out',
        keywords: ['logout', 'sign out', 'exit', 'switch user', 'log off'],
        action: () => onLogout(),
      },
    ],
    [onInventoryAction, onNavigateTab, onOpenAccount, onLogout, testToolsOn],
  );

  // Filter Search Items based on Query and Category Chip
  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const results = searchRegistry.filter((item) => {
      // Category filter
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }

      if (!q) {
        return item.isPopular ?? true;
      }

      const matchTitle = `${item.title} ${inHinglish(item.title)} ${inHinglish(item.desc)}`.toLowerCase().includes(q);
      const matchBreadcrumb = item.breadcrumb.toLowerCase().includes(q);
      const matchDesc = item.desc.toLowerCase().includes(q);
      const matchKeywords = item.keywords.some((kw) => kw.toLowerCase().includes(q));

      return matchTitle || matchBreadcrumb || matchDesc || matchKeywords;
    });
    return !q && selectedCategory === 'All' ? results.sort((a, b) => priority(a.id) - priority(b.id)) : results;
  }, [searchQuery, selectedCategory, searchRegistry]);

  const categories = ['All', 'Billing', 'Stock', 'Money', 'Staff', 'Reports', 'Settings', 'My Account'];

  const handleSelectResult = (item: HubSearchItem) => {
    onClose();
    item.action();
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    inputRef.current?.focus();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onShow={focusSoon}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View
        ref={layer}
        style={[
          styles.layer,
          computed.padTop(insets.top + 8),
          computed.padBottom(keyboard.isOpen ? keyboard.covered + 12 : bottom),
        ]}
        collapsable={false}
      >
        <Pressable style={s.fanScrim} onPress={onClose} accessibilityLabel="Close search" />

        <Animated.View
          style={[styles.drawer, s.fillCanvas, animated.slideUp(slideY)]}
          importantForAccessibility={behindTour}
        >
          {/* Category Filter Chips */}
          <View ref={tourRef('search.categories')} style={styles.categoryScrollWrap} collapsable={false}>
            <ScrollView
              horizontal
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={32}
              onScroll={({ nativeEvent: e }) =>
                setMoreCategories(e.contentOffset.x + e.layoutMeasurement.width < e.contentSize.width - 2)
              }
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
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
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
            {moreCategories && (
              <View pointerEvents="none" style={styles.fade}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="edge" x1="0%" x2="100%" y1="0%" y2="0%">
                      <Stop offset="0%" stopColor={colors.background} stopOpacity={0} />
                      <Stop offset="100%" stopColor={colors.background} />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill="url(#edge)" />
                </Svg>
              </View>
            )}
          </View>

          {/* Results Header Status */}
          <View style={styles.resultsHeaderRow}>
            <Text style={[styles.resultsCountText, s.textMuted]} accessibilityLiveRegion="polite">
              {searchQuery ? `${filteredResults.length} found` : 'Try one of these'}
            </Text>
          </View>

          {/* Results List */}
          <ScrollView
            style={styles.resultsScrollView}
            contentContainerStyle={[styles.resultsContentContainer, computed.padBottom(16)]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {filteredResults.length === 0 ? (
              <View style={styles.emptyResultsWrap}>
                <View style={[styles.emptyIconCircle, s.fillInput]}>
                  <IconifyIcon name="bitcoin-icons:search-outline" size={32} color={colors.textTertiary} />
                </View>
                <Text style={[styles.emptyTitle, s.text]}>Nothing Found</Text>
                <Text style={[styles.emptySub, s.textMuted]}>
                  There is nothing for "{searchQuery}". Try a word like "staff", "product", "gst" or "backup".
                </Text>
              </View>
            ) : (
              filteredResults.map((item, i) => (
                <TouchableOpacity
                  key={item.id}
                  ref={i === 0 ? tourRef('search.results') : undefined}
                  style={[styles.resultCard, s.fillSurface, s.line]}
                  activeOpacity={0.75}
                  onPress={() => handleSelectResult(item)}
                  accessibilityRole="button"
                >
                  {/* Left Icon */}
                  <View style={[styles.resultIconWrap, s.softPrimary]}>
                    <IconifyIcon name={item.icon} size={20} color={colors.primary} />
                  </View>

                  {/* Middle Content */}
                  <View style={styles.resultMainContent}>
                    {/* Title */}
                    <Text numberOfLines={1} style={[styles.resultTitle, s.text]}>
                      {item.title}
                    </Text>

                    {/* Description */}
                    <Text style={[styles.resultDesc, s.textMuted]} numberOfLines={1}>
                      {item.desc}
                    </Text>
                  </View>

                  <Text style={[styles.categoryBadge, s.softPrimary, s.textPrimary]} numberOfLines={1}>
                    {item.category}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </Animated.View>

        <View style={styles.fieldRow} importantForAccessibility={behindTour}>
          <View ref={tourRef('search.box')} style={[styles.field, s.fillSurface, s.lineInput]} collapsable={false}>
            <IconifyIcon name="lucide:search" size={20} color={colors.textSecondary} />
            <TextInput
              ref={inputRef}
              style={[styles.fieldInput, s.text]}
              placeholder={t.search.placeholder}
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={t.search.placeholder}
            />
            {!!searchQuery && (
              <TouchableOpacity
                onPress={handleClearSearch}
                style={styles.clearBtn}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Text style={[styles.clearText, s.textPrimary]}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            ref={tourRef('search.close')}
            style={[styles.closeBtn, s.fillPrimary]}
            activeOpacity={0.85}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <IconifyIcon name="lucide:x" size={24} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>
        <PageTour window="search" />
      </View>
    </Modal>
  );
};
