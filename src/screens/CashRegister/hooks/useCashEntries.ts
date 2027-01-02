import { useFieldErrors } from '../../../lib/useFieldErrors';
import { parseAmount } from '../../../lib/utils';
import { getDatabase, generateUUID } from '../../../lib/db';
import { customAlert as Alert } from '../../../lib/customAlert';
import type { CashShift } from './useCashShift';
import { typed, useFields } from '../../../stores/useFields';

/** Opening the drawer, and putting cash in or taking it out */
export function useCashEntries(cashShift: CashShift) {
  const { loadActiveShift } = cashShift;

  const [
    {
      openShiftModalVisible,
      openingFloatInput,
      cashInModalVisible,
      cashInAmount,
      cashInNotes,
      cashOutModalVisible,
      cashOutAmount,
      cashOutCategory,
      cashOutNotes,
    },
    {
      openShiftModalVisible: setOpenShiftModalVisible,
      openingFloatInput: setOpeningFloatInput,
      cashInModalVisible: setCashInModalVisible,
      cashInAmount: setCashInAmount,
      cashInNotes: setCashInNotes,
      cashOutModalVisible: setCashOutModalVisible,
      cashOutAmount: setCashOutAmount,
      cashOutCategory: setCashOutCategory,
      cashOutNotes: setCashOutNotes,
    },
  ] = useFields(() => ({
    // Modals
    openShiftModalVisible: false,
    openingFloatInput: '2000',
    cashInModalVisible: false,
    cashInAmount: '',
    cashInNotes: '',
    cashOutModalVisible: false,
    cashOutAmount: '',
    cashOutCategory: typed<'EXPENSE' | 'CASH_FLOAT'>('EXPENSE'),
    cashOutNotes: '',
  }));

  const { fail, field } = useFieldErrors(openShiftModalVisible, cashInModalVisible, cashOutModalVisible);

  // Open Shift
  const handleOpenShift = async () => {
    const floatRupees = parseAmount(openingFloatInput);
    if (floatRupees < 0) {
      return fail('float', 'Enter 0 or more.');
    }
    try {
      const db = await getDatabase();
      const newShiftId = generateUUID();
      const floatPaise = Math.round(floatRupees * 100);
      const now = Date.now();

      await db.runAsync(
        `INSERT INTO cash_shifts (id, opened_at, opening_float, expected_cash, status) 
         VALUES (?, ?, ?, ?, 'OPEN')`,
        [newShiftId, now, floatPaise, floatPaise],
      );

      setOpenShiftModalVisible(false);
      await loadActiveShift();
      Alert.alert('Cash Drawer Opened', `You start with ₹${floatRupees.toFixed(2)}.`);
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not open the cash drawer.');
    }
  };

  // Cash In (Float Addition)
  const handleAddCashIn = async () => {
    const amt = parseAmount(cashInAmount);
    if (amt <= 0) {
      return fail('cashIn', 'Enter an amount above 0.');
    }
    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amt * 100);
      const now = Date.now();
      const ledgerId = generateUUID();

      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type,
          amount, notes, is_deleted, created_at, payment_mode
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'CASH')`,
        [ledgerId, null, null, 'CASH_FLOAT', 'CREDIT', amtPaise, cashInNotes || 'Petty cash float added', now],
      );

      setCashInModalVisible(false);
      setCashInAmount('');
      setCashInNotes('');
      await loadActiveShift();
      Alert.alert('Cash Added', `+₹${amt.toFixed(2)} added to the drawer.`);
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save this cash.');
    }
  };

  // Cash Out (Petty Expense or Owner Draw)
  const handleAddCashOut = async () => {
    const amt = parseAmount(cashOutAmount);
    if (amt <= 0) {
      return fail('cashOut', 'Enter an amount above 0.');
    }
    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amt * 100);
      const now = Date.now();
      const ledgerId = generateUUID();

      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type,
          amount, notes, is_deleted, created_at, payment_mode
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'CASH')`,
        [
          ledgerId,
          null,
          null,
          cashOutCategory,
          'DEBIT',
          amtPaise,
          cashOutNotes ||
            (cashOutCategory === 'EXPENSE' ? 'Store cash expense payout' : 'Owner cash withdrawal [Till Draw]'),
          now,
        ],
      );

      setCashOutModalVisible(false);
      setCashOutAmount('');
      setCashOutNotes('');
      await loadActiveShift();
      Alert.alert('Cash Taken Out', `₹${amt.toFixed(2)} taken out of the drawer.`);
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save this cash.');
    }
  };

  return {
    setCashInModalVisible,
    setCashOutModalVisible,
    openShiftModalVisible,
    setOpenShiftModalVisible,
    openingFloatInput,
    field,
    setOpeningFloatInput,
    handleOpenShift,
    cashInModalVisible,
    cashInAmount,
    setCashInAmount,
    cashInNotes,
    setCashInNotes,
    handleAddCashIn,
    cashOutModalVisible,
    cashOutAmount,
    setCashOutAmount,
    cashOutCategory,
    setCashOutCategory,
    cashOutNotes,
    setCashOutNotes,
    handleAddCashOut,
  };
}

export type CashEntries = ReturnType<typeof useCashEntries>;
