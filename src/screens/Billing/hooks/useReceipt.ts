import { Share } from 'react-native';
import { markBillPrinted } from '../../../lib/counterData';
import { customAlert as Alert } from '../../../lib/customAlert';
import { generateReceiptText, executePrintOrSpool } from '../../../lib/printerEngine';
import { type Invoice, useAppStore } from '../../../lib/store';
import { isTaxInvoice } from '../../../lib/taxEngine';
import { typed, useFields } from '../../../stores/useFields';

/** The finished bill, with print and share */
export function useReceipt() {
  const { businessProfile, printerConfig } = useAppStore('businessProfile', 'printerConfig');

  const [
    { receiptInvoice, receiptVisible, printStatus },
    { receiptInvoice: setReceiptInvoice, receiptVisible: setReceiptVisible, printStatus: setPrintStatus },
  ] = useFields(() => ({
    // Checkout & Receipt Modal State
    receiptInvoice: typed<Invoice | null>(null),
    receiptVisible: false,
    printStatus: typed<'PENDING_PRINT' | 'PRINTED'>('PENDING_PRINT'),
  }));

  const handlePrintReceipt = async () => {
    if (!receiptInvoice) return;
    try {
      const text = generateReceiptText(receiptInvoice, businessProfile, printerConfig);
      const result = await executePrintOrSpool(text, printerConfig);
      if (!result.success) return;
      await markBillPrinted(receiptInvoice.id);
      setPrintStatus('PRINTED');
    } catch (err: any) {
      Alert.alert('Not Printed', err?.message || 'Could not reach the printer app.');
    }
  };

  const handleShareReceipt = async () => {
    if (!receiptInvoice) return;
    try {
      const summaryText =
        `${isTaxInvoice(receiptInvoice, businessProfile) ? 'TAX INVOICE' : 'BILL'}: ${receiptInvoice.invoiceNumber}\n` +
        `Store: ${businessProfile.tradeName}${businessProfile.gstin ? ` (GSTIN: ${businessProfile.gstin})` : ''}\n` +
        `Customer: ${receiptInvoice.customerName}\n` +
        `Date: ${receiptInvoice.date}\n` +
        `Total: ₹${receiptInvoice.totalAmount.toFixed(2)} (${receiptInvoice.paymentMethod})\n` +
        `Thank you, please visit again.`;

      await Share.share({ message: summaryText });
    } catch (error) {
      console.warn('Share error:', error);
    }
  };

  return {
    receiptInvoice,
    setReceiptInvoice,
    receiptVisible,
    setReceiptVisible,
    printStatus,
    setPrintStatus,
    handlePrintReceipt,
    handleShareReceipt,
  };
}

export type Receipt = ReturnType<typeof useReceipt>;
