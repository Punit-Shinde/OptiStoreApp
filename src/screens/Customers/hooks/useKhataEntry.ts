import { useFieldErrors } from '../../../lib/useFieldErrors';
import { type Customer, useAppStore } from '../../../lib/store';
import { customAlert as Alert } from '../../../lib/customAlert';
import { sendKhataReminderWhatsApp } from '../../../lib/messaging';
import { parseAmount } from '../../../lib/utils';
import { getDatabase } from '../../../lib/db';
import { recordKhataCredit, recordKhataPayment } from '../../../lib/khataEngine';
import { typed, useFields } from '../../../stores/useFields';

/** Recording a payment or udhar, and WhatsApp reminders */
export function useKhataEntry() {
  const { businessProfile, reloadFromDatabase } = useAppStore('businessProfile', 'reloadFromDatabase');

  const [
    { paymentModalVisible, selectedContactForPay, khataAction, paymentAmount, paymentMode, paymentNotes },
    {
      paymentModalVisible: setPaymentModalVisible,
      selectedContactForPay: setSelectedContactForPay,
      khataAction: setKhataAction,
      paymentAmount: setPaymentAmount,
      paymentMode: setPaymentMode,
      paymentNotes: setPaymentNotes,
    },
  ] = useFields(() => ({
    paymentModalVisible: false,
    selectedContactForPay: typed<{ id: string; name: string } | null>(null),
    khataAction: typed<'PAYMENT' | 'CREDIT'>('PAYMENT'),
    paymentAmount: '',
    paymentMode: typed<'CASH' | 'UPI' | 'BANK'>('UPI'),
    paymentNotes: '',
  }));
  const { fail: failPayment, field: paymentField } = useFieldErrors(paymentModalVisible, khataAction);

  // WhatsApp Payment Reminder
  const handleSendReminder = async (cust: Customer, balanceRupees: number) => {
    if (balanceRupees <= 0) {
      Alert.alert('Nothing to Pay', 'This customer owes you nothing.');
      return;
    }
    await sendKhataReminderWhatsApp({
      customerName: cust.name,
      phone: cust.phone,
      amountRupees: balanceRupees,
      tradeName: businessProfile.tradeName || 'Store Counter',
      upiId: businessProfile.upiId,
    });
  };

  // Record Repayment
  const handleRecordPayment = async () => {
    if (!selectedContactForPay) return;
    const amtRupees = parseAmount(paymentAmount);
    if (amtRupees <= 0) {
      return failPayment('amount', 'Enter an amount above 0.');
    }

    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amtRupees * 100);

      if (khataAction === 'CREDIT') {
        await recordKhataCredit(db, {
          contactId: selectedContactForPay.id,
          amountPaise: amtPaise,
          notes: paymentNotes.trim(),
        });
      } else {
        await recordKhataPayment(db, {
          contactId: selectedContactForPay.id,
          contactType: 'CUSTOMER',
          amountPaise: amtPaise,
          paymentMode,
          notes: paymentNotes.trim() || `Udhar paid by ${paymentMode}`,
        });
      }

      setPaymentModalVisible(false);
      setPaymentAmount('');
      setPaymentNotes('');
      // The counter shows this due too
      await reloadFromDatabase();
      if (khataAction === 'CREDIT') {
        Alert.alert('Udhar Saved', `₹${amtRupees.toFixed(2)} added to what ${selectedContactForPay.name} owes you.`);
      } else {
        Alert.alert('Payment Saved', `₹${amtRupees.toFixed(2)} received from ${selectedContactForPay.name}.`);
      }
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save this entry.');
    }
  };

  return {
    setSelectedContactForPay,
    setKhataAction,
    setPaymentNotes,
    setPaymentAmount,
    setPaymentModalVisible,
    handleSendReminder,
    paymentModalVisible,
    khataAction,
    selectedContactForPay,
    paymentAmount,
    paymentField,
    paymentMode,
    setPaymentMode,
    paymentNotes,
    handleRecordPayment,
  };
}

export type KhataEntry = ReturnType<typeof useKhataEntry>;
