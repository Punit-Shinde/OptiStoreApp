import { useEffect, useRef } from 'react';
import { Vibration } from 'react-native';
import { getBillDraft, saveBillDraft } from '../../../lib/billDraft';
import { calculateCartTotals } from '../../../lib/cartTotals';
import { type CheckoutLineItem } from '../../../lib/checkoutEngine';
import { customAlert as Alert } from '../../../lib/customAlert';
import { resolveItemPrice } from '../../../lib/pricingEngine';
import { allowsParts, cleanQty, stockProblem } from '../../../lib/sellable';
import { unitCost } from '../../../lib/bomEngine';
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
  /** Changes how much of one item is on the bill. False, with the reason on screen, when there is not enough. */
  const changeQuantity = (product: Product, next: (now: number) => number): boolean => {
    let isDone = true;
    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.productId === product.id);
      const now = existing?.quantity ?? 0;
      const quantity = cleanQty(next(now));
      if (quantity <= 0) return prevCart.filter((item) => item !== existing);

      const price = resolveItemPrice({ product, quantity, channel, customerTier: selectedCustomer?.tier });
      const line: InvoiceItem = {
        ...(existing ?? {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          originalPrice: product.sellingPrice,
          unit: product.unit || 'pcs',
        }),
        quantity,
        price: price.unitPrice,
        total: price.lineTotal,
        isWholesaleApplied: price.isWholesaleApplied,
      };
      const nextCart = existing ? prevCart.map((item) => (item === existing ? line : item)) : [...prevCart, line];

      // Taking some off is always fine, even if the stock went down meanwhile
      const problem = quantity > now ? stockProblem(product, nextCart, products, businessConfig) : null;
      if (problem) {
        Alert.alert(problem.title, problem.message);
        isDone = false;
        return prevCart;
      }
      return nextCart;
    });
    return isDone;
  };

  const vibrate = (ms: number) => {
    try {
      Vibration.vibrate(ms);
    } catch {}
  };

  /** True when it was added */
  const addToCart = (product: Product): boolean => {
    const { stockQuantity } = product;
    // The last half kilo starts as half a kilo
    const isLastPart = allowsParts(product.unit) && stockQuantity > 0 && stockQuantity < 1;
    const isAdded = changeQuantity(product, (now) => (now === 0 && isLastPart ? stockQuantity : now + 1));
    if (isAdded) {
      vibrate(40);
      setClearedCart(null);
    }
    return isAdded;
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
    vibrate(25);
    changeQuantity(product, (now) => now + delta);
  };

  /** For a typed quantity. False when it cannot be used. */
  const setQuantity = (productId: string, quantity: number): boolean => {
    const product = products.find((p) => p.id === productId);
    if (!product || !(quantity > 0)) return false;
    if (!allowsParts(product.unit) && !Number.isInteger(quantity)) return false;
    return changeQuantity(product, () => quantity);
  };

  const removeFromCart = (productId: string) => {
    vibrate(50);
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  // Tax & Financial Calculations
  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  const totalItemsCount = cleanQty(cart.reduce((sum, item) => sum + item.quantity, 0));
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
      costPrice: Math.round(unitCost(prod, products) * 100),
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
    setQuantity,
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
