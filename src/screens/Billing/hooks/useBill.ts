import { useEffect, useRef } from 'react';
import { Vibration } from 'react-native';
import { getBillDraft, saveBillDraft } from '../../../lib/billDraft';
import { calculateCartTotals } from '../../../lib/cartTotals';
import { type CheckoutLineItem } from '../../../lib/checkoutEngine';
import { customAlert as Alert } from '../../../lib/customAlert';
import { resolveItemPrice } from '../../../lib/pricingEngine';
import { chargesGst, cleanStateCode, getBillRates } from '../../../lib/taxEngine';
import { parseAmount } from '../../../lib/utils';
import { type InvoiceItem, type Customer, type SalesChannel, type Product, useAppStore } from '../../../lib/store';
import { typed, useFields } from '../../../stores/useFields';

/** Items being billed, the customer, and the totals with GST */
export function useBill() {
  const { products, customers, businessProfile, businessConfig } = useAppStore(
    'products',
    'customers',
    'businessProfile',
    'businessConfig',
  );

  const [
    { cart, customerId, pickedChannel, discountAmount, showDiscount },
    {
      cart: setCart,
      customerId: setCustomerId,
      pickedChannel: setChannel,
      discountAmount: setDiscountAmount,
      showDiscount: setShowDiscount,
    },
  ] = useFields(() => {
    // Carry on with the bill that was open before another tab was shown
    const draft = getBillDraft();
    return {
      cart: typed<InvoiceItem[]>(draft.cart.filter((item) => products.some((p) => p.id === item.productId))),
      customerId: draft.customerId,
      pickedChannel: typed<SalesChannel>(draft.channel ?? businessConfig.defaultChannel),
      discountAmount: draft.discountAmount,
      showDiscount: draft.showDiscount,
    };
  });

  // Read from the store each time, so the due shown is always the latest
  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;
  const setSelectedCustomer = (customer: Customer | null) => setCustomerId(customer?.id ?? null);
  // Without the Retail / Wholesale switch, the business type decides
  const channel = businessConfig.showPOSChannelToggle ? pickedChannel : businessConfig.defaultChannel;

  useEffect(() => {
    saveBillDraft({ cart, customerId, channel: pickedChannel, discountAmount, showDiscount });
  }, [cart, customerId, pickedChannel, discountAmount, showDiscount]);

  const [{ clearedCart }, { clearedCart: setClearedCart }] = useFields(() => ({
    /** The cart as it was before Clear All, until something else is added */
    clearedCart: typed<InvoiceItem[] | null>(null),
  }));
  const clearCart = () => {
    setClearedCart(cart);
    setCart([]);
  };
  const undoClear = () => {
    if (!clearedCart) return;
    setCart(clearedCart);
    setClearedCart(null);
  };

  // Cart operations
  const addToCart = (product: Product) => {
    if (product.stockQuantity <= 0) {
      Alert.alert('Out of Stock', `${product.name} is out of stock.`);
      return;
    }

    try {
      Vibration.vibrate(40);
    } catch {}

    setClearedCart(null);
    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.productId === product.id);
      const currentQty = existing ? existing.quantity + 1 : 1;

      if (currentQty > product.stockQuantity) {
        Alert.alert('Not Enough Stock', `You have only ${product.stockQuantity} in stock.`);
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
            : item,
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
  const pricedFor = useRef(`${channel}|${selectedCustomer?.tier}`);
  useEffect(() => {
    const key = `${channel}|${selectedCustomer?.tier}`;
    if (pricedFor.current === key) return;
    pricedFor.current = key;
    const priceAgain = (items: InvoiceItem[]) =>
      items.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return item;
        const price = resolveItemPrice({
          product,
          quantity: item.quantity,
          channel,
          customerTier: selectedCustomer?.tier,
        });
        return {
          ...item,
          price: price.unitPrice,
          total: price.lineTotal,
          isWholesaleApplied: price.isWholesaleApplied,
        };
      });
    setCart(priceAgain);
    setClearedCart((prev) => prev && priceAgain(prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a price edited in Stock must not change a bill in progress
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
              Alert.alert('Not Enough Stock', `You have only ${product.stockQuantity} in stock.`);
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

  // Tax & Financial Calculations
  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  const totalItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const numericDiscount = Math.min(subtotal, Math.max(0, parseAmount(discountAmount)));

  const buyerStateCode = cleanStateCode(selectedCustomer?.stateCode || businessProfile.stateCode || '27');
  const isInterState = Boolean(
    businessProfile.stateCode && cleanStateCode(businessProfile.stateCode) !== buyerStateCode,
  );

  const checkoutItems: CheckoutLineItem[] = cart.map((c) => {
    const prod = products.find((p) => p.id === c.productId);
    return {
      itemId: c.productId,
      name: c.name,
      hsn: prod?.hsnCode || '0000',
      costPrice: Math.round((prod?.costPrice || c.price || 0) * 100),
      sellingPrice: Math.round((c.price || 0) * 100),
      ...getBillRates(prod, businessProfile),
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

  return {
    cart,
    setCart,
    clearCart,
    clearedCart,
    undoClear,
    selectedCustomer,
    setSelectedCustomer,
    channel,
    setChannel,
    discountAmount,
    setDiscountAmount,
    showDiscount,
    setShowDiscount,
    addToCart,
    updateQuantity,
    removeFromCart,
    subtotal,
    totalItemsCount,
    numericDiscount,
    buyerStateCode,
    isInterState,
    checkoutItems,
    discountPaise,
    taxableAmount,
    taxSplit,
    hasGst: chargesGst(businessProfile),
    totalAmount,
    totalPaise,
  };
}

export type Bill = ReturnType<typeof useBill>;
