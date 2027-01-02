import { useState } from 'react';
import { promptProductImageOptions } from '../../../lib/imagePickerHelper';
import { useFieldErrors } from '../../../lib/useFieldErrors';
import { parseAmount } from '../../../lib/utils';
import { getDatabase, generateUUID } from '../../../lib/db';
import { customAlert as Alert } from '../../../lib/customAlert';
import { compressAndStoreMedia } from '../../../lib/mediaEngine';
import { useAppStore } from '../../../lib/store';
import type { Accounts } from './useAccounts';

/** Adding an expense. Cash needs an open drawer */
export function useExpenseForm(accounts: Accounts) {
  const { featureFlags } = useAppStore();
  const { loadFinancialData } = accounts;

  // Modals
  const [expenseModalVisible, setExpenseModalVisible] = useState(false);

  // Form State
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<
    'Rent' | 'Electricity & Water' | 'Wages' | 'Tea & Pooja' | 'Repairs' | 'Other'
  >('Electricity & Water');
  const [expPaymentMode, setExpPaymentMode] = useState<'CASH' | 'UPI' | 'BANK'>('CASH');
  const [expReceiptUri, setExpReceiptUri] = useState<string | null>(null);
  const [isSavingExpense, setIsSavingExpense] = useState(false);

  const handlePromptReceiptOptions = () => {
    promptProductImageOptions((uri) => setExpReceiptUri(uri), Boolean(expReceiptUri));
  };

  const { fail, field } = useFieldErrors(expenseModalVisible);

  const handleLogExpense = async () => {
    const amt = parseAmount(expAmount);
    if (amt <= 0) {
      return fail('amount', 'Enter an amount above 0.');
    }

    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amt * 100);
      const now = Date.now();
      let activeShiftId: string | null = null;

      // Cash Register Guard for Till Payouts
      if (expPaymentMode === 'CASH' && featureFlags.enableCashRegister) {
        const activeShift = await db.getFirstAsync<{ id: string; expected_cash: number }>(
          "SELECT id, expected_cash FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1",
        );
        if (!activeShift) {
          Alert.alert('Cash Drawer Not Open', 'Open the cash drawer before you pay in cash, or choose Bank or UPI.');
          return;
        }
        activeShiftId = activeShift.id;
      }

      setIsSavingExpense(true);

      // Compress and sandbox receipt photo if attached
      let storedReceiptPath: string | null = null;
      if (expReceiptUri) {
        storedReceiptPath = await compressAndStoreMedia(expReceiptUri, 'RECEIPT');
      }

      const ledgerId = generateUUID();
      const title = expTitle.trim() || expCategory;
      const payoutTag = expPaymentMode === 'CASH' ? '[Cash]' : `[${expPaymentMode}]`;
      const finalNotes = `${expCategory}: ${title} ${payoutTag}`;

      await db.withTransactionAsync(async () => {
        // 1. Insert into ledger_entries
        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, contact_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at, payment_mode
          ) VALUES (?, null, null, 'EXPENSE', 'DEBIT', ?, ?, ?, 0, ?, ?)`,
          [ledgerId, amtPaise, storedReceiptPath, finalNotes, now, expPaymentMode],
        );

        // 2. If paid from till cash, decrement active shift expected cash
        if (expPaymentMode === 'CASH' && activeShiftId) {
          await db.runAsync('UPDATE cash_shifts SET expected_cash = MAX(0, expected_cash - ?) WHERE id = ?', [
            amtPaise,
            activeShiftId,
          ]);
        }
      });

      setExpenseModalVisible(false);
      setExpTitle('');
      setExpAmount('');
      setExpReceiptUri(null);
      await loadFinancialData();
      Alert.alert('Expense Saved', `₹${amt.toFixed(2)} saved under ${expCategory}.`);
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save the expense.');
    } finally {
      setIsSavingExpense(false);
    }
  };

  return {
    expenseModalVisible,
    setExpenseModalVisible,
    expTitle,
    setExpTitle,
    expAmount,
    field,
    setExpAmount,
    expCategory,
    setExpCategory,
    expPaymentMode,
    setExpPaymentMode,
    handlePromptReceiptOptions,
    expReceiptUri,
    isSavingExpense,
    handleLogExpense,
  };
}

export type ExpenseForm = ReturnType<typeof useExpenseForm>;
