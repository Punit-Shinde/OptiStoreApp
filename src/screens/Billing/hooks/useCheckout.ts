import { useRef } from 'react';
import { DEFAULT_BILL_PREFIX } from '../../../lib/billNumber';
import { clearBillDraft } from '../../../lib/billDraft';
import { resolveAtomicBOM } from '../../../lib/bomEngine';
import { getIndianFinancialYear, executeBulletproofCheckout } from '../../../lib/checkoutEngine';
import { getCustomerDuePaise, getOpenShiftId } from '../../../lib/counterData';
import { customAlert as Alert } from '../../../lib/customAlert';
import { getDatabase } from '../../../lib/db';
import { type InvoiceItem, type Invoice, useAppStore } from '../../../lib/store';
import { localDateString, parseAmount } from '../../../lib/utils';
import { type TenderMode } from '../types';
import type { Bill } from './useBill';
import type { Receipt } from './useReceipt';
import { typed, useFields } from '../../../stores/useFields';

/** Taking payment in cash, UPI, udhar or a split, and saving the bill */
export function useCheckout(bill: Bill, receipt: Receipt) {
  const { t, businessConfig, featureFlags, setActiveTab, products, businessProfile, refreshAfterSave } = useAppStore(
    't',
    'businessConfig',
    'featureFlags',
    'setActiveTab',
    'products',
    'businessProfile',
    'refreshAfterSave',
  );
  const {
    totalPaise,
    cart,
    selectedCustomer,
    buyerStateCode,
    isInterState,
    discountPaise,
    numericDiscount,
    channel,
    taxSplit,
    checkoutItems,
    subtotal,
    setCart,
    setSelectedCustomer,
    setDiscountAmount,
  } = bill;
  const { setReceiptInvoice, setPrintStatus, setReceiptVisible } = receipt;

  const [
    { tenderSheetVisible, tenderMode, cashSplit, upiSplit, khataSplit, upiModalVisible, activeUpiTender },
    {
      tenderSheetVisible: setTenderSheetVisible,
      tenderMode: setTenderMode,
      cashSplit: setCashSplit,
      upiSplit: setUpiSplit,
      khataSplit: setKhataSplit,
      upiModalVisible: setUpiModalVisible,
      activeUpiTender: setActiveUpiTender,
    },
  ] = useFields(() => ({
    // Split-Tender Payment Sheet State
    tenderSheetVisible: false,
    tenderMode: typed<TenderMode>('CASH'),
    cashSplit: '',
    upiSplit: '',
    khataSplit: '',
    // Dynamic UPI Modal State
    upiModalVisible: false,
    activeUpiTender: typed<{
      cashPaise: number;
      upiPaise: number;
      khataPaise: number;
      previewInv: string;
    } | null>(null),
  }));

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
    cashPaise = Math.round(parseAmount(cashSplit) * 100);
    upiPaise = Math.round(parseAmount(upiSplit) * 100);
    khataPaise = Math.round(parseAmount(khataSplit) * 100);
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
      Alert.alert('Choose a Customer', 'Wholesale bills need a customer.');
      return;
    }
    setTenderSheetVisible(true);
  };

  const handleInitiateCheckout = async (limitAccepted = false) => {
    if (tenderMode === 'KHATA' && (!selectedCustomer || selectedCustomer.id === 'cust-walkin')) {
      Alert.alert('Choose a Customer', 'Udhar needs a customer from your Khata.');
      return;
    }

    if (tenderMode === 'SPLIT') {
      if (Math.min(cashPaise, upiPaise, khataPaise) < 0) {
        Alert.alert('Wrong Amount', 'Cash, UPI and Khata amounts cannot be less than zero.');
        return;
      }
      if (remainingUnallocatedPaise !== 0) {
        Alert.alert(
          'Amount Does Not Match',
          `The parts must add up to ₹${(totalPaise / 100).toFixed(2)}. Left: ₹${(
            remainingUnallocatedPaise / 100
          ).toFixed(2)}.`,
        );
        return;
      }
      if (khataPaise > 0 && (!selectedCustomer || selectedCustomer.id === 'cust-walkin')) {
        Alert.alert('Choose a Customer', 'Udhar needs a customer from your Khata.');
        return;
      }
    }

    if (khataPaise > 0 && selectedCustomer && !limitAccepted) {
      const owedPaise = await getCustomerDuePaise(selectedCustomer.id);
      const limitPaise = Math.round((selectedCustomer.creditLimit ?? 20000) * 100);
      if (owedPaise + khataPaise > limitPaise) {
        Alert.alert(
          'Over Udhar Limit',
          `${selectedCustomer.name} will owe ₹${((owedPaise + khataPaise) / 100).toFixed(2)}. The limit is ₹${(limitPaise / 100).toFixed(2)}.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Give Udhar Anyway', onPress: () => handleInitiateCheckout(true) },
          ],
        );
        return;
      }
    }

    // POS Cash Guard: Verify that a cash register shift is open before taking cash
    if (cashPaise > 0 && featureFlags.enableCashRegister) {
      const activeShift = await getOpenShiftId();
      if (!activeShift) {
        Alert.alert(t.alerts.shiftRequiredTitle, t.alerts.shiftRequiredMsg, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open Cash Drawer',
            onPress: () => {
              setTenderSheetVisible(false);
              setActiveTab('Register');
            },
          },
        ]);
        return;
      }
    }

    setTenderSheetVisible(false);

    // If UPI tender is active, open Dynamic UPI QR Modal
    if (upiPaise > 0) {
      const { fyShort } = getIndianFinancialYear();
      const previewInv = `${businessProfile.invoicePrefix || DEFAULT_BILL_PREFIX}/${fyShort}/...`;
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
        const activeShift = await getOpenShiftId();
        if (!activeShift) {
          Alert.alert(t.alerts.shiftRequiredTitle, t.alerts.shiftRequiredMsg, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open Cash Drawer',
              onPress: () => setActiveTab('Register'),
            },
          ]);
          return;
        }
      }

      const customerId = selectedCustomer ? selectedCustomer.id : 'cust-walkin';
      const customerName = selectedCustomer ? selectedCustomer.name : 'Walk-in Customer';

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
            })),
          )
        : [];

      const checkoutResult = await executeBulletproofCheckout(
        db,
        {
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
        },
        featureFlags,
      );
      billed = true;
      // Leaving the counter now must not bring this bill back to be charged again
      clearBillDraft();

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
                ? 'Khata'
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

      await refreshAfterSave([checkoutResult.transactionId]);

      setReceiptInvoice(createdInvoice);
      setPrintStatus('PENDING_PRINT');
      setReceiptVisible(true);
      Alert.alert(
        'Done',
        t.alerts.saleSuccessToast(createdInvoice.invoiceNumber, `₹${createdInvoice.totalAmount.toFixed(2)}`),
      );
      setCart([]);
      setSelectedCustomer(null);
      setDiscountAmount('0');
      setCashSplit('');
      setUpiSplit('');
      setKhataSplit('');
    } catch (err: any) {
      console.error('[BillingScreen] Checkout error:', err);
      Alert.alert('Bill Not Saved', err?.message || 'The bill could not be saved. Please try again.');
    } finally {
      if (!billed) billedCart.current = null;
    }
  };

  return {
    tenderSheetVisible,
    setTenderSheetVisible,
    tenderMode,
    setTenderMode,
    cashSplit,
    setCashSplit,
    upiSplit,
    setUpiSplit,
    khataSplit,
    setKhataSplit,
    upiModalVisible,
    setUpiModalVisible,
    activeUpiTender,
    totalAllocatedPaise,
    remainingUnallocatedPaise,
    handleOpenTenderSheet,
    handleInitiateCheckout,
    processCheckoutFinal,
  };
}

export type Checkout = ReturnType<typeof useCheckout>;
