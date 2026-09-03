import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
} from 'react-native';
import { useAppStore, type Product, type InvoiceItem, type Customer, type SalesChannel, type Invoice } from '../lib/store';
import { resolveItemPrice } from '../lib/pricingEngine';
import { calculateGST } from '../lib/taxEngine';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';

export const BillingScreen: React.FC = () => {
  const {
    products,
    customers,
    createInvoice,
    businessProfile,
    businessConfig,
    colors,
  } = useAppStore();

  const [channel, setChannel] = useState<SalesChannel>(businessConfig.defaultChannel || 'retail');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<InvoiceItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [discountAmount, setDiscountAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Credit Card' | 'Bank Transfer'>('UPI');
  
  // Checkout & Receipt Modal State
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);
  const [receiptVisible, setReceiptVisible] = useState(false);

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

  const handleCheckout = async () => {
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add products to the cart before completing sale.');
      return;
    }

    if (businessConfig.requireCustomerForCheckout && !selectedCustomer) {
      Alert.alert('Customer Required', 'Wholesale model requires selecting a customer profile.');
      return;
    }

    const customerName = selectedCustomer ? selectedCustomer.name : 'Walk-in Cashier Sale';
    const customerId = selectedCustomer ? selectedCustomer.id : 'cust-walkin';

    const newInv = await createInvoice({
      customerId,
      customerName,
      customerPhone: selectedCustomer?.phone || '',
      customerEmail: selectedCustomer?.email || '',
      customerAddress: selectedCustomer?.address || '',
      items: cart,
      subtotal,
      discount: numericDiscount,
      tax: taxSplit.totalTax,
      totalAmount,
      status: 'Paid',
      paymentMethod,
      channel,
      invoiceType: 'tax-invoice',
      b2bDetails: {
        buyerGstin: selectedCustomer?.gstin || '',
        stateCode: buyerStateCode,
        companyName: selectedCustomer?.name || '',
      },
      taxSplit,
    });

    setReceiptInvoice(newInv);
    setReceiptVisible(true);
    setCart([]);
    setSelectedCustomer(null);
    setDiscountAmount('0');
  };

  const handleShareReceipt = async () => {
    if (!receiptInvoice) return;
    try {
      const summaryText = `TAX INVOICE: ${receiptInvoice.invoiceNumber}\n` +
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
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Channel Switcher Header (if enabled) */}
        {businessConfig.showPOSChannelToggle && (
          <View style={[styles.channelToggle, { backgroundColor: colors.surfaceElevated }]}>
            <TouchableOpacity
              style={[
                styles.channelBtn,
                channel === 'retail' && { backgroundColor: colors.primary },
              ]}
              onPress={() => setChannel('retail')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <IconifyIcon
                  name="lucide:shopping-bag"
                  size={15}
                  color={channel === 'retail' ? '#FFF' : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.channelText,
                    { color: channel === 'retail' ? '#FFF' : colors.textSecondary },
                  ]}
                >
                  Retail Counter
                </Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.channelBtn,
                channel === 'wholesale' && { backgroundColor: colors.primary },
              ]}
              onPress={() => setChannel('wholesale')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <IconifyIcon
                  name="lucide:truck"
                  size={15}
                  color={channel === 'wholesale' ? '#FFF' : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.channelText,
                    { color: channel === 'wholesale' ? '#FFF' : colors.textSecondary },
                  ]}
                >
                  B2B Wholesale
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Product Search Bar */}
        <Input
          placeholder="Search products by name, SKU or category..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          containerStyle={{ marginBottom: 8 }}
        />

        {/* Search Results Dropdown / Picker */}
        {searchQuery.trim().length > 0 && (
          <Card style={styles.searchContainer}>
            {filteredProducts.length === 0 ? (
              <Text style={[styles.noResultText, { color: colors.textTertiary }]}>
                No products found matching "{searchQuery}"
              </Text>
            ) : (
              filteredProducts.map((prod) => (
                <TouchableOpacity
                  key={prod.id}
                  style={[styles.searchRow, { borderBottomColor: colors.divider }]}
                  onPress={() => {
                    addToCart(prod);
                    setSearchQuery('');
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.prodName, { color: colors.text }]}>{prod.name}</Text>
                    <Text style={[styles.prodMeta, { color: colors.textSecondary }]}>
                      SKU: {prod.sku} • Stock: {prod.stockQuantity} {prod.unit || 'pcs'}
                    </Text>
                  </View>
                  <Text style={[styles.prodPrice, { color: colors.primary }]}>
                    ₹{channel === 'wholesale' && prod.wholesalePrice ? prod.wholesalePrice : prod.sellingPrice}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </Card>
        )}

        {/* Customer Selector */}
        <Card style={styles.sectionCard}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Customer Profile</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.customerScroll}>
            <TouchableOpacity
              style={[
                styles.custChip,
                { backgroundColor: !selectedCustomer ? colors.primary : colors.inputBg },
              ]}
              onPress={() => setSelectedCustomer(null)}
            >
              <Text style={{ color: !selectedCustomer ? '#FFF' : colors.text, fontWeight: '600', fontSize: 13 }}>
                Walk-in Customer
              </Text>
            </TouchableOpacity>

            {customers.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.custChip,
                  { backgroundColor: selectedCustomer?.id === c.id ? colors.primary : colors.inputBg },
                ]}
                onPress={() => setSelectedCustomer(c)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text
                    style={{
                      color: selectedCustomer?.id === c.id ? '#FFF' : colors.text,
                      fontWeight: '600',
                      fontSize: 13,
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
                GSTIN: {selectedCustomer.gstin || 'Unregistered'} • State Code: {selectedCustomer.stateCode || '27'}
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
              description="Use the search bar above to add products to this sale."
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

        {/* Billing Breakdown & Payment Controls */}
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

            {/* Payment Method Selector */}
            <Text style={[styles.payLabel, { color: colors.textSecondary }]}>Payment Method</Text>
            <View style={styles.payMethodsRow}>
              {(['UPI', 'Cash', 'Credit Card', 'Bank Transfer'] as const).map((method) => (
                <TouchableOpacity
                  key={method}
                  style={[
                    styles.payChip,
                    {
                      backgroundColor: paymentMethod === method ? colors.primary : colors.inputBg,
                    },
                  ]}
                  onPress={() => setPaymentMethod(method)}
                >
                  <Text
                    style={{
                      color: paymentMethod === method ? '#FFF' : colors.text,
                      fontWeight: '600',
                      fontSize: 12,
                    }}
                  >
                    {method}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Button
              title={`Complete Sale • ₹${totalAmount.toFixed(2)}`}
              onPress={handleCheckout}
              size="lg"
              style={{ marginTop: 16 }}
            />
          </Card>
        )}
      </ScrollView>

      {/* Printable Receipt Modal */}
      <Modal
        visible={receiptVisible}
        title="Tax Invoice Generated"
        onClose={() => setReceiptVisible(false)}
      >
        {receiptInvoice && (
          <View style={styles.receiptContent}>
            <Text style={[styles.receiptStoreName, { color: colors.text }]}>{businessProfile.tradeName}</Text>
            <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>{businessProfile.address}</Text>
            <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>GSTIN: {businessProfile.gstin}</Text>
            
            <View style={[styles.divider, { backgroundColor: colors.divider }]} />
            
            <Text style={[styles.receiptInvNum, { color: colors.text }]}>Invoice #{receiptInvoice.invoiceNumber}</Text>
            <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>Date: {receiptInvoice.date}</Text>
            <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>Customer: {receiptInvoice.customerName}</Text>

            <View style={[styles.divider, { backgroundColor: colors.divider }]} />

            {receiptInvoice.items.map((i) => (
              <View key={i.productId} style={styles.receiptItemRow}>
                <Text style={{ flex: 1, color: colors.text, fontSize: 13 }}>{i.name} x{i.quantity}</Text>
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>₹{i.total.toFixed(2)}</Text>
              </View>
            ))}

            <View style={[styles.divider, { backgroundColor: colors.divider }]} />

            <View style={styles.summaryRow}>
              <Text style={{ color: colors.textSecondary }}>Taxable Amount:</Text>
              <Text style={{ color: colors.text }}>₹{(receiptInvoice.subtotal - receiptInvoice.discount).toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={{ color: colors.textSecondary }}>GST Tax:</Text>
              <Text style={{ color: colors.text }}>₹{receiptInvoice.tax.toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>Total Paid:</Text>
              <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 16 }}>₹{receiptInvoice.totalAmount.toFixed(2)}</Text>
            </View>

            <Button
              title="Share Receipt PDF / Text"
              onPress={handleShareReceipt}
              style={{ marginTop: 20 }}
            />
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
  scrollContent: {
    padding: 16,
    paddingBottom: 80,
  },
  channelToggle: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginBottom: 12,
  },
  channelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  channelText: {
    fontWeight: '700',
    fontSize: 13,
  },
  searchContainer: {
    marginBottom: 12,
    maxHeight: 220,
  },
  noResultText: {
    padding: 12,
    textAlign: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  prodName: {
    fontSize: 14,
    fontWeight: '700',
  },
  prodMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  prodPrice: {
    fontSize: 15,
    fontWeight: '800',
  },
  sectionCard: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  customerScroll: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  custChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  custDetails: {
    marginTop: 4,
  },
  custMetaText: {
    fontSize: 12,
  },
  cartItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  cartItemName: {
    fontSize: 14,
    fontWeight: '600',
  },
  cartItemPrice: {
    fontSize: 12,
    marginTop: 2,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
  },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  qtyText: {
    fontSize: 14,
    fontWeight: '700',
    marginHorizontal: 8,
  },
  cartLineTotal: {
    fontSize: 14,
    fontWeight: '800',
    width: 70,
    textAlign: 'right',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  discountInput: {
    height: 36,
    paddingVertical: 4,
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
    fontWeight: '800',
  },
  payLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
  },
  payMethodsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  payChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 6,
    marginBottom: 6,
  },
  receiptContent: {
    paddingVertical: 10,
  },
  receiptStoreName: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  receiptSub: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 2,
  },
  receiptInvNum: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  divider: {
    height: 1,
    marginVertical: 12,
  },
  receiptItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
});
