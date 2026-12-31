import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Vibration,
  Platform,
  Image,
  Modal as RNModal,
} from 'react-native';
import { Text, TextInput } from '../components/ui/Text';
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
import { FIXED, HIT_SLOP } from '../styles/global';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { IconifyIcon, type IconifyName } from '../components/ui/IconifyIcon';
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
import { useStyles } from '../styles/useStyles';
import { billingStyles as styles } from '../styles/screens';

export type TenderMode = 'CASH' | 'UPI' | 'KHATA' | 'SPLIT';

export const BillingScreen: React.FC<{ onFooterHeight: (height: number) => void }> = ({ onFooterHeight }) => {
  useEffect(() => () => onFooterHeight(0), []);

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
  const { s } = useStyles();

  const [cart, setCart] = useState<InvoiceItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [channel, setChannel] = useState<SalesChannel>('retail');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [showDiscount, setShowDiscount] = useState(false);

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

  // The cart being billed, or last billed. A second tap must not make another bill from it.
  const billedCart = useRef<InvoiceItem[] | null>(null);

  const processCheckoutFinal = async (params: {
    cashPaise: number;
    upiPaise: number;
    khataPaise: number;
    upiRef?: string;
  }) => {
    if (cart.length === 0 || billedCart.current === cart) return;
    billedCart.current = cart;
    let billed = false;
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
      billed = true;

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
    } finally {
      if (!billed) billedCart.current = null;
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
    <View style={[styles.container, s.fillCanvas]}>
      {/* 1. Header Search Bar with Embedded Camera Barcode Trigger */}
      <View style={[styles.headerContainer, s.fillSurface, s.lineBottom]}>
        <View style={[styles.searchBarWrapper, s.fillRaised, s.line]}>
          <IconifyIcon name="lucide:search" size={17} color={colors.textSecondary} />
          <TextInput
            placeholder={t.pos.searchPlaceholder}
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, s.text]}
            autoCapitalize="none"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.searchClearBtn}>
              <IconifyIcon name="lucide:x" size={15} color={colors.textSecondary} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={[styles.cameraTriggerBtn, s.line]}
            hitSlop={HIT_SLOP}
            onPress={handleOpenBarcodeScanner}
            activeOpacity={0.7}
            accessibilityLabel="Scan product barcode"
          >
            <IconifyIcon name="lucide:scan-barcode" size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Optional Retail / Wholesale POS Channel Toggle */}
        {businessConfig.showPOSChannelToggle && (
          <View style={styles.channelSegmentRow}>
            <TouchableOpacity
              style={[
                styles.channelBtn,
                channel === 'retail'
                  ? s.fillSelected
                  : [s.fillNone, s.line, s.border1],
              ]}
              onPress={() => setChannel('retail')}
            >
              <Text
                style={[
                  styles.channelBtnText,
                  channel === 'retail' ? s.textSelected : s.text,
                ]}
              >
                Retail
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.channelBtn,
                channel === 'wholesale'
                  ? s.fillSelected
                  : [s.fillNone, s.line, s.border1],
              ]}
              onPress={() => setChannel('wholesale')}
            >
              <Text
                style={[
                  styles.channelBtnText,
                  channel === 'wholesale' ? s.textSelected : s.text,
                ]}
              >
                Wholesale
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <ScrollView style={s.fill} contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Instant Search Matches Overlay Card */}
        {filteredProducts.length > 0 && (
          <View style={[styles.searchMatchesCard, s.fillSurface, s.line]}>
            <View style={[s.row, s.mb8]}>
              <Text style={[styles.sectionHeading, s.textMuted, s.mb0, s.fill]}>
                Search Results ({filteredProducts.length})
              </Text>
              {filteredProducts.length > 6 && (
                <Text style={[s.size12, s.textMuted]}>Showing top 6</Text>
              )}
            </View>
            {filteredProducts.slice(0, 6).map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.searchResultRow, s.lineBottom]}
                onPress={() => {
                  addToCart(item);
                  setSearchQuery('');
                }}
              >
                <View style={[styles.searchItemImgBox, s.fillRaisedStrong, s.line]}>
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={styles.searchItemImg} />
                  ) : (
                    <IconifyIcon name="lucide:package" size={16} color={colors.textSecondary} />
                  )}
                </View>
                <View style={s.fill}>
                  <Text style={[styles.searchItemName, s.text]}>{item.name}</Text>
                  <Text style={[styles.searchItemMeta, s.textMuted]}>
                    Stock: {item.stockQuantity} {item.unit || 'pcs'}
                  </Text>
                </View>
                <Text style={[styles.searchItemPrice, s.text]}>
                  ₹{item.sellingPrice.toFixed(2)}
                </Text>
                <View style={[styles.addBadge, s.fillPrimary]}>
                  <Text style={[styles.addBadgeText, s.textOnPrimary]}>+ Add</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* 2. Customer Selector (Compact Walk-in vs Khata Account) */}
        <View style={[styles.cardContainer, s.fillSurface]}>
          <View style={[s.row, s.gap8]}>
            <View style={s.iconCircleSm}>
              <IconifyIcon name="lucide:user" size={16} color={selectedCustomer ? colors.primary : colors.textSecondary} />
            </View>
            <View style={s.fill}>
              <Text style={[styles.customerActiveName, s.text]} numberOfLines={1}>
                {selectedCustomer ? selectedCustomer.name : 'Walk-in Customer'}
              </Text>
              {selectedCustomer ? (
                <Text style={[styles.customerActiveSub, s.textMuted]} numberOfLines={1}>
                  {selectedCustomer.phone || 'No phone'} • Due: ₹{(selectedCustomer.currentBalance || 0).toFixed(2)}
                </Text>
              ) : (
                <Text style={[styles.customerActiveSub, s.textMuted]}>Tap Change for Khata or GST bill</Text>
              )}
            </View>
            <TouchableOpacity
              style={[s.pill, s.fillElevated]}
              onPress={() => setCustomerModalVisible(true)}
              accessibilityRole="button"
            >
              <Text style={[s.pillText, s.textPrimary]}>{selectedCustomer ? 'Change' : 'Select Khata'}</Text>
            </TouchableOpacity>
            {selectedCustomer && (
              <TouchableOpacity
                onPress={() => setSelectedCustomer(null)}
                hitSlop={HIT_SLOP}
                style={styles.customerClearIconBtn}
                accessibilityLabel="Clear customer"
              >
                <IconifyIcon name="lucide:x" size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* 3. Fast-Moving Items Grid (When Cart is Empty) */}
        {cart.length === 0 ? (
          <View style={[styles.cardContainer, s.fillSurface]}>
            <View style={styles.fastMovingHeaderRow}>
              <Text style={[styles.sectionHeading, s.textMuted, s.mb0]}>{t.pos.quickAdd}</Text>
              <Text style={[styles.fastMovingSubText, s.textMuted]}>{t.pos.quickAddHint}</Text>
            </View>

            <View style={styles.fastMovingGrid}>
              {fastMovingItems.map((item) => {
                const isLowStock = item.stockQuantity <= item.reorderLevel;

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.fastMovingCard,
                      s.fillRaised,
                    ]}
                    onPress={() => addToCart(item)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.fastMovingTopRow}>
                      <View style={[styles.fastMovingImgBox, s.fillRaisedStrong]}>
                        {item.imageUrl ? (
                          <Image source={{ uri: item.imageUrl }} style={styles.fastMovingImg} />
                        ) : (
                          <IconifyIcon name="lucide:package" size={18} color={colors.textSecondary} />
                        )}
                      </View>
                      <View style={[s.fill, s.ml8]}>
                        <Text style={[styles.fastMovingItemName, s.text]} numberOfLines={2}>
                          {item.name}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.fastMovingBottomRow}>
                      <Text style={[styles.fastMovingPrice, s.text]}>
                        ₹{item.sellingPrice.toFixed(2)}
                      </Text>

                      {isLowStock && (
                        <View style={styles.lowStockBadgeRow}>
                          <View style={[styles.amberDot, s.fillWarning]} />
                          <Text style={[styles.lowStockText, s.textWarning]}>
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
          <View style={[styles.cardContainer, s.fillSurface]}>
            <View style={styles.cartHeaderRow}>
              <Text style={[styles.sectionHeading, s.textMuted]}>
                Cart ({totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'})
              </Text>
              <TouchableOpacity hitSlop={HIT_SLOP} onPress={() => setCart([])}>
                <Text style={[styles.clearCartText, s.textDanger]}>Clear All</Text>
              </TouchableOpacity>
            </View>

            {cart.map((item) => {
              const productObj = products.find((p) => p.id === item.productId);
              return (
                <View key={item.productId} style={[styles.cartRow, s.lineBottom]}>
                  <View style={[styles.cartThumbWrap, s.fillRaisedStrong, s.line]}>
                    {productObj?.imageUrl ? (
                      <Image source={{ uri: productObj.imageUrl }} style={styles.cartThumbImg} />
                    ) : (
                      <IconifyIcon name="lucide:package" size={16} color={colors.textSecondary} />
                    )}
                  </View>

                  <View style={styles.cartRowBody}>
                    <View style={styles.cartRowLine}>
                      <View style={styles.cartRowInfo}>
                        <Text style={[styles.cartRowName, s.text]}>
                          {item.name}
                        </Text>
                        <Text style={[styles.cartRowUnitPrice, s.textMuted]}>
                          ₹{item.price.toFixed(2)} / {item.unit || 'pcs'}
                          {item.isWholesaleApplied ? ' (Wholesale)' : ''}
                        </Text>
                      </View>

                      {/* Trash Delete Trigger */}
                      <TouchableOpacity
                        style={styles.trashBtn}
                        hitSlop={HIT_SLOP}
                        onPress={() => removeFromCart(item.productId)}
                        activeOpacity={0.6}
                        accessibilityLabel={`Remove ${item.name}`}
                      >
                        <IconifyIcon name="lucide:trash-2" size={16} color={colors.textSecondary} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.cartRowLine}>
                      {/* Monochromatic Squared Numeric Stepper */}
                      <View style={styles.stepperContainer}>
                        <TouchableOpacity
                          style={[styles.stepperSquareBtn, s.fillControl, s.line]}
                          onPress={() => updateQuantity(item.productId, -1)}
                          accessibilityLabel={`Decrease ${item.name}`}
                        >
                          <Text style={[styles.stepperBtnText, s.text]}>-</Text>
                        </TouchableOpacity>

                        <Text style={[styles.stepperQtyText, s.text]}>{item.quantity}</Text>

                        <TouchableOpacity
                          style={[styles.stepperSquareBtn, s.fillControl, s.line]}
                          onPress={() => updateQuantity(item.productId, 1)}
                          accessibilityLabel={`Increase ${item.name}`}
                        >
                          <Text style={[styles.stepperBtnText, s.text]}>+</Text>
                        </TouchableOpacity>
                      </View>

                      {/* Total Line Price */}
                      <Text style={[styles.cartRowLineTotal, s.text]}>
                        ₹{item.total.toFixed(2)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}

            {/* Collapsible Discount Row */}
            {showDiscount || numericDiscount > 0 ? (
              <View style={[styles.discountBarRow, s.lineTop]}>
                <Text style={[styles.discountLabel, s.textMuted]}>Bill Discount (₹):</Text>
                <TextInput
                  value={discountAmount}
                  onChangeText={setDiscountAmount}
                  keyboardType="numeric"
                  style={[
                    styles.discountInputBox,
                    s.fillRaisedStrong, s.line, s.text,
                  ]}
                  placeholder="0.00"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
            ) : (
              <TouchableOpacity
                style={s.detailsToggle}
                onPress={() => setShowDiscount(true)}
                accessibilityRole="button"
              >
                <IconifyIcon name="lucide:percent" size={14} color={colors.primary} />
                <Text style={s.detailsToggleText}>Add bill discount</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>

      {/* 5. Checkout Action Footer (always visible) */}
      <View onLayout={(e) => onFooterHeight(e.nativeEvent.layout.height)} style={[styles.footerContainer, s.fillSurface, s.lineTop]}>
        {/* Top Row: Taxable & GST Split */}
        <View style={styles.footerTopRow}>
          <Text style={[styles.footerTaxText, s.textMuted]}>
            Taxable: ₹{taxableAmount.toFixed(2)}
          </Text>
          <Text style={[styles.footerDividerText, s.textFaint]}>|</Text>
          <Text style={[styles.footerTaxText, s.textMuted]}>
            GST ({businessProfile.defaultGstRate || 18}%): ₹{taxSplit.totalTax.toFixed(2)}
          </Text>
        </View>

        {/* Bottom Row: Net Payable & Primary Charge CTA */}
        <View style={styles.footerBottomRow}>
          <View style={styles.footerTotalsLeft}>
            <Text style={[styles.footerTotalQty, s.textMuted]}>
              {totalItemsCount} {totalItemsCount === 1 ? 'unit' : 'units'}
            </Text>
            <Text style={[styles.footerTotalAmount, s.text]}>
              ₹{totalAmount.toFixed(2)}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.primaryChargeButton,
              cart.length === 0 ? s.fillBorder : s.fillPrimary,
            ]}
            disabled={cart.length === 0}
            onPress={handleOpenTenderSheet}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.primaryChargeButtonText,
                cart.length === 0 ? s.textMuted : s.textOnPrimary,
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
          <View style={[styles.modalSearchBox, s.fillSurface, s.line]}>
            <IconifyIcon name="lucide:search" size={16} color={colors.textSecondary} />
            <TextInput
              placeholder="Search by customer name or phone..."
              placeholderTextColor={colors.textSecondary}
              value={customerSearchQuery}
              onChangeText={setCustomerSearchQuery}
              style={[styles.modalSearchInput, s.text]}
            />
          </View>

          <View>
            {filteredCustomers.map((cust) => {
              const hasDebt = (cust.currentBalance || 0) > 0;

              return (
                <TouchableOpacity
                  key={cust.id}
                  style={[styles.customerModalRow, s.lineBottom]}
                  onPress={() => {
                    setSelectedCustomer(cust);
                    setCustomerModalVisible(false);
                  }}
                >
                  <View style={s.fill}>
                    <Text style={[styles.custModalName, s.text]}>{cust.name}</Text>
                    <Text style={[styles.custModalPhone, s.textMuted]}>
                      {cust.phone || 'No phone'} • {cust.tier || 'Standard'}
                    </Text>
                  </View>

                  {hasDebt ? (
                    <View style={[styles.debtBadge, s.softWarning, s.lineWarning]}>
                      <Text style={[styles.debtBadgeText, s.textWarning]}>
                        Due: ₹{(cust.currentBalance || 0).toFixed(2)}
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.debtBadgeText, s.textMuted]}>Due: ₹0.00</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* 7. Camera Barcode Scanner Modal */}
      <RNModal
        visible={cameraVisible}
        animationType="slide"
        onRequestClose={() => setCameraVisible(false)}
      >
        <View style={[styles.cameraModalContainer, s.fillCamera]}>
          <View style={styles.cameraHeader}>
            <Text style={styles.cameraTitle}>Scan Product Barcode</Text>
            <TouchableOpacity
              style={styles.cameraCloseBtn}
              onPress={() => setCameraVisible(false)}
            >
              <IconifyIcon name="lucide:x" size={22} color={FIXED.white} />
            </TouchableOpacity>
          </View>

          <CameraView
            style={StyleSheet.absoluteFill}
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
          <Text style={[styles.tenderTotalAmountDisplay, s.text]}>
            Total: ₹{totalAmount.toFixed(2)}
          </Text>

          {/* Segmented Tender Mode Cards (2x2 with icons) */}
          <View style={styles.tenderModesRow}>
            {(
              [
                { id: 'CASH' as const, label: t.pos.cashTendered, icon: 'lucide:banknote' as IconifyName },
                { id: 'UPI' as const, label: t.pos.upiTendered, icon: 'lucide:qr-code' as IconifyName },
                ...(featureFlags.enableKhataCRM ? [{ id: 'KHATA' as const, label: t.pos.khataCredit, icon: 'lucide:users' as IconifyName }] : []),
                { id: 'SPLIT' as const, label: 'Custom Split', icon: 'lucide:layers' as IconifyName },
              ]
            ).map((m) => {
              const isSelected = tenderMode === m.id;

              return (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.tenderChip,
                    isSelected
                      ? s.fillSelected
                      : [s.fillSurface, s.line],
                  ]}
                  onPress={() => setTenderMode(m.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <IconifyIcon name={m.icon} size={18} color={isSelected ? colors.primary : colors.textSecondary} />
                  <Text
                    style={[
                      styles.tenderChipText,
                      isSelected ? s.textSelected : s.text,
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
            <View style={[styles.splitTenderBox, s.fillSurface, s.line]}>
              <Text style={[styles.splitTenderHeading, s.text]}>
                Custom Split Allocation
              </Text>

              <View style={styles.splitInputColumns}>
                <View>
                  <Input
                    label={`${t.pos.cashTendered} (₹)`}
                    value={cashSplit}
                    onChangeText={setCashSplit}
                    keyboardType="numeric"
                    placeholder="0.00"
                  />
                </View>
                <View>
                  <Input
                    label={`${t.pos.upiTendered} (₹)`}
                    value={upiSplit}
                    onChangeText={setUpiSplit}
                    keyboardType="numeric"
                    placeholder="0.00"
                  />
                </View>
                {featureFlags.enableKhataCRM && (
                  <View>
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
              <View style={[styles.splitBalanceIndicator, s.lineTop]}>
                <Text style={[styles.splitBalanceText, s.textMuted]}>
                  Allocated: ₹{(totalAllocatedPaise / 100).toFixed(2)} / ₹{(totalPaise / 100).toFixed(2)}
                </Text>
                {remainingUnallocatedPaise === 0 ? (
                  <View style={[styles.balancedBadge, s.fillSuccess]}>
                    <Text style={[styles.balancedBadgeText, s.textOnStatus]}>✓ BALANCED</Text>
                  </View>
                ) : (
                  <View style={[styles.unbalancedBadge, s.fillDanger]}>
                    <Text style={[styles.unbalancedBadgeText, s.textOnStatus]}>
                      Remaining: ₹{(remainingUnallocatedPaise / 100).toFixed(2)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Confirm Tender Action Button */}
          <Button
            title={`Complete Sale • ₹${totalAmount.toFixed(2)}`}
            size="lg"
            onPress={() => handleInitiateCheckout()}
          />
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
              <View style={s.fill}>
                <Text style={[styles.receiptTradeName, s.text]}>
                  {receiptInvoice.sellerTradeName || businessProfile.tradeName || 'OptiStore Retailing'}
                </Text>
                <Text style={[styles.receiptMetaText, s.textMuted]}>
                  {receiptInvoice.sellerAddress || businessProfile.address || 'Counter POS Terminal'}
                </Text>
                <Text style={[styles.receiptMetaText, s.textMuted]}>
                  GSTIN: {receiptInvoice.sellerGstin || businessProfile.gstin || 'Unregistered'}
                </Text>
              </View>
              <View
                style={[
                  styles.printStatusPill,
                  printStatus === 'PRINTED' ? [s.softSuccess, s.lineSuccess] : [s.softWarning, s.lineWarning],
                ]}
              >
                <Text
                  style={[
                    styles.printStatusText,
                    printStatus === 'PRINTED' ? s.textSuccess : s.textWarning,
                  ]}
                >
                  {printStatus === 'PRINTED' ? 'SENT' : 'NOT PRINTED'}
                </Text>
              </View>
            </View>

            <View style={[styles.receiptDivider, s.fillBorder]} />

            <Text style={[styles.receiptInvNumber, s.text]}>
              Invoice #{receiptInvoice.invoiceNumber}
            </Text>
            <Text style={[styles.receiptMetaText, s.textMuted]}>Date: {receiptInvoice.date}</Text>
            <Text style={[styles.receiptMetaText, s.textMuted]}>Customer: {receiptInvoice.customerName}</Text>
            <Text style={[styles.receiptMetaText, s.textMuted]}>Payment: {receiptInvoice.paymentMethod}</Text>

            <View style={[styles.receiptDivider, s.fillBorder]} />

            {receiptInvoice.items.map((i) => (
              <View key={i.productId} style={styles.receiptItemRow}>
                <Text style={[styles.receiptItemTitle, s.text]}>
                  {i.name} x{i.quantity}
                </Text>
                <Text style={[styles.receiptItemTotal, s.text]}>
                  ₹{i.total.toFixed(2)}
                </Text>
              </View>
            ))}

            <View style={[styles.receiptDivider, s.fillBorder]} />

            <View style={styles.receiptSummaryLine}>
              <Text style={s.textMuted}>
                {receiptInvoice.discount > 0 ? `Taxable (after ₹${receiptInvoice.discount.toFixed(2)} discount):` : 'Taxable Amount:'}
              </Text>
              <Text style={s.text}>
                ₹{(receiptInvoice.subtotal - receiptInvoice.discount).toFixed(2)}
              </Text>
            </View>
            <View style={styles.receiptSummaryLine}>
              <Text style={s.textMuted}>GST Total:</Text>
              <Text style={s.text}>₹{receiptInvoice.tax.toFixed(2)}</Text>
            </View>
            <View style={styles.receiptSummaryLine}>
              <Text style={[styles.receiptTotalLabel, s.text]}>Net Payable:</Text>
              <Text style={[styles.receiptTotalVal, s.text]}>
                ₹{receiptInvoice.totalAmount.toFixed(2)}
              </Text>
            </View>

            {/* Print & Share Actions */}
            <View style={styles.receiptActionsRow}>
              <TouchableOpacity
                style={[styles.ghostActionButton, s.row, s.line, s.justifyCenter, s.gap6]}
                onPress={handlePrintReceipt}
              >
                <IconifyIcon name="lucide:printer" size={15} color={colors.text} />
                <Text style={[styles.ghostActionText, s.text]}>Send to Printer App</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.solidActionButton, s.row, s.fillPrimary, s.justifyCenter, s.gap6]}
                onPress={handleShareReceipt}
              >
                <IconifyIcon name="lucide:share-2" size={15} color={colors.onPrimary} />
                <Text style={[styles.solidActionText, s.textOnPrimary]}>Share Receipt</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
};
