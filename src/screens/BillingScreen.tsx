import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Share,
  Vibration,
  Platform,
  Image,
  Modal as RNModal,
} from 'react-native';
import { customAlert as Alert, showAlert } from '../lib/customAlert';
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  useAppStore,
  type Product,
  type Customer,
  type Invoice,
  type SalesChannel,
  type InvoiceItem,
} from '../lib/store';
import { eyebrow } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { calculateGST } from '../lib/taxEngine';
import { resolveItemPrice } from '../lib/pricingEngine';
import { DynamicUpiModal } from '../components/DynamicUpiModal';
import {
  executeBulletproofCheckout,
  type CheckoutLineItem,
  getIndianFinancialYear,
} from '../lib/checkoutEngine';
import { getDatabase } from '../lib/db';
import { calculateCartTotals } from '../lib/cartTotals';
import { resolveAtomicBOM } from '../lib/bomEngine';
import { getContactBalances } from '../lib/khataEngine';
import { localDateString } from '../lib/utils';
import { generateReceiptText, executePrintOrSpool } from '../lib/printerEngine';

export type TenderMode = 'CASH' | 'UPI' | 'KHATA' | 'SPLIT';

export const BillingScreen: React.FC = () => {
  const {
    products,
    customers,
    businessProfile,
    businessConfig,
    printerConfig,
    colors,
    themeMode,
    reloadFromDatabase,
    setActiveTab,
    featureFlags,
    t,
    language,
  } = useAppStore();

  // Reliable dark mode detection matching active theme tokens
  const isDarkMode = colors.statusBarStyle === 'light-content';

  // Strict Monochromatic Tokens for high-contrast POS UI
  const mono = {
    canvas: colors.background, // #FFFFFF (light) / #121212 (dark)
    surface: colors.surface, // #F4F4F5 (light) / #1E1E1E (dark)
    cardBg: isDarkMode ? '#262626' : '#FFFFFF',
    innerCardBg: isDarkMode ? '#333333' : '#FFFFFF',
    stepperBg: isDarkMode ? '#333333' : '#E4E4E7',
    border: colors.border, // #E4E4E7 (light) / #333333 (dark)
    textPrimary: colors.text, // #09090B (light) / #F4F4F5 (dark)
    textSecondary: colors.textSecondary, // #71717A (light) / #A1A1AA (dark)
    textMuted: isDarkMode ? '#85858F' : '#A1A1AA',
    primaryFill: colors.primary,
    primaryText: isDarkMode ? '#09090B' : '#FFFFFF',
    // Strictly Functional Semantics
    success: colors.success, // #16A34A / #22C55E
    warning: colors.warning, // #D97706 / #F59E0B
    danger: colors.danger, // #DC2626 / #EF4444
    info: colors.info, // #475569 / #94A3B8
  };

  const [cart, setCart] = useState<InvoiceItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [channel, setChannel] = useState<SalesChannel>('retail');
  const [discountAmount, setDiscountAmount] = useState('0');

  // Customer Selector Modal State
  const [customerModalVisible, setCustomerModalVisible] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');

  // Camera Barcode Scanner State
  const [cameraVisible, setCameraVisible] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [isScanningActive, setIsScanningActive] = useState(true);

  // Split-Tender Payment Sheet State
  const [tenderSheetVisible, setTenderSheetVisible] = useState(false);
  const [tenderMode, setTenderMode] = useState<TenderMode>('CASH');
  const [cashSplit, setCashSplit] = useState('');
  const [upiSplit, setUpiSplit] = useState('');
  const [khataSplit, setKhataSplit] = useState('');

  // Dynamic UPI Modal State
  const [upiModalVisible, setUpiModalVisible] = useState(false);
  const [activeUpiTender, setActiveUpiTender] = useState<{
    cashPaise: number;
    upiPaise: number;
    khataPaise: number;
    previewInv: string;
  } | null>(null);

  // Checkout & Receipt Modal State
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);
  const [receiptVisible, setReceiptVisible] = useState(false);
  const [printStatus, setPrintStatus] = useState<'PENDING_PRINT' | 'PRINTED'>('PENDING_PRINT');

  // Fast-Moving Top 12 Items (Current Stock Descending)
  const fastMovingItems = useMemo(() => {
    return [...products]
      .filter((p) => p.stockQuantity > 0 || p.stockQuantity !== undefined)
      .sort((a, b) => b.stockQuantity - a.stockQuantity)
      .slice(0, 12);
  }, [products]);

  // Filtered products for instant search
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
    );
  }, [searchQuery, products]);

  // Filtered customer list for modal
  const filteredCustomers = useMemo(() => {
    const q = customerSearchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.gstin && c.gstin.toLowerCase().includes(q))
    );
  }, [customerSearchQuery, customers]);

  // Cart operations
  const addToCart = (product: Product) => {
    if (product.stockQuantity <= 0) {
      Alert.alert('Out of Stock', `${product.name} is currently out of stock.`);
      return;
    }

    try {
      Vibration.vibrate(40);
    } catch {}

    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.productId === product.id);
      const currentQty = existing ? existing.quantity + 1 : 1;

      if (currentQty > product.stockQuantity) {
        Alert.alert('Stock Limit', `Cannot add more. Only ${product.stockQuantity} units available in inventory.`);
        return prevCart;
      }

      const priceResult = resolveItemPrice({
        product,
        quantity: currentQty,
        channel,
        customerTier: selectedCustomer?.tier,
      });

      if (existing) {
        return prevCart.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                quantity: currentQty,
                price: priceResult.unitPrice,
                total: priceResult.lineTotal,
                isWholesaleApplied: priceResult.isWholesaleApplied,
              }
            : item
        );
      }

      return [
        ...prevCart,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          price: priceResult.unitPrice,
          originalPrice: product.sellingPrice,
          quantity: 1,
          total: priceResult.lineTotal,
          unit: product.unit || 'pcs',
          isWholesaleApplied: priceResult.isWholesaleApplied,
        },
      ];
    });
  };

  // Prices depend on Retail / Wholesale and the customer, so refresh the cart when either changes
  useEffect(() => {
    setCart((prevCart) =>
      prevCart.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return item;
        const price = resolveItemPrice({ product, quantity: item.quantity, channel, customerTier: selectedCustomer?.tier });
        return { ...item, price: price.unitPrice, total: price.lineTotal, isWholesaleApplied: price.isWholesaleApplied };
      })
    );
  }, [channel, selectedCustomer?.tier]);

  const updateQuantity = (productId: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    try {
      Vibration.vibrate(25);
    } catch {}

    setCart((prevCart) => {
      return prevCart
        .map((item) => {
          if (item.productId === productId) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
            if (newQty > product.stockQuantity) {
              Alert.alert('Stock Limit', `Only ${product.stockQuantity} units available in stock.`);
              return item;
            }

            const priceResult = resolveItemPrice({
              product,
              quantity: newQty,
              channel,
              customerTier: selectedCustomer?.tier,
            });

            return {
              ...item,
              quantity: newQty,
              price: priceResult.unitPrice,
              total: priceResult.lineTotal,
              isWholesaleApplied: priceResult.isWholesaleApplied,
            };
          }
          return item;
        })
        .filter(Boolean) as InvoiceItem[];
    });
  };

  const removeFromCart = (productId: string) => {
    try {
      Vibration.vibrate(50);
    } catch {}
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  // Barcode scanner trigger handler
  const handleOpenBarcodeScanner = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Camera Permission', 'Camera access is required to scan product barcodes.');
        return;
      }
    }
    setIsScanningActive(true);
    setCameraVisible(true);
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (!isScanningActive) return;
    setIsScanningActive(false);

    const scannedCode = data.trim();
    const matchedProduct = products.find(
      (p) =>
        (p.barcode && p.barcode.trim() === scannedCode) ||
        p.sku.toLowerCase() === scannedCode.toLowerCase()
    );

    if (matchedProduct) {
      try {
        Vibration.vibrate(60);
      } catch {}
      addToCart(matchedProduct);
      setCameraVisible(false);
      Alert.alert('Item Added', `Scanned: ${matchedProduct.name}`);
    } else {
      Alert.alert('Barcode Not Found', `No item registered with barcode: ${scannedCode}`, [
        { text: 'Scan Again', onPress: () => setIsScanningActive(true) },
        { text: 'Close', onPress: () => setCameraVisible(false), style: 'cancel' },
      ]);
    }
  };

  // Tax & Financial Calculations
  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  const totalItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const numericDiscount = Math.min(subtotal, Math.max(0, parseFloat(discountAmount) || 0));

  const buyerStateCode = selectedCustomer?.stateCode || businessProfile.stateCode || '27';
  const isInterState = Boolean(
    businessProfile.stateCode && buyerStateCode && businessProfile.stateCode.trim() !== buyerStateCode.trim()
  );

  const checkoutItems: CheckoutLineItem[] = cart.map((c) => {
    const prod = products.find((p) => p.id === c.productId);
    return {
      itemId: c.productId,
      name: c.name,
      hsn: prod?.hsnCode || '0000',
      costPrice: Math.round((prod?.costPrice || c.price || 0) * 100),
      sellingPrice: Math.round((c.price || 0) * 100),
      cgstRate: prod?.cgstRate ?? 900,
      sgstRate: prod?.sgstRate ?? 900,
      igstRate: prod?.igstRate ?? 1800,
      qty: c.quantity,
    };
  });
  const discountPaise = Math.round(numericDiscount * 100);
  const totals = calculateCartTotals(checkoutItems, discountPaise, isInterState);
  const taxableAmount = totals.taxable / 100;

  const taxSplit = {
    taxableAmount,
    rate: businessProfile.defaultGstRate || 18,
    isInterState,
    cgstRate: isInterState ? 0 : 9,
    cgstAmount: totals.cgst / 100,
    sgstRate: isInterState ? 0 : 9,
    sgstAmount: totals.sgst / 100,
    igstRate: isInterState ? 18 : 0,
    igstAmount: totals.igst / 100,
    totalTax: totals.tax / 100,
    totalWithTax: totals.netPayable / 100,
  };

  const totalAmount = taxSplit.totalWithTax;
  const totalPaise = totals.netPayable;

  // Split-Tender Allocation
  let cashPaise = 0;
  let upiPaise = 0;
  let khataPaise = 0;

  if (tenderMode === 'CASH') {
    cashPaise = totalPaise;
  } else if (tenderMode === 'UPI') {
    upiPaise = totalPaise;
  } else if (tenderMode === 'KHATA') {
    khataPaise = totalPaise;
  } else if (tenderMode === 'SPLIT') {
    cashPaise = Math.round((parseFloat(cashSplit) || 0) * 100);
    upiPaise = Math.round((parseFloat(upiSplit) || 0) * 100);
    khataPaise = Math.round((parseFloat(khataSplit) || 0) * 100);
  }

  const totalAllocatedPaise = cashPaise + upiPaise + khataPaise;
  const remainingUnallocatedPaise = totalPaise - totalAllocatedPaise;

  // Checkout Execution
  const handleOpenTenderSheet = () => {
    if (cart.length === 0) {
      Alert.alert(t.alerts.cartEmptyTitle, t.alerts.cartEmptyMsg);
      return;
    }
    if (businessConfig.requireCustomerForCheckout && !selectedCustomer) {
      Alert.alert('Customer Required', 'This business model requires selecting a customer profile.');
      return;
    }
    setTenderSheetVisible(true);
  };

  const handleInitiateCheckout = async (limitAccepted = false) => {
    if (tenderMode === 'KHATA' && (!selectedCustomer || selectedCustomer.id === 'cust-walkin')) {
      Alert.alert('Customer Required for Khata', 'Please select a registered customer to extend Khata credit.');
      return;
    }

    if (tenderMode === 'SPLIT') {
      if (remainingUnallocatedPaise !== 0) {
        Alert.alert(
          'Tender Mismatch',
          `Allocated amount must equal ₹${(totalPaise / 100).toFixed(2)}. Remaining unallocated: ₹${(
            remainingUnallocatedPaise / 100
          ).toFixed(2)}.`
        );
        return;
      }
      if (khataPaise > 0 && (!selectedCustomer || selectedCustomer.id === 'cust-walkin')) {
        Alert.alert('Customer Required for Khata', 'Please select a registered customer to add Khata balance.');
        return;
      }
    }

    if (khataPaise > 0 && selectedCustomer && !limitAccepted) {
      const balances = await getContactBalances(await getDatabase(), 'CUSTOMER');
      const owedPaise = balances.find((b) => b.id === selectedCustomer.id)?.calculatedBalance || 0;
      const limitPaise = Math.round((selectedCustomer.creditLimit || 20000) * 100);
      if (owedPaise + khataPaise > limitPaise) {
        Alert.alert(
          'Over Credit Limit',
          `${selectedCustomer.name} will owe ₹${((owedPaise + khataPaise) / 100).toFixed(2)}. The limit is ₹${(limitPaise / 100).toFixed(2)}.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Give Credit Anyway', onPress: () => handleInitiateCheckout(true) },
          ]
        );
        return;
      }
    }

    // POS Cash Guard: Verify that a cash register shift is open before taking cash
    if (cashPaise > 0 && featureFlags.enableCashRegister) {
      const db = await getDatabase();
      const activeShift = await db.getFirstAsync<{ id: string }>(
        "SELECT id FROM cash_shifts WHERE status = 'OPEN' LIMIT 1"
      );
      if (!activeShift) {
        Alert.alert(
          t.alerts.shiftRequiredTitle,
          t.alerts.shiftRequiredMsg,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open Register',
              onPress: () => {
                setTenderSheetVisible(false);
                setActiveTab('Register');
              },
            },
          ]
        );
        return;
      }
    }

    setTenderSheetVisible(false);

    // If UPI tender is active, open Dynamic UPI QR Modal
    if (upiPaise > 0) {
      const { fyShort } = getIndianFinancialYear();
      const previewInv = `CE/${fyShort}/...`;
      setActiveUpiTender({
        cashPaise,
        upiPaise,
        khataPaise,
        previewInv,
      });
      setUpiModalVisible(true);
      return;
    }

    // Direct Cash / Khata checkout
    await processCheckoutFinal({
      cashPaise,
      upiPaise: 0,
      khataPaise,
      upiRef: undefined,
    });
  };

  const processCheckoutFinal = async (params: {
    cashPaise: number;
    upiPaise: number;
    khataPaise: number;
    upiRef?: string;
  }) => {
    try {
      const db = await getDatabase();

      if (params.cashPaise > 0 && featureFlags.enableCashRegister) {
        const activeShift = await db.getFirstAsync<{ id: string }>(
          "SELECT id FROM cash_shifts WHERE status = 'OPEN' LIMIT 1"
        );
        if (!activeShift) {
          Alert.alert(
            t.alerts.shiftRequiredTitle,
            t.alerts.shiftRequiredMsg,
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Open Register',
                onPress: () => setActiveTab('Register'),
              },
            ]
          );
          return;
        }
      }

      const customerId = selectedCustomer ? selectedCustomer.id : 'cust-walkin';
      const customerName = selectedCustomer ? selectedCustomer.name : 'Walk-in Cashier Sale';

      const b2bDetails = {
        buyerGstin: selectedCustomer?.gstin || '',
        stateCode: buyerStateCode,
        companyName: selectedCustomer?.name || '',
      };
      // Cafes make items to order, so each sale also uses up the recipe's ingredients
      const rawMaterials = businessConfig.deductRawMaterialsOnSale
        ? cart.flatMap((c) =>
            resolveAtomicBOM(products, c.productId, c.quantity).map((need) => ({
              itemId: need.componentProductId,
              qty: need.requiredQty,
            }))
          )
        : [];

      const checkoutResult = await executeBulletproofCheckout(db, {
        customerId,
        customerName,
        isInterState,
        discount: discountPaise,
        rawMaterials,
        meta: {
          customerName,
          customerPhone: selectedCustomer?.phone,
          customerEmail: selectedCustomer?.email,
          customerAddress: selectedCustomer?.address,
          discount: numericDiscount,
          discountBeforeTax: true,
          channel,
          invoiceType: 'tax-invoice',
          b2bDetails,
          taxSplit,
        },
        mode: tenderMode,
        cashPaid: params.cashPaise,
        upiPaid: params.upiPaise,
        khataAdded: params.khataPaise,
        upiRef: params.upiRef,
        items: checkoutItems,
        sellerSnapshot: {
          tradeName: businessProfile.tradeName || 'OptiStore Flagship',
          gstin: businessProfile.gstin || '',
          address: businessProfile.address || '',
          phone: businessProfile.phone || '',
        },
      }, featureFlags);

      const createdInvoice: Invoice = {
        id: checkoutResult.transactionId,
        invoiceNumber: checkoutResult.invoiceNumber,
        customerId,
        customerName,
        customerPhone: selectedCustomer?.phone || '',
        customerEmail: selectedCustomer?.email || '',
        customerAddress: selectedCustomer?.address || '',
        date: localDateString(),
        items: cart.map((c, i) => ({ ...c, hsnCode: checkoutItems[i].hsn })),
        subtotal,
        discount: numericDiscount,
        tax: taxSplit.totalTax,
        totalAmount: checkoutResult.netPayable / 100,
        status: params.upiPaise > 0 && params.upiRef === 'PENDING' ? 'Pending' : 'Paid',
        paymentMethod:
          tenderMode === 'CASH'
            ? 'Cash'
            : tenderMode === 'UPI'
            ? 'UPI'
            : tenderMode === 'KHATA'
            ? 'Bank Transfer'
            : 'Split Payment',
        channel,
        invoiceType: 'tax-invoice',
        b2bDetails,
        taxSplit,
        sellerTradeName: businessProfile.tradeName || 'OptiStore Flagship',
        sellerGstin: businessProfile.gstin || '',
        sellerAddress: businessProfile.address || '',
        sellerPhone: businessProfile.phone || '',
      };

      await reloadFromDatabase();

      setReceiptInvoice(createdInvoice);
      setPrintStatus('PENDING_PRINT');
      setReceiptVisible(true);
      Alert.alert('Success', t.alerts.saleSuccessToast(createdInvoice.invoiceNumber, `₹${createdInvoice.totalAmount.toFixed(2)}`));
      setCart([]);
      setSelectedCustomer(null);
      setDiscountAmount('0');
      setCashSplit('');
      setUpiSplit('');
      setKhataSplit('');
    } catch (err: any) {
      console.error('[BillingScreen] Checkout error:', err);
      Alert.alert('Checkout Failed', err?.message || 'The sale could not be saved. Please try again.');
    }
  };

  const handlePrintReceipt = async () => {
    if (!receiptInvoice) return;
    try {
      const text = generateReceiptText(receiptInvoice, businessProfile, printerConfig);
      const result = await executePrintOrSpool(text, printerConfig);
      if (!result.success) return;
      const db = await getDatabase();
      await db.runAsync(
        'UPDATE transactions SET print_status = ?, updated_at = ? WHERE id = ?',
        ['PRINTED', Date.now(), receiptInvoice.id]
      );
      setPrintStatus('PRINTED');
    } catch (err: any) {
      Alert.alert('Printer Error', err?.message || 'Failed to communicate with printer driver.');
    }
  };

  const handleShareReceipt = async () => {
    if (!receiptInvoice) return;
    try {
      const summaryText =
        `TAX INVOICE: ${receiptInvoice.invoiceNumber}\n` +
        `Store: ${businessProfile.tradeName} (GSTIN: ${businessProfile.gstin})\n` +
        `Customer: ${receiptInvoice.customerName}\n` +
        `Date: ${receiptInvoice.date}\n` +
        `Total: ₹${receiptInvoice.totalAmount.toFixed(2)} (${receiptInvoice.paymentMethod})\n` +
        `Thank you for your business!`;

      await Share.share({ message: summaryText });
    } catch (error) {
      console.warn('Share error:', error);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: mono.canvas }]}>
      {/* 1. Header Search Bar with Embedded Camera Barcode Trigger */}
      <View style={[styles.headerContainer, { backgroundColor: mono.surface, borderBottomColor: mono.border }]}>
        <View style={[styles.searchBarWrapper, { backgroundColor: mono.cardBg, borderColor: mono.border }]}>
          <IconifyIcon name="lucide:search" size={17} color={mono.textSecondary} />
          <TextInput
            placeholder={t.pos.searchPlaceholder}
            placeholderTextColor={mono.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, { color: mono.textPrimary }]}
            autoCapitalize="none"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.searchClearBtn}>
              <IconifyIcon name="lucide:x" size={15} color={mono.textSecondary} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={[styles.cameraTriggerBtn, { borderColor: mono.border }]}
            onPress={handleOpenBarcodeScanner}
            activeOpacity={0.7}
          >
            <IconifyIcon name="lucide:scan-barcode" size={18} color={mono.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Optional Retail / Wholesale POS Channel Toggle */}
        {businessConfig.showPOSChannelToggle && (
          <View style={styles.channelSegmentRow}>
            <TouchableOpacity
              style={[
                styles.channelBtn,
                channel === 'retail'
                  ? { backgroundColor: mono.primaryFill }
                  : { backgroundColor: 'transparent', borderColor: mono.border, borderWidth: 1 },
              ]}
              onPress={() => setChannel('retail')}
            >
              <Text
                style={[
                  styles.channelBtnText,
                  { color: channel === 'retail' ? mono.primaryText : mono.textPrimary },
                ]}
              >
                Retail
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.channelBtn,
                channel === 'wholesale'
                  ? { backgroundColor: mono.primaryFill }
                  : { backgroundColor: 'transparent', borderColor: mono.border, borderWidth: 1 },
              ]}
              onPress={() => setChannel('wholesale')}
            >
              <Text
                style={[
                  styles.channelBtnText,
                  { color: channel === 'wholesale' ? mono.primaryText : mono.textPrimary },
                ]}
              >
                Wholesale
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Instant Search Matches Overlay Card */}
        {filteredProducts.length > 0 && (
          <View style={[styles.searchMatchesCard, { backgroundColor: mono.surface, borderColor: mono.border }]}>
            <Text style={[styles.sectionHeading, { color: mono.textSecondary }]}>Search Results ({filteredProducts.length})</Text>
            {filteredProducts.slice(0, 6).map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.searchResultRow, { borderBottomColor: mono.border }]}
                onPress={() => {
                  addToCart(item);
                  setSearchQuery('');
                }}
              >
                <View style={[styles.searchItemImgBox, { backgroundColor: mono.innerCardBg, borderColor: mono.border }]}>
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={styles.searchItemImg} />
                  ) : (
                    <IconifyIcon name="lucide:package" size={16} color={mono.textSecondary} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.searchItemName, { color: mono.textPrimary }]}>{item.name}</Text>
                  <Text style={[styles.searchItemMeta, { color: mono.textSecondary }]}>
                    SKU: {item.sku} • Stock: {item.stockQuantity} {item.unit || 'pcs'}
                  </Text>
                </View>
                <Text style={[styles.searchItemPrice, { color: mono.textPrimary }]}>
                  ₹{item.sellingPrice.toFixed(2)}
                </Text>
                <View style={[styles.addBadge, { backgroundColor: mono.primaryFill }]}>
                  <Text style={[styles.addBadgeText, { color: mono.primaryText }]}>+ Add</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* 2. Customer Selector (Walk-in vs Khata Credit Account) */}
        <View style={[styles.cardContainer, { backgroundColor: mono.surface }]}>
          <Text style={[styles.sectionHeading, { color: mono.textSecondary }]}>Customer Account</Text>

          <View style={styles.customerSegmentWrapper}>
            {/* Option 1: Walk-in */}
            <TouchableOpacity
              style={[
                styles.customerSegmentBtn,
                !selectedCustomer
                  ? { backgroundColor: mono.primaryFill, borderColor: mono.primaryFill }
                  : { backgroundColor: 'transparent', borderColor: mono.border },
              ]}
              onPress={() => setSelectedCustomer(null)}
            >
              <Text
                style={[
                  styles.customerSegmentText,
                  { color: !selectedCustomer ? mono.primaryText : mono.textPrimary },
                ]}
              >
                Walk-in
              </Text>
            </TouchableOpacity>

            {/* Option 2: Select Account / Khata */}
            <TouchableOpacity
              style={[
                styles.customerSegmentBtn,
                selectedCustomer
                  ? { backgroundColor: mono.primaryFill, borderColor: mono.primaryFill }
                  : { backgroundColor: 'transparent', borderColor: mono.border },
              ]}
              onPress={() => setCustomerModalVisible(true)}
            >
              <Text
                style={[
                  styles.customerSegmentText,
                  { color: selectedCustomer ? mono.primaryText : mono.textPrimary },
                ]}
              >
                {selectedCustomer ? selectedCustomer.name : 'Select Account / Khata'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Selected Customer Active Info Card */}
          {selectedCustomer && (
            <View style={[styles.customerInfoBar, { backgroundColor: mono.cardBg, borderColor: mono.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.customerActiveName, { color: mono.textPrimary }]}>
                  {selectedCustomer.name}
                </Text>
                <Text style={[styles.customerActiveSub, { color: mono.textSecondary }]}>
                  Phone: {selectedCustomer.phone || 'N/A'} • GSTIN: {selectedCustomer.gstin || 'Unregistered'}
                </Text>
              </View>

              {/* Debt Status Badge */}
              <View style={styles.customerDebtBox}>
                {(selectedCustomer.currentBalance || 0) > 0 ? (
                  <View style={[styles.debtBadge, { backgroundColor: mono.warning + '20', borderColor: mono.warning }]}>
                    <Text style={[styles.debtBadgeText, { color: mono.warning }]}>
                      Due: ₹{(selectedCustomer.currentBalance || 0).toFixed(2)}
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.debtBadge, { backgroundColor: mono.border, borderColor: mono.border }]}>
                    <Text style={[styles.debtBadgeText, { color: mono.textSecondary }]}>Due: ₹0.00</Text>
                  </View>
                )}
                <TouchableOpacity
                  onPress={() => setSelectedCustomer(null)}
                  style={styles.customerClearIconBtn}
                >
                  <IconifyIcon name="lucide:x" size={16} color={mono.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* 3. Fast-Moving Items Grid (When Cart is Empty) */}
        {cart.length === 0 ? (
          <View style={[styles.cardContainer, { backgroundColor: mono.surface }]}>
            <View style={styles.fastMovingHeaderRow}>
              <Text style={[styles.sectionHeading, { color: mono.textSecondary }]}>{t.pos.quickAdd}</Text>
              <Text style={[styles.fastMovingSubText, { color: mono.textSecondary }]}>{t.alerts.cartEmptyMsg}</Text>
            </View>

            <View style={styles.fastMovingGrid}>
              {fastMovingItems.map((item) => {
                const isLowStock = item.stockQuantity <= item.reorderLevel;

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.fastMovingCard,
                      { backgroundColor: mono.cardBg },
                    ]}
                    onPress={() => addToCart(item)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.fastMovingTopRow}>
                      <View style={[styles.fastMovingImgBox, { backgroundColor: mono.innerCardBg }]}>
                        {item.imageUrl ? (
                          <Image source={{ uri: item.imageUrl }} style={styles.fastMovingImg} />
                        ) : (
                          <IconifyIcon name="lucide:package" size={18} color={mono.textSecondary} />
                        )}
                      </View>
                      <View style={{ flex: 1, marginLeft: 8 }}>
                        <Text style={[styles.fastMovingItemName, { color: mono.textPrimary }]} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <Text style={[styles.fastMovingSku, { color: mono.textSecondary }]}>SKU: {item.sku}</Text>
                      </View>
                    </View>

                    <View style={styles.fastMovingBottomRow}>
                      <Text style={[styles.fastMovingPrice, { color: mono.textPrimary }]}>
                        ₹{item.sellingPrice.toFixed(2)}
                      </Text>

                      {isLowStock && (
                        <View style={styles.lowStockBadgeRow}>
                          <View style={[styles.amberDot, { backgroundColor: mono.warning }]} />
                          <Text style={[styles.lowStockText, { color: mono.warning }]}>
                            Low ({item.stockQuantity})
                          </Text>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : (
          /* 4. Cart Item Rows & Inline Controls (When Items in Cart) */
          <View style={[styles.cardContainer, { backgroundColor: mono.surface }]}>
            <View style={styles.cartHeaderRow}>
              <Text style={[styles.sectionHeading, { color: mono.textSecondary }]}>
                Cart ({totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'})
              </Text>
              <TouchableOpacity onPress={() => setCart([])}>
                <Text style={[styles.clearCartText, { color: mono.danger }]}>Clear All</Text>
              </TouchableOpacity>
            </View>

            {cart.map((item) => {
              const productObj = products.find((p) => p.id === item.productId);
              return (
                <View key={item.productId} style={[styles.cartRow, { borderBottomColor: mono.border }]}>
                  <View style={[styles.cartThumbWrap, { backgroundColor: mono.innerCardBg, borderColor: mono.border }]}>
                    {productObj?.imageUrl ? (
                      <Image source={{ uri: productObj.imageUrl }} style={styles.cartThumbImg} />
                    ) : (
                      <IconifyIcon name="lucide:package" size={16} color={mono.textSecondary} />
                    )}
                  </View>

                  <View style={styles.cartRowBody}>
                    <View style={styles.cartRowLine}>
                      <View style={styles.cartRowInfo}>
                        <Text style={[styles.cartRowName, { color: mono.textPrimary }]}>
                          {item.name}
                        </Text>
                        <Text style={[styles.cartRowUnitPrice, { color: mono.textSecondary }]}>
                          ₹{item.price.toFixed(2)} / {item.unit || 'pcs'}
                          {item.isWholesaleApplied ? ' (Wholesale)' : ''}
                        </Text>
                      </View>

                      {/* Trash Delete Trigger */}
                      <TouchableOpacity
                        style={styles.trashBtn}
                        onPress={() => removeFromCart(item.productId)}
                        activeOpacity={0.6}
                      >
                        <IconifyIcon name="lucide:trash-2" size={16} color={mono.textSecondary} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.cartRowLine}>
                      {/* Monochromatic Squared Numeric Stepper */}
                      <View style={styles.stepperContainer}>
                        <TouchableOpacity
                          style={[styles.stepperSquareBtn, { backgroundColor: mono.stepperBg, borderColor: mono.border }]}
                          onPress={() => updateQuantity(item.productId, -1)}
                        >
                          <Text style={[styles.stepperBtnText, { color: mono.textPrimary }]}>-</Text>
                        </TouchableOpacity>

                        <Text style={[styles.stepperQtyText, { color: mono.textPrimary }]}>{item.quantity}</Text>

                        <TouchableOpacity
                          style={[styles.stepperSquareBtn, { backgroundColor: mono.stepperBg, borderColor: mono.border }]}
                          onPress={() => updateQuantity(item.productId, 1)}
                        >
                          <Text style={[styles.stepperBtnText, { color: mono.textPrimary }]}>+</Text>
                        </TouchableOpacity>
                      </View>

                      {/* Total Line Price */}
                      <Text style={[styles.cartRowLineTotal, { color: mono.textPrimary }]}>
                        ₹{item.total.toFixed(2)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}

            {/* Discount Row */}
            <View style={[styles.discountBarRow, { borderTopColor: mono.border }]}>
              <Text style={[styles.discountLabel, { color: mono.textSecondary }]}>Custom Discount (₹):</Text>
              <TextInput
                value={discountAmount}
                onChangeText={setDiscountAmount}
                keyboardType="numeric"
                style={[
                  styles.discountInputBox,
                  { backgroundColor: mono.innerCardBg, borderColor: mono.border, color: mono.textPrimary },
                ]}
                placeholder="0.00"
                placeholderTextColor={mono.textSecondary}
              />
            </View>
          </View>
        )}
      </ScrollView>

      {/* 5. Checkout Action Footer (Sticky above Tab Bar) */}
      <View style={[styles.footerContainer, { backgroundColor: mono.surface, borderTopColor: mono.border }]}>
        {/* Top Row: Taxable & GST Split */}
        <View style={styles.footerTopRow}>
          <Text style={[styles.footerTaxText, { color: mono.textSecondary }]}>
            Taxable: ₹{taxableAmount.toFixed(2)}
          </Text>
          <Text style={[styles.footerDividerText, { color: mono.border }]}>|</Text>
          <Text style={[styles.footerTaxText, { color: mono.textSecondary }]}>
            GST ({businessProfile.defaultGstRate || 18}%): ₹{taxSplit.totalTax.toFixed(2)}
          </Text>
        </View>

        {/* Bottom Row: Net Payable & Primary Charge CTA */}
        <View style={styles.footerBottomRow}>
          <View style={styles.footerTotalsLeft}>
            <Text style={[styles.footerTotalQty, { color: mono.textSecondary }]}>
              {totalItemsCount} {totalItemsCount === 1 ? 'unit' : 'units'}
            </Text>
            <Text style={[styles.footerTotalAmount, { color: mono.textPrimary }]}>
              ₹{totalAmount.toFixed(2)}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.primaryChargeButton,
              {
                backgroundColor: cart.length === 0 ? mono.border : mono.primaryFill,
              },
            ]}
            disabled={cart.length === 0}
            onPress={handleOpenTenderSheet}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.primaryChargeButtonText,
                { color: cart.length === 0 ? mono.textSecondary : mono.primaryText },
              ]}
            >
              {t.pos.chargeButton(`₹${totalAmount.toFixed(2)}`)}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 6. Customer Account Selection Modal */}
      <Modal
        visible={customerModalVisible}
        title="Select Customer / Khata Account"
        onClose={() => setCustomerModalVisible(false)}
      >
        <View style={styles.modalBody}>
          <View style={[styles.modalSearchBox, { backgroundColor: mono.surface, borderColor: mono.border }]}>
            <IconifyIcon name="lucide:search" size={16} color={mono.textSecondary} />
            <TextInput
              placeholder="Search by customer name or phone..."
              placeholderTextColor={mono.textSecondary}
              value={customerSearchQuery}
              onChangeText={setCustomerSearchQuery}
              style={[styles.modalSearchInput, { color: mono.textPrimary }]}
            />
          </View>

          <ScrollView style={{ maxHeight: 350 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {filteredCustomers.map((cust) => {
              const hasDebt = (cust.currentBalance || 0) > 0;

              return (
                <TouchableOpacity
                  key={cust.id}
                  style={[styles.customerModalRow, { borderBottomColor: mono.border }]}
                  onPress={() => {
                    setSelectedCustomer(cust);
                    setCustomerModalVisible(false);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.custModalName, { color: mono.textPrimary }]}>{cust.name}</Text>
                    <Text style={[styles.custModalPhone, { color: mono.textSecondary }]}>
                      {cust.phone || 'No phone'} • {cust.tier || 'Standard'}
                    </Text>
                  </View>

                  {hasDebt ? (
                    <View style={[styles.debtBadge, { backgroundColor: mono.warning + '20', borderColor: mono.warning }]}>
                      <Text style={[styles.debtBadgeText, { color: mono.warning }]}>
                        Due: ₹{(cust.currentBalance || 0).toFixed(2)}
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.debtBadgeText, { color: mono.textSecondary }]}>Due: ₹0.00</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </Modal>

      {/* 7. Camera Barcode Scanner Modal */}
      <RNModal
        visible={cameraVisible}
        animationType="slide"
        onRequestClose={() => setCameraVisible(false)}
      >
        <View style={[styles.cameraModalContainer, { backgroundColor: '#000000' }]}>
          <View style={styles.cameraHeader}>
            <Text style={styles.cameraTitle}>Scan Product Barcode</Text>
            <TouchableOpacity
              style={styles.cameraCloseBtn}
              onPress={() => setCameraVisible(false)}
            >
              <IconifyIcon name="lucide:x" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <CameraView
            style={StyleSheet.absoluteFillObject}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ['qr', 'ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'],
            }}
            onBarcodeScanned={isScanningActive ? handleBarcodeScanned : undefined}
          />

          {/* Monochromatic Barcode Framing Overlay */}
          <View style={styles.scannerOverlay}>
            <View style={styles.scannerTargetBox}>
              <View style={[styles.targetCorner, styles.targetTopLeft]} />
              <View style={[styles.targetCorner, styles.targetTopRight]} />
              <View style={[styles.targetCorner, styles.targetBottomLeft]} />
              <View style={[styles.targetCorner, styles.targetBottomRight]} />
            </View>
            <Text style={styles.scannerInstructionText}>Align barcode inside the frame</Text>
          </View>
        </View>
      </RNModal>

      {/* 8. Split-Tender Payment Sheet Modal */}
      <Modal
        visible={tenderSheetVisible}
        title="Payment Tender Breakdown"
        onClose={() => setTenderSheetVisible(false)}
      >
        <View style={styles.modalBody}>
          <Text style={[styles.tenderTotalAmountDisplay, { color: mono.textPrimary }]}>
            Total: ₹{totalAmount.toFixed(2)}
          </Text>

          {/* Segmented Tender Mode Chips */}
          <View style={styles.tenderModesRow}>
            {(
              [
                { id: 'CASH' as const, label: t.pos.cashTendered },
                { id: 'UPI' as const, label: t.pos.upiTendered },
                ...(featureFlags.enableKhataCRM ? [{ id: 'KHATA' as const, label: t.pos.khataCredit }] : []),
                { id: 'SPLIT' as const, label: 'Custom Split' },
              ]
            ).map((m) => {
              const isSelected = tenderMode === m.id;

              return (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.tenderChip,
                    isSelected
                      ? { backgroundColor: mono.primaryFill, borderColor: mono.primaryFill }
                      : { backgroundColor: mono.surface, borderColor: mono.border },
                  ]}
                  onPress={() => setTenderMode(m.id)}
                >
                  <Text
                    style={[
                      styles.tenderChipText,
                      { color: isSelected ? mono.primaryText : mono.textPrimary },
                    ]}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Custom Split-Tender Numeric Inputs */}
          {tenderMode === 'SPLIT' && (
            <View style={[styles.splitTenderBox, { backgroundColor: mono.surface, borderColor: mono.border }]}>
              <Text style={[styles.splitTenderHeading, { color: mono.textPrimary }]}>
                Custom Split Allocation
              </Text>

              <View style={styles.splitInputColumns}>
                <View style={{ flex: 1 }}>
                  <Input
                    label={`${t.pos.cashTendered} (₹)`}
                    value={cashSplit}
                    onChangeText={setCashSplit}
                    keyboardType="numeric"
                    placeholder="0.00"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label={`${t.pos.upiTendered} (₹)`}
                    value={upiSplit}
                    onChangeText={setUpiSplit}
                    keyboardType="numeric"
                    placeholder="0.00"
                  />
                </View>
                {featureFlags.enableKhataCRM && (
                  <View style={{ flex: 1 }}>
                    <Input
                      label={`${t.pos.khataCredit} (₹)`}
                      value={khataSplit}
                      onChangeText={setKhataSplit}
                      keyboardType="numeric"
                      placeholder="0.00"
                    />
                  </View>
                )}
              </View>

              {/* Functional Semantic Balanced Indicator */}
              <View style={[styles.splitBalanceIndicator, { borderTopColor: mono.border }]}>
                <Text style={[styles.splitBalanceText, { color: mono.textSecondary }]}>
                  Allocated: ₹{(totalAllocatedPaise / 100).toFixed(2)} / ₹{(totalPaise / 100).toFixed(2)}
                </Text>
                {remainingUnallocatedPaise === 0 ? (
                  <View style={[styles.balancedBadge, { backgroundColor: mono.success }]}>
                    <Text style={styles.balancedBadgeText}>✓ BALANCED</Text>
                  </View>
                ) : (
                  <View style={[styles.unbalancedBadge, { backgroundColor: mono.danger }]}>
                    <Text style={styles.unbalancedBadgeText}>
                      Remaining: ₹{(remainingUnallocatedPaise / 100).toFixed(2)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Confirm Tender Action Button */}
          <TouchableOpacity
            style={[styles.primaryChargeButton, { backgroundColor: mono.primaryFill, marginTop: 18 }]}
            onPress={() => handleInitiateCheckout()}
            activeOpacity={0.85}
          >
            <Text style={[styles.primaryChargeButtonText, { color: mono.primaryText }]}>
              Complete Sale • ₹{totalAmount.toFixed(2)}
            </Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* 9. Dynamic NPCI UPI QR Modal */}
      {activeUpiTender && (
        <DynamicUpiModal
          visible={upiModalVisible}
          onClose={() => setUpiModalVisible(false)}
          vpa={businessProfile.upiId || ''}
          payeeName={businessProfile.tradeName || 'Store Counter'}
          amountPaise={activeUpiTender.upiPaise}
          invoiceNumber={activeUpiTender.previewInv}
          onPaymentConfirmed={async (upiRef) => {
            setUpiModalVisible(false);
            await processCheckoutFinal({
              cashPaise: activeUpiTender.cashPaise,
              upiPaise: activeUpiTender.upiPaise,
              khataPaise: activeUpiTender.khataPaise,
              upiRef,
            });
          }}
          onMarkPending={async () => {
            setUpiModalVisible(false);
            await processCheckoutFinal({
              cashPaise: activeUpiTender.cashPaise,
              upiPaise: activeUpiTender.upiPaise,
              khataPaise: activeUpiTender.khataPaise,
              upiRef: 'PENDING',
            });
          }}
        />
      )}

      {/* 10. Printable Tax Invoice Modal with Thermal Status */}
      <Modal
        visible={receiptVisible}
        title="Tax Invoice Generated"
        onClose={() => setReceiptVisible(false)}
      >
        {receiptInvoice && (
          <View style={styles.receiptModalContainer}>
            <View style={styles.receiptHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.receiptTradeName, { color: mono.textPrimary }]}>
                  {receiptInvoice.sellerTradeName || businessProfile.tradeName || 'OptiStore Retailing'}
                </Text>
                <Text style={[styles.receiptMetaText, { color: mono.textSecondary }]}>
                  {receiptInvoice.sellerAddress || businessProfile.address || 'Counter POS Terminal'}
                </Text>
                <Text style={[styles.receiptMetaText, { color: mono.textSecondary }]}>
                  GSTIN: {receiptInvoice.sellerGstin || businessProfile.gstin || 'Unregistered'}
                </Text>
              </View>
              <View
                style={[
                  styles.printStatusPill,
                  {
                    backgroundColor: printStatus === 'PRINTED' ? mono.success + '20' : mono.warning + '20',
                    borderColor: printStatus === 'PRINTED' ? mono.success : mono.warning,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.printStatusText,
                    { color: printStatus === 'PRINTED' ? mono.success : mono.warning },
                  ]}
                >
                  {printStatus === 'PRINTED' ? 'SENT' : 'NOT PRINTED'}
                </Text>
              </View>
            </View>

            <View style={[styles.receiptDivider, { backgroundColor: mono.border }]} />

            <Text style={[styles.receiptInvNumber, { color: mono.textPrimary }]}>
              Invoice #{receiptInvoice.invoiceNumber}
            </Text>
            <Text style={[styles.receiptMetaText, { color: mono.textSecondary }]}>Date: {receiptInvoice.date}</Text>
            <Text style={[styles.receiptMetaText, { color: mono.textSecondary }]}>Customer: {receiptInvoice.customerName}</Text>
            <Text style={[styles.receiptMetaText, { color: mono.textSecondary }]}>Payment: {receiptInvoice.paymentMethod}</Text>

            <View style={[styles.receiptDivider, { backgroundColor: mono.border }]} />

            {receiptInvoice.items.map((i) => (
              <View key={i.productId} style={styles.receiptItemRow}>
                <Text style={[styles.receiptItemTitle, { color: mono.textPrimary }]}>
                  {i.name} x{i.quantity}
                </Text>
                <Text style={[styles.receiptItemTotal, { color: mono.textPrimary }]}>
                  ₹{i.total.toFixed(2)}
                </Text>
              </View>
            ))}

            <View style={[styles.receiptDivider, { backgroundColor: mono.border }]} />

            <View style={styles.receiptSummaryLine}>
              <Text style={{ color: mono.textSecondary }}>
                {receiptInvoice.discount > 0 ? `Taxable (after ₹${receiptInvoice.discount.toFixed(2)} discount):` : 'Taxable Amount:'}
              </Text>
              <Text style={{ color: mono.textPrimary }}>
                ₹{(receiptInvoice.subtotal - receiptInvoice.discount).toFixed(2)}
              </Text>
            </View>
            <View style={styles.receiptSummaryLine}>
              <Text style={{ color: mono.textSecondary }}>GST Total:</Text>
              <Text style={{ color: mono.textPrimary }}>₹{receiptInvoice.tax.toFixed(2)}</Text>
            </View>
            <View style={styles.receiptSummaryLine}>
              <Text style={[styles.receiptTotalLabel, { color: mono.textPrimary }]}>Net Payable:</Text>
              <Text style={[styles.receiptTotalVal, { color: mono.textPrimary }]}>
                ₹{receiptInvoice.totalAmount.toFixed(2)}
              </Text>
            </View>

            {/* Print & Share Actions */}
            <View style={styles.receiptActionsRow}>
              <TouchableOpacity
                style={[styles.ghostActionButton, { borderColor: mono.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}
                onPress={handlePrintReceipt}
              >
                <IconifyIcon name="lucide:printer" size={15} color={mono.textPrimary} />
                <Text style={[styles.ghostActionText, { color: mono.textPrimary }]}>Send to Printer App</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.solidActionButton, { backgroundColor: mono.primaryFill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}
                onPress={handleShareReceipt}
              >
                <IconifyIcon name="lucide:share-2" size={15} color={mono.primaryText} />
                <Text style={[styles.solidActionText, { color: mono.primaryText }]}>Share Receipt</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 6,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13.5,
    fontWeight: '500',
  },
  searchClearBtn: {
    padding: 6,
    marginRight: 4,
  },
  cameraTriggerBtn: {
    width: 32,
    height: 32,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelSegmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  channelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  channelBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scrollBody: {
    padding: 14,
    paddingBottom: 100,
    gap: 14,
  },
  searchMatchesCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  searchItemImgBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  searchItemImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  searchItemName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  searchItemMeta: {
    fontSize: 11.5,
    marginTop: 2,
  },
  searchItemPrice: {
    fontSize: 14,
    fontWeight: '800',
    marginRight: 8,
  },
  addBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  addBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  cardContainer: {
    padding: 14,
    borderRadius: 12,
  },
  sectionHeading: {
    ...eyebrow,
    marginBottom: 10,
  },
  customerSegmentWrapper: {
    flexDirection: 'row',
    gap: 8,
  },
  customerSegmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerSegmentText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  customerInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 10,
  },
  customerActiveName: {
    fontSize: 13,
    fontWeight: '800',
  },
  customerActiveSub: {
    fontSize: 11,
    marginTop: 1,
  },
  customerDebtBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  debtBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  debtBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  customerClearIconBtn: {
    padding: 4,
  },
  fastMovingHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  fastMovingSubText: {
    fontSize: 11,
    fontWeight: '600',
  },
  fastMovingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  fastMovingCard: {
    width: '48.2%',
    padding: 10,
    borderRadius: 10,
    justifyContent: 'space-between',
    minHeight: 106,
  },
  fastMovingTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fastMovingImgBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fastMovingImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  fastMovingItemName: {
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 16,
    flex: 1,
  },
  fastMovingSku: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 3,
  },
  fastMovingBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 8,
  },
  fastMovingPrice: {
    fontSize: 14,
    fontWeight: '900',
  },
  lowStockBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  amberDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  lowStockText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  cartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  clearCartText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  cartThumbWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginRight: 10,
  },
  cartThumbImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cartRowBody: {
    flex: 1,
    gap: 8,
  },
  cartRowLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cartRowInfo: {
    flex: 1,
    paddingRight: 6,
  },
  cartRowName: {
    fontSize: 13,
    fontWeight: '700',
  },
  cartRowUnitPrice: {
    fontSize: 11,
    marginTop: 2,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepperSquareBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: {
    fontSize: 18,
    fontWeight: '800',
  },
  stepperQtyText: {
    fontSize: 16,
    fontWeight: '800',
    minWidth: 32,
    textAlign: 'center',
  },
  cartRowLineTotal: {
    fontSize: 13.5,
    fontWeight: '900',
    minWidth: 60,
    textAlign: 'right',
  },
  trashBtn: {
    padding: 6,
    marginLeft: 6,
  },
  discountBarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 6,
  },
  discountLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  discountInputBox: {
    width: 80,
    height: 32,
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 8,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  footerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
  },
  footerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  footerTaxText: {
    fontSize: 11,
    fontWeight: '600',
  },
  footerDividerText: {
    fontSize: 11,
  },
  footerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerTotalsLeft: {
    justifyContent: 'center',
  },
  footerTotalQty: {
    fontSize: 11,
    fontWeight: '600',
  },
  footerTotalAmount: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  primaryChargeButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryChargeButtonText: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  modalBody: {
    paddingVertical: 4,
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 10,
  },
  modalSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
  },
  customerModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  custModalName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  custModalPhone: {
    fontSize: 11.5,
    marginTop: 2,
  },
  cameraModalContainer: {
    flex: 1,
  },
  cameraHeader: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cameraTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  cameraCloseBtn: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerTargetBox: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  targetCorner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#FFFFFF',
  },
  targetTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  targetTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  targetBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  targetBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  scannerInstructionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  tenderTotalAmountDisplay: {
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 14,
  },
  tenderModesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tenderChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tenderChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  splitTenderBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  splitTenderHeading: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 8,
  },
  splitInputColumns: {
    flexDirection: 'row',
    gap: 8,
  },
  splitBalanceIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  splitBalanceText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  balancedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  balancedBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '900',
  },
  unbalancedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  unbalancedBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '900',
  },
  receiptModalContainer: {
    paddingVertical: 4,
  },
  receiptHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  receiptTradeName: {
    fontSize: 16,
    fontWeight: '900',
  },
  receiptMetaText: {
    fontSize: 11.5,
    marginTop: 2,
  },
  printStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  printStatusText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  receiptDivider: {
    height: 1,
    marginVertical: 10,
  },
  receiptInvNumber: {
    fontSize: 14,
    fontWeight: '800',
  },
  receiptItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  receiptItemTitle: {
    fontSize: 13,
  },
  receiptItemTotal: {
    fontSize: 13,
    fontWeight: '700',
  },
  receiptSummaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 3,
  },
  receiptTotalLabel: {
    fontSize: 15,
    fontWeight: '900',
  },
  receiptTotalVal: {
    fontSize: 16,
    fontWeight: '900',
  },
  receiptActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  ghostActionButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  solidActionButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solidActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
