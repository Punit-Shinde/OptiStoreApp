import type * as SQLite from 'expo-sqlite';

export interface ExpenseRow {
  id: string;
  amount: number; // in paise
  notes: string | null;
  receipt_image_path: string | null;
  created_at: number;
}

/** How many expenses are shown at first, and added by Show More */
export const EXPENSES_PAGE = 15;

/** The newest expenses and staff pay since `start`, and how many there are in all */
export async function loadExpenses(
  db: SQLite.SQLiteDatabase,
  start: number,
  limit: number,
): Promise<{ rows: ExpenseRow[]; total: number }> {
  const where = "account_category IN ('EXPENSE', 'SALARY') AND is_deleted = 0 AND created_at >= ?";
  const count = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ledger_entries WHERE ${where}`, [
    start,
  ]);
  const rows = await db.getAllAsync<ExpenseRow>(
    `SELECT id, amount, notes, receipt_image_path, created_at
     FROM ledger_entries WHERE ${where} ORDER BY created_at DESC LIMIT ?`,
    [start, limit],
  );
  return { rows, total: count?.n ?? 0 };
}
