import type * as SQLite from 'expo-sqlite';

/**
 * Closes the open shift without counting, for when the Cash Register is turned off.
 * Keeps what the drawer should have held.
 */
export async function closeShiftUncounted(db: SQLite.SQLiteDatabase): Promise<void> {
  const drawer = await getDrawerCash(db);
  if (!drawer) return;
  await db.runAsync(
    "UPDATE cash_shifts SET status = 'CLOSED', closed_at = ?, expected_cash = ? WHERE status = 'OPEN'",
    [Date.now(), drawer.expected],
  );
}

/** Cash the open drawer should hold, in paise, by the same rules as the Register screen. Null when no shift is open. */
export async function getDrawerCash(db: SQLite.SQLiteDatabase): Promise<{ openedAt: number; expected: number } | null> {
  const shift = await db.getFirstAsync<{ opened_at: number; opening_float: number }>(
    "SELECT opened_at, opening_float FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1",
  );
  if (!shift) return null;
  const row = await db.getFirstAsync<{ sales: number; moved: number }>(
    `SELECT
       (SELECT COALESCE(SUM(cash_paid), 0) FROM transactions
        WHERE transaction_type IN ('SALE', 'RETURN') AND status IN ('COMPLETED', 'Paid', 'PENDING_UPI') AND is_deleted = 0 AND created_at >= ?) AS sales,
       (SELECT COALESCE(SUM(CASE
          WHEN account_category = 'RECEIVABLE' OR (account_category = 'CASH_FLOAT' AND entry_type = 'CREDIT') THEN amount ELSE -amount END), 0)
        FROM ledger_entries
        WHERE created_at >= ? AND is_deleted = 0 AND (account_category = 'CASH_FLOAT' OR payment_mode = 'CASH')) AS moved`,
    [shift.opened_at, shift.opened_at],
  );
  return { openedAt: shift.opened_at, expected: shift.opening_float + (row?.sales || 0) + (row?.moved || 0) };
}
