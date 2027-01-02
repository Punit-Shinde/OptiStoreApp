import { useEffect } from 'react';
import { type Invoice, useAppStore } from '../../../lib/store';
import { customAlert as Alert } from '../../../lib/customAlert';
import { isTaxInvoice } from '../../../lib/taxEngine';
import { Share } from 'react-native';
import { generateReceiptText, executePrintOrSpool } from '../../../lib/printerEngine';
import { sendInvoiceWhatsApp } from '../../../lib/messaging';
import type { InvoicesScreenProps } from '../types';
import { typed, useFields } from '../../../stores/useFields';
import { useMutation } from '../../../stores/useMutation';

/** Opening, sharing, printing, returning and settling a bill */
export function useBillActions({ openBillId, onBillOpened }: Pick<InvoicesScreenProps, 'openBillId' | 'onBillOpened'>) {
  const {
    invoices,
    updateInvoiceStatus,
    payBillInCash,
    cancelBill,
    refreshAfterSave,
    businessProfile,
    businessConfig,
    printerConfig,
  } = useAppStore(
    'invoices',
    'updateInvoiceStatus',
    'payBillInCash',
    'cancelBill',
    'refreshAfterSave',
    'businessProfile',
    'businessConfig',
    'printerConfig',
  );

  const [
    { selectedInvoice, isReceiptModalOpen, returningBill },
    { selectedInvoice: setSelectedInvoice, isReceiptModalOpen: setIsReceiptModalOpen, returningBill: setReturningBill },
  ] = useFields(() => ({
    selectedInvoice: typed<Invoice | null>(null),
    isReceiptModalOpen: false,
    returningBill: typed<Invoice | null>(null),
  }));

  useEffect(() => {
    if (!openBillId) return;
    const bill = invoices.find((inv) => inv.id === openBillId);
    if (bill) {
      setSelectedInvoice(bill);
      setIsReceiptModalOpen(true);
    }
    onBillOpened?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each request to open a bill
  }, [openBillId]);

  // Handle Mark As Paid
  const handleMarkAsPaid = async (inv: Invoice) => {
    try {
      await updateInvoiceStatus(inv.id, 'Paid');
      await refreshAfterSave([inv.id]);
      if (selectedInvoice && selectedInvoice.id === inv.id) {
        setSelectedInvoice({ ...selectedInvoice, status: 'Paid' });
      }
      Alert.alert('Payment Saved', `Bill #${inv.invoiceNumber} is marked as paid.`);
    } catch (err: any) {
      console.error('[InvoicesScreen] Mark paid error:', err);
      Alert.alert('Not Saved', err?.message || 'Could not update this bill. Please try again.');
    }
  };

  const { busy, submit } = useMutation();
  const closeBill = () => {
    setIsReceiptModalOpen(false);
    setSelectedInvoice(null);
  };

  const handlePaidInCash = (inv: Invoice) =>
    Alert.alert('Paid in Cash?', 'Use this when the UPI money did not come and the customer gave you cash instead.', [
      { text: 'Go Back', style: 'cancel' },
      {
        text: 'Yes, Got Cash',
        onPress: () =>
          submit(
            async () => {
              const { paidPaise } = await payBillInCash(inv.id);
              closeBill();
              Alert.alert(
                'Payment Saved',
                `₹${(paidPaise / 100).toFixed(2)} in cash is saved on bill #${inv.invoiceNumber}.`,
              );
            },
            (err) => Alert.alert('Not Saved', err?.message || 'Could not update this bill. Please try again.'),
          ),
      },
    ]);

  const handleCancelBill = (inv: Invoice) =>
    Alert.alert(
      'Cancel This Bill?',
      `${
        businessConfig.deductRawMaterialsOnSale
          ? 'Check that no UPI money came. Food made to order and its ingredients do not go back in stock.'
          : 'Check that no UPI money came. The items go back in stock.'
      } This cannot be undone.`,
      [
        { text: 'Keep Bill', style: 'cancel' },
        {
          text: 'Cancel Bill',
          style: 'destructive',
          onPress: () =>
            submit(
              async () => {
                const { cashBackPaise } = await cancelBill(inv.id);
                closeBill();
                Alert.alert(
                  'Bill Cancelled',
                  cashBackPaise > 0
                    ? `Give ₹${(cashBackPaise / 100).toFixed(2)} in cash back to the customer.`
                    : `Bill #${inv.invoiceNumber} stays in the list as cancelled.`,
                );
              },
              (err) => Alert.alert('Bill Not Cancelled', err?.message || 'Please try again.'),
            ),
        },
      ],
    );

  const selectedIsTaxInvoice = !!selectedInvoice && isTaxInvoice(selectedInvoice, businessProfile);

  // Handle Share Plain Text Receipt
  const handleShareText = async (inv: Invoice) => {
    try {
      const itemsText = inv.items
        .map((item) => `${item.name} x${item.quantity}: ₹${(item.price * item.quantity).toFixed(2)}`)
        .join('\n');

      const message =
        `${isTaxInvoice(inv, businessProfile) ? 'TAX INVOICE' : 'BILL'}: #${inv.invoiceNumber}\n` +
        `Date: ${inv.date}\n` +
        `Customer: ${inv.customerName || 'Walk-in'}\n` +
        `------------------------\n` +
        `${itemsText}\n` +
        `------------------------\n` +
        `Subtotal: ₹${inv.subtotal.toFixed(2)}\n` +
        (inv.discount > 0 ? `Discount: -₹${inv.discount.toFixed(2)}\n` : '') +
        (isTaxInvoice(inv, businessProfile) ? `GST: ₹${inv.tax.toFixed(2)}\n` : '') +
        `TOTAL: ₹${inv.totalAmount.toFixed(2)} (${inv.paymentMethod})\n` +
        (inv.refundedAmount ? `Refunded: ₹${inv.refundedAmount.toFixed(2)}\n` : '') +
        `Status: ${inv.status.toUpperCase()}\n\n` +
        `${inv.sellerTradeName || businessProfile.tradeName || 'OptiStore'}`;

      await Share.share({
        message,
        title: `Bill #${inv.invoiceNumber}`,
      });
    } catch (err: any) {
      console.error('[InvoicesScreen] Share text failed:', err);
    }
  };

  // Handle Dynamic Thermal Print Dispatch
  const handlePrint = async (inv: Invoice) => {
    const text = generateReceiptText(inv, businessProfile, printerConfig);
    await executePrintOrSpool(text, printerConfig);
  };

  // Handle WhatsApp Receipt
  const handleWhatsApp = async (inv: Invoice) => {
    if (!inv.customerPhone) {
      Alert.alert('No Phone Number', 'This bill has no customer phone number. Open the bill and tap Share Bill.');
      return;
    }

    await sendInvoiceWhatsApp({
      customerName: inv.customerName || 'Customer',
      phone: inv.customerPhone,
      invoiceNumber: inv.invoiceNumber,
      date: inv.date,
      totalAmount: inv.totalAmount,
      tradeName: businessProfile.tradeName || 'OptiStore Counter',
      paymentMethod: inv.paymentMethod,
      items: inv.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        price: i.price,
      })),
      upiId: businessProfile.upiId,
      isTaxInvoice: isTaxInvoice(inv, businessProfile),
    });
  };

  return {
    handleWhatsApp,
    handlePrint,
    setSelectedInvoice,
    setIsReceiptModalOpen,
    isReceiptModalOpen,
    selectedInvoice,
    selectedIsTaxInvoice,
    handleShareText,
    setReturningBill,
    handleMarkAsPaid,
    handlePaidInCash,
    handleCancelBill,
    busy,
    returningBill,
  };
}

export type BillActions = ReturnType<typeof useBillActions>;
