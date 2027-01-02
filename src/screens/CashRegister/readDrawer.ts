import type { SQLiteDatabase } from 'expo-sqlite';
import type { CashShiftRow } from '../../lib/db';

interface CashMovement {
  id: string;
  type: 'in' | 'out';
  amountPaise: number;
  category: string;
  notes: string;
  timestamp: number;
}

export interface Drawer {
  activeShift: CashShiftRow | null;
  /** Newest first */
  movements: CashMovement[];
  cashSalesPaise: number;
}

export const NO_DRAWER: Drawer = { activeShift: null, movements: [], cashSalesPaise: 0 };

/** The open drawer, its cash sales and every movement since it was opened */
export async function readDrawer(db: SQLiteDatabase): Promise<Drawer> {
  const shift = await db.getFirstAsync<CashShiftRow>(
    "SELECT * FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1",
  );

  if (!shift) return NO_DRAWER;

  // 1. Fetch cash sales made during this shift
  const salesRow = await db.getFirstAsync<{ total_cash_sales: number }>(
    `SELECT COALESCE(SUM(cash_paid), 0) AS total_cash_sales 
         FROM transactions 
         WHERE transaction_type IN ('SALE', 'RETURN') AND status IN ('COMPLETED', 'Paid', 'PENDING_UPI')
           AND is_deleted = 0 AND created_at >= ?`,
    [shift.opened_at],
  );

  // 2. Fetch cash entries strictly filtered for physical cash
  const ledgerRows = await db.getAllAsync<{
    id: string;
    account_category: string;
    entry_type: string;
    amount: number;
    notes: string | null;
    created_at: number;
  }>(
    `SELECT id, account_category, entry_type, amount, notes, created_at 
         FROM ledger_entries 
         WHERE created_at >= ? AND is_deleted = 0 
           AND (account_category = 'CASH_FLOAT' OR payment_mode = 'CASH')
         ORDER BY created_at DESC`,
    [shift.opened_at],
  );

  const movements: CashMovement[] = ledgerRows.map((r) => ({
    id: r.id,
    type:
      r.account_category === 'RECEIVABLE'
        ? 'in'
        : r.account_category === 'PAYABLE' || r.account_category === 'EXPENSE' || r.account_category === 'SALARY'
          ? 'out'
          : r.entry_type === 'CREDIT'
            ? 'in'
            : 'out',
    amountPaise: r.amount,
    category:
      r.account_category === 'EXPENSE'
        ? 'Store expense'
        : r.account_category === 'SALARY'
          ? 'Salary advance'
          : r.account_category === 'RECEIVABLE'
            ? 'Udhar received'
            : r.account_category === 'PAYABLE'
              ? 'Paid to supplier'
              : 'Cash added or taken by owner',
    notes: r.notes || '',
    timestamp: r.created_at,
  }));

  return { activeShift: shift, movements, cashSalesPaise: salesRow?.total_cash_sales || 0 };
}
