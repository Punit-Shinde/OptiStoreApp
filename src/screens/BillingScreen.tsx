import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Share,
} from 'react-native';
import { useAppStore, type Product, type Customer, type Invoice, type SalesChannel, type InvoiceItem } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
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

export type TenderMode = 'CASH' | 'UPI' | 'KHATA' | 'SPLIT';

export const BillingScreen: React.FC = () => {
  const {
    products,
    customers,
    businessProfile,
    businessConfig,
    colors,
    reloadFromDatabase,
  } = useAppStore();

  const [cart, setCart] = useState<InvoiceItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [channel, setChannel] = useState<SalesChannel>('retail');
  const [discountAmount, setDiscountAmount] = useState('0');

  // Split-Tender Payment State (Phase 3)
  const [tenderMode, setTenderMode] = useState<TenderMode>('UPI');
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

  // Filtered products for search
  const filteredProducts = searchQuery.trim()
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : [];

  const addToCart = (product: Product) => {
    if (product.stockQuantity <= 0) {
      Alert.alert('Out of Stock', `${product.name} is currently out of stock.`);
      return;
    }

    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.productId === product.id);
      const currentQty = existing ? existing.quantity + 1 : 1;

      if (currentQty > product.stockQuantity) {
        Alert.alert('Stock Limit', `Cannot add more. Only ${product.stockQuantity} units available.`);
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

  const updateQuantity = (productId: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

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
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  // Tax & Totals calculation
  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  const numericDiscount = parseFloat(discountAmount) || 0;
  const taxableAmount = Math.max(0, subtotal - numericDiscount);

  const buyerStateCode = selectedCustomer?.stateCode || businessProfile.stateCode || '27';
  const taxSplit = calculateGST({
    taxableAmount,
    rate: businessProfile.defaultGstRate || 18,
    sellerStateCode: businessProfile.stateCode,
    buyerStateCode,
  });

  const totalAmount = taxSplit.totalWithTax;
  const totalPaise = Math.round(totalAmount * 100);

  // Calculate Tender Distribution in integer Paise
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

  // Tender Execution Flow
  const handleInitiateCheckout = async () => {
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add products to the cart before completing sale.');
      return;
    }

    if (businessConfig.requireCustomerForCheckout && !selectedCustomer) {
      Alert.alert('Customer Required', 'Wholesale model requires selecting a customer profile.');
      return;
    }

    if (tenderMode === 'KHATA' && (!selectedCustomer || selectedCustomer.id === 'cust-walkin')) {
      Alert.alert('Customer Required for Khata', 'Please select a registered customer to extend Khata credit.');
      return;
    }

    if (tenderMode === 'SPLIT') {
      if (remainingUnallocatedPaise !== 0) {
        Alert.alert(
          'Tender Mismatch',
          `Allocated amounts must equal the total bill of ₹${(totalPaise / 100).toFixed(2)}. Remaining unallocated: ₹${(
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

    // If UPI is part of payment, open DynamicUpiModal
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

    // Direct checkout for Cash or Khata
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
      const isInter = Boolean(taxSplit.isInterState);

      const checkoutItems: CheckoutLineItem[] = cart.map((c) => {
        const prod = products.find((p) => p.id === c.productId);
        return {
          itemId: c.productId,
          name: c.name,
          hsn: c.sku || '0000',
          costPrice: Math.round(((prod?.costPrice || c.price) || 0) * 100),
          sellingPrice: Math.round(((c.price) || 0) * 100),
          cgstRate: isInter ? 0 : 900,
          sgstRate: isInter ? 0 : 900,
          igstRate: isInter ? 1800 : 0,
          qty: c.quantity,
        };
      });

      const customerId = selectedCustomer ? selectedCustomer.id : 'cust-walkin';
      const customerName = selectedCustomer ? selectedCustomer.name : 'Walk-in Cashier Sale';

      const checkoutResult = await executeBulletproofCheckout(db, {
        customerId,
        customerName,
        isInterState: isInter,
        mode: tenderMode,
        cashPaid: params.cashPaise,
        upiPaid: params.upiPaise,
        khataAdded: params.khataPaise,
        upiRef: params.upiRef,
        items: checkoutItems,
      });

      const createdInvoice: Invoice = {
        id: checkoutResult.transactionId,
        invoiceNumber: checkoutResult.invoiceNumber,
        customerId,
        customerName,
        customerPhone: selectedCustomer?.phone || '',
        customerEmail: selectedCustomer?.email || '',
        customerAddress: selectedCustomer?.address || '',
        date: new Date().toISOString().split('T')[0],
        items: cart,
        subtotal,
        discount: numericDiscount,
        tax: taxSplit.totalTax,
        totalAmount: checkoutResult.netPayable / 100,
        status: tenderMode === 'UPI' && params.upiRef === 'PENDING' ? 'Pending' : 'Paid',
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
        b2bDetails: {
          buyerGstin: selectedCustomer?.gstin || '',
          stateCode: buyerStateCode,
          companyName: selectedCustomer?.name || '',
        },
        taxSplit,
      };

      // Refresh SQLite cached state in AppProvider
      await reloadFromDatabase();

      setReceiptInvoice(createdInvoice);
      setPrintStatus('PENDING_PRINT');
      setReceiptVisible(true);
      setCart([]);
      setSelectedCustomer(null);
      setDiscountAmount('0');
      setCashSplit('');
      setUpiSplit('');
      setKhataSplit('');
    } catch (err: any) {
      console.error('[BillingScreen] Checkout failed:', err);
      Alert.alert('Checkout Failed', err?.message || 'Database error occurred during sale.');
    }
  };

  // Decoupled Thermal Print Action
  const handlePrintReceipt = async () => {
    if (!receiptInvoice) return;
    try {
      const db = await getDatabase();
      await db.runAsync(
        'UPDATE transactions SET print_status = ?, updated_at = ? WHERE id = ?',
        ['PRINTED', Date.now(), receiptInvoice.id]
      );
      setPrintStatus('PRINTED');
      Alert.alert('Print Job Sent', `Invoice #${receiptInvoice.invoiceNumber} sent to thermal counter printer.`);
    } catch (err) {
      console.error('Print status update error:', err);
      Alert.alert('Printer Error', 'Failed to communicate with printer spooler.');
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
        `Total Paid: ₹${receiptInvoice.totalAmount.toFixed(2)} (${receiptInvoice.paymentMethod})\n` +
        `Thank you for your purchase!`;

      await Share.share({ message: summaryText });
    } catch (error) {
      console.warn('Share error:', error);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Search Bar & Channel Selector */}
      <View style={[styles.topBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={[styles.searchBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
          <IconifyIcon name="bitcoin-icons:search-outline" size={18} color={colors.textTertiary} />
          <TextInput
            placeholder="Scan barcode or type SKU / name..."
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {businessConfig.showPOSChannelToggle && (
          <View style={styles.channelRow}>
            <TouchableOpacity
              style={[styles.channelChip, channel === 'retail' && { backgroundColor: colors.primary }]}
              onPress={() => setChannel('retail')}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: channel === 'retail' ? '#FFF' : colors.text }}>
                Retail
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.channelChip, channel === 'wholesale' && { backgroundColor: colors.primary }]}
              onPress={() => setChannel('wholesale')}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: channel === 'wholesale' ? '#FFF' : colors.text }}>
                Wholesale
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Instant Search Results Dropdown */}
        {filteredProducts.length > 0 && (
          <Card style={styles.searchResultsCard}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Search Matches</Text>
            {filteredProducts.slice(0, 5).map((product) => (
              <TouchableOpacity
                key={product.id}
                style={[styles.searchResultItem, { borderBottomColor: colors.divider }]}
                onPress={() => {
                  addToCart(product);
                  setSearchQuery('');
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.searchProdName, { color: colors.text }]}>{product.name}</Text>
                  <Text style={[styles.searchProdMeta, { color: colors.textSecondary }]}>
                    SKU: {product.sku} • Stock: {product.stockQuantity} {product.unit || 'pcs'}
                  </Text>
                </View>
                <Text style={[styles.searchProdPrice, { color: colors.primary }]}>₹{product.sellingPrice}</Text>
                <Badge label="+ Add" variant="primary" style={{ marginLeft: 8 }} />
              </TouchableOpacity>
            ))}
          </Card>
        )}

        {/* Customer Selector Card */}
        <Card style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Customer / Account</Text>
            {selectedCustomer && (
              <TouchableOpacity onPress={() => setSelectedCustomer(null)}>
                <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.customerPills}>
            <TouchableOpacity
              style={[
                styles.custChip,
                !selectedCustomer && { backgroundColor: colors.primary },
                { borderColor: colors.border },
              ]}
              onPress={() => setSelectedCustomer(null)}
            >
              <Text style={{ color: !selectedCustomer ? '#FFF' : colors.text, fontSize: 12, fontWeight: '700' }}>
                Walk-in Counter
              </Text>
            </TouchableOpacity>

            {customers.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.custChip,
                  selectedCustomer?.id === c.id && { backgroundColor: colors.primary },
                  { borderColor: colors.border },
                ]}
                onPress={() => setSelectedCustomer(c)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text
                    style={{
                      color: selectedCustomer?.id === c.id ? '#FFF' : colors.text,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {c.name}
                  </Text>
                  {c.tier === 'Wholesale_Distributor' && (
                    <IconifyIcon
                      name="lucide:shield"
                      size={12}
                      color={selectedCustomer?.id === c.id ? '#FFF' : colors.primary}
                    />
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {selectedCustomer && (
            <View style={styles.custDetails}>
              <Text style={[styles.custMetaText, { color: colors.textSecondary }]}>
                GSTIN: {selectedCustomer.gstin || 'Unregistered'} • State: {selectedCustomer.stateCode || '27'} • Khata Balance: ₹{(selectedCustomer.currentBalance || 0).toLocaleString('en-IN')}
              </Text>
            </View>
          )}
        </Card>

        {/* Shopping Cart List */}
        <Card style={styles.sectionCard}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Shopping Cart ({cart.length} items)</Text>

          {cart.length === 0 ? (
            <EmptyState
              title="Cart is empty"
              description="Use the search bar above to add products to this counter sale."
            />
          ) : (
            cart.map((item) => (
              <View key={item.productId} style={[styles.cartItemRow, { borderBottomColor: colors.divider }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cartItemName, { color: colors.text }]}>{item.name}</Text>
                  <Text style={[styles.cartItemPrice, { color: colors.textSecondary }]}>
                    ₹{item.price.toFixed(2)} / {item.unit || 'pcs'}
                    {item.isWholesaleApplied && ' (Wholesale Price)'}
                  </Text>
                </View>

                {/* Quantity Controls */}
                <View style={styles.qtyControls}>
                  <TouchableOpacity
                    style={[styles.qtyBtn, { backgroundColor: colors.inputBg }]}
                    onPress={() => updateQuantity(item.productId, -1)}
                  >
                    <Text style={[styles.qtyBtnText, { color: colors.text }]}>-</Text>
                  </TouchableOpacity>

                  <Text style={[styles.qtyText, { color: colors.text }]}>{item.quantity}</Text>

                  <TouchableOpacity
                    style={[styles.qtyBtn, { backgroundColor: colors.inputBg }]}
                    onPress={() => updateQuantity(item.productId, 1)}
                  >
                    <Text style={[styles.qtyBtnText, { color: colors.text }]}>+</Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.cartLineTotal, { color: colors.text }]}>₹{item.total.toFixed(2)}</Text>

                <TouchableOpacity
                  onPress={() => removeFromCart(item.productId)}
                  style={{ marginLeft: 8, padding: 4 }}
                >
                  <IconifyIcon name="lucide:trash-2" size={15} color={colors.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </Card>

        {/* Billing Breakdown & Split-Tender Sheet */}
        {cart.length > 0 && (
          <Card style={styles.sectionCard}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Bill Summary & Tax</Text>

            <View style={styles.summaryRow}>
              <Text style={{ color: colors.textSecondary }}>Subtotal:</Text>
              <Text style={{ color: colors.text, fontWeight: '600' }}>₹{subtotal.toFixed(2)}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={{ color: colors.textSecondary }}>Discount (₹):</Text>
              <Input
                value={discountAmount}
                onChangeText={setDiscountAmount}
                keyboardType="numeric"
                style={styles.discountInput}
                containerStyle={{ marginBottom: 0, width: 90 }}
              />
            </View>

            {/* GST Breakdown */}
            <View style={styles.summaryRow}>
              <Text style={{ color: colors.textSecondary }}>
                {taxSplit.isInterState ? 'IGST (18%):' : 'CGST (9%) + SGST (9%):'}
              </Text>
              <Text style={{ color: colors.text, fontWeight: '600' }}>₹{taxSplit.totalTax.toFixed(2)}</Text>
            </View>

            <View style={[styles.summaryRow, styles.totalRow, { borderTopColor: colors.divider }]}>
              <Text style={[styles.totalLabel, { color: colors.text }]}>Grand Total:</Text>
              <Text style={[styles.totalAmount, { color: colors.primary }]}>₹{totalAmount.toFixed(2)}</Text>
            </View>

            {/* Split-Tender Payment Selector (Phase 3 Requirement) */}
            <Text style={[styles.payLabel, { color: colors.textSecondary }]}>Payment Tender Mode</Text>
            <View style={styles.payMethodsRow}>
              {(
                [
                  { id: 'UPI', label: 'UPI Only' },
                  { id: 'CASH', label: 'Cash Only' },
                  { id: 'KHATA', label: 'Khata Credit' },
                  { id: 'SPLIT', label: 'Custom Split' },
                ] as const
              ).map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.payChip,
                    {
                      backgroundColor: tenderMode === m.id ? colors.primary : colors.inputBg,
                    },
                  ]}
                  onPress={() => setTenderMode(m.id)}
                >
                  <Text
                    style={{
                      color: tenderMode === m.id ? '#FFF' : colors.text,
                      fontWeight: '700',
                      fontSize: 12,
                    }}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Custom Split-Tender Inputs */}
            {tenderMode === 'SPLIT' && (
              <View style={[styles.splitBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                <Text style={[styles.splitTitle, { color: colors.text }]}>Custom Split Tender Allocation</Text>

                <View style={styles.splitInputsRow}>
                  <View style={{ flex: 1 }}>
                    <Input
                      label="Cash (₹)"
                      value={cashSplit}
                      onChangeText={setCashSplit}
                      keyboardType="numeric"
                      placeholder="0.00"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input
                      label="UPI (₹)"
                      value={upiSplit}
                      onChangeText={setUpiSplit}
                      keyboardType="numeric"
                      placeholder="0.00"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input
                      label="Khata Credit (₹)"
                      value={khataSplit}
                      onChangeText={setKhataSplit}
                      keyboardType="numeric"
                      placeholder="0.00"
                    />
                  </View>
                </View>

                {/* Live Tender Balance Indicator */}
                <View style={styles.balanceStatusRow}>
                  <Text style={[styles.balanceStatusLabel, { color: colors.textSecondary }]}>
                    Allocated: ₹{(totalAllocatedPaise / 100).toFixed(2)} / ₹{(totalPaise / 100).toFixed(2)}
                  </Text>
                  {remainingUnallocatedPaise === 0 ? (
                    <Badge label="✓ BALANCED" variant="success" />
                  ) : (
                    <Badge
                      label={`Remaining: ₹${(remainingUnallocatedPaise / 100).toFixed(2)}`}
                      variant="danger"
                    />
                  )}
                </View>
              </View>
            )}

            <Button
              title={`Complete Sale • ₹${totalAmount.toFixed(2)}`}
              onPress={handleInitiateCheckout}
              size="lg"
              style={{ marginTop: 16 }}
            />
          </Card>
        )}
      </ScrollView>

      {/* Dynamic NPCI UPI QR Modal */}
      {activeUpiTender && (
        <DynamicUpiModal
          visible={upiModalVisible}
          onClose={() => setUpiModalVisible(false)}
          vpa={businessProfile.upiId || 'store@upi'}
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

      {/* Printable Tax Invoice Modal with Decoupled Thermal Print Status */}
      <Modal
        visible={receiptVisible}
        title="Tax Invoice Generated"
        onClose={() => setReceiptVisible(false)}
      >
        {receiptInvoice && (
          <View style={styles.receiptContent}>
            <View style={styles.receiptHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.receiptStoreName, { color: colors.text }]}>{businessProfile.tradeName}</Text>
                <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>{businessProfile.address}</Text>
                <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>GSTIN: {businessProfile.gstin}</Text>
              </View>
              <Badge
                label={printStatus === 'PRINTED' ? '🖨️ PRINTED' : 'PENDING PRINT'}
                variant={printStatus === 'PRINTED' ? 'success' : 'warning'}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.divider }]} />

            <Text style={[styles.receiptInvNum, { color: colors.text }]}>Invoice #{receiptInvoice.invoiceNumber}</Text>
            <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>Date: {receiptInvoice.date}</Text>
            <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>Customer: {receiptInvoice.customerName}</Text>
            <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>Payment: {receiptInvoice.paymentMethod}</Text>

            <View style={[styles.divider, { backgroundColor: colors.divider }]} />

            {receiptInvoice.items.map((i) => (
              <View key={i.productId} style={styles.receiptItemRow}>
                <Text style={{ flex: 1, color: colors.text, fontSize: 13 }}>
                  {i.name} x{i.quantity}
                </Text>
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>
                  ₹{i.total.toFixed(2)}
                </Text>
              </View>
            ))}

            <View style={[styles.divider, { backgroundColor: colors.divider }]} />

            <View style={styles.summaryRow}>
              <Text style={{ color: colors.textSecondary }}>Taxable Amount:</Text>
              <Text style={{ color: colors.text }}>
                ₹{(receiptInvoice.subtotal - receiptInvoice.discount).toFixed(2)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={{ color: colors.textSecondary }}>GST Tax:</Text>
              <Text style={{ color: colors.text }}>₹{receiptInvoice.tax.toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>Total Net:</Text>
              <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 16 }}>
                ₹{receiptInvoice.totalAmount.toFixed(2)}
              </Text>
            </View>

            {/* Action Buttons: Decoupled Print & Share */}
            <View style={styles.receiptActionRow}>
              <Button
                title="🖨️ Print Receipt"
                variant={printStatus === 'PRINTED' ? 'outline' : 'primary'}
                onPress={handlePrintReceipt}
                style={{ flex: 1 }}
              />
              <Button
                title="Share Receipt"
                variant="secondary"
                onPress={handleShareReceipt}
                style={{ flex: 1 }}
              />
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
  topBar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
  },
  channelRow: {
    flexDirection: 'row',
    gap: 8,
  },
  channelChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  searchResultsCard: {
    padding: 12,
    borderRadius: 12,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchProdName: {
    fontSize: 14,
    fontWeight: '700',
  },
  searchProdMeta: {
    fontSize: 11.5,
    marginTop: 2,
  },
  searchProdPrice: {
    fontSize: 14,
    fontWeight: '800',
    marginRight: 6,
  },
  sectionCard: {
    padding: 14,
    borderRadius: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  customerPills: {
    gap: 8,
    paddingVertical: 4,
  },
  custChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  custDetails: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150,150,150,0.15)',
  },
  custMetaText: {
    fontSize: 11.5,
  },
  cartItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  cartItemName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  cartItemPrice: {
    fontSize: 11.5,
    marginTop: 2,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 12,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  qtyText: {
    fontSize: 13,
    fontWeight: '800',
    minWidth: 18,
    textAlign: 'center',
  },
  cartLineTotal: {
    fontSize: 14,
    fontWeight: '800',
    minWidth: 64,
    textAlign: 'right',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  discountInput: {
    height: 36,
    fontSize: 13,
    textAlign: 'right',
  },
  totalRow: {
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 8,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '800',
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: '900',
  },
  payLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 8,
  },
  payMethodsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  payChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  splitTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 8,
  },
  splitInputsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  balanceStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150,150,150,0.15)',
  },
  balanceStatusLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  receiptContent: {
    padding: 6,
  },
  receiptHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  receiptStoreName: {
    fontSize: 16,
    fontWeight: '900',
  },
  receiptSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  receiptInvNum: {
    fontSize: 14,
    fontWeight: '800',
  },
  receiptItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  divider: {
    height: 1,
    marginVertical: 10,
  },
  receiptActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
});
