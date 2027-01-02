import { parseAmount } from '../../../lib/utils';
import { customAlert as Alert } from '../../../lib/customAlert';
import { getDatabase, generateUUID } from '../../../lib/db';
import { purgeOrphanMediaFiles } from '../../../lib/mediaEngine';
import { executeSafeCloudBackup } from '../../../lib/backupEngine';
import { type DenominationState, initialDenominations } from '../shared';
import type { CashShift } from './useCashShift';
import { typed, useFields } from '../../../stores/useFields';

/** Counting the notes and closing the drawer */
export function useCashCount(cashShift: CashShift) {
  const { expectedCashPaise, activeShift, loadActiveShift } = cashShift;

  const [
    { reconcileModalVisible, denomCounts },
    { reconcileModalVisible: setReconcileModalVisible, denomCounts: setDenomCounts },
  ] = useFields(() => ({
    reconcileModalVisible: false,
    denomCounts: typed<DenominationState>(initialDenominations),
  }));

  // Live Denomination Auto-Summing & Variance Calculation
  const count500 = parseInt(denomCounts[500], 10) || 0;
  const count200 = parseInt(denomCounts[200], 10) || 0;
  const count100 = parseInt(denomCounts[100], 10) || 0;
  const count50 = parseInt(denomCounts[50], 10) || 0;
  const count20 = parseInt(denomCounts[20], 10) || 0;
  const count10 = parseInt(denomCounts[10], 10) || 0;
  const coinsRupees = parseAmount(denomCounts.coins);

  const totalCountedRupees =
    count500 * 500 + count200 * 200 + count100 * 100 + count50 * 50 + count20 * 20 + count10 * 10 + coinsRupees;

  const totalCountedPaise = Math.round(totalCountedRupees * 100);
  const liveVariancePaise = totalCountedPaise - expectedCashPaise;

  // Reconcile & Close Shift
  const handleReconcileShift = async () => {
    if (!activeShift) return;

    if (totalCountedRupees <= 0 && expectedCashPaise > 0) {
      Alert.alert('No Cash Counted', 'You counted ₹0. Close the drawer with no cash in it?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Close',
          style: 'destructive',
          onPress: () => finalizeReconcile(totalCountedPaise, liveVariancePaise),
        },
      ]);
      return;
    }

    await finalizeReconcile(totalCountedPaise, liveVariancePaise);
  };

  const finalizeReconcile = async (actualPaise: number, variancePaise: number) => {
    if (!activeShift) return;
    try {
      const db = await getDatabase();
      const now = Date.now();

      await db.withTransactionAsync(async () => {
        // 1. Post Variance to ledger_entries if non-zero
        if (variancePaise < 0) {
          // Shortage: Record operational expense
          const shortageId = generateUUID();
          await db.runAsync(
            `INSERT INTO ledger_entries (
              id, contact_id, transaction_id, account_category, entry_type, 
              amount, notes, is_deleted, created_at
            ) VALUES (?, null, null, 'EXPENSE', 'DEBIT', ?, 'Cash Drawer Shortage Variance (Shift Audit)', 0, ?)`,
            [shortageId, Math.abs(variancePaise), now],
          );
        } else if (variancePaise > 0) {
          // Surplus: Record drawer cash surplus
          const surplusId = generateUUID();
          await db.runAsync(
            `INSERT INTO ledger_entries (
              id, contact_id, transaction_id, account_category, entry_type, 
              amount, notes, is_deleted, created_at
            ) VALUES (?, null, null, 'CASH_FLOAT', 'CREDIT', ?, 'Cash Drawer Surplus Variance (Shift Audit)', 0, ?)`,
            [surplusId, variancePaise, now],
          );
        }

        // 2. Close Shift in cash_shifts
        await db.runAsync(
          `UPDATE cash_shifts 
           SET closed_at = ?, actual_cash = ?, variance = ?, expected_cash = ?, status = 'RECONCILED' 
           WHERE id = ?`,
          [now, actualPaise, variancePaise, expectedCashPaise, activeShift.id],
        );
      });

      // 3. Clean up unreferenced media files from disk upon shift reconciliation
      await purgeOrphanMediaFiles(db);

      setReconcileModalVisible(false);
      setDenomCounts(initialDenominations);
      await loadActiveShift();

      const diffRupees = variancePaise / 100;
      const actualRupees = actualPaise / 100;
      const reconciliationMsg =
        diffRupees === 0
          ? `The cash matches: ₹${actualRupees.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
          : `Counted: ₹${actualRupees.toFixed(2)} | Should be: ₹${(expectedCashPaise / 100).toFixed(2)} | Difference: ${
              diffRupees > 0 ? '+' : ''
            }₹${diffRupees.toFixed(2)} (${diffRupees < 0 ? 'less cash, saved as an expense' : 'extra cash, saved in your records'})`;

      Alert.alert('Cash Drawer Closed', `${reconciliationMsg}\n\nBack up to Google Drive now?`, [
        { text: 'Skip', style: 'cancel' },
        {
          text: 'Back Up',
          onPress: async () => {
            try {
              await executeSafeCloudBackup(db);
              Alert.alert('Backup Done', 'Your data is saved to Google Drive.');
            } catch (backupErr: any) {
              Alert.alert('Backup Not Done', backupErr?.message || 'Could not back up to Google Drive.');
            }
          },
        },
      ]);
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not close the cash drawer.');
    }
  };

  return {
    reconcileModalVisible,
    setReconcileModalVisible,
    totalCountedRupees,
    liveVariancePaise,
    totalCountedPaise,
    setDenomCounts,
    denomCounts,
    coinsRupees,
    handleReconcileShift,
  };
}

export type CashCount = ReturnType<typeof useCashCount>;
