import { useState, useCallback, useEffect } from 'react';
import { type CashShiftRow, getDatabase } from '../../../lib/db';
import { type LoadState, startLoad } from '../../../components/ui/LoadArea';

interface CashMovement {
  id: string;
  type: 'in' | 'out';
  amountPaise: number;
  category: string;
  notes: string;
  timestamp: number;
}

/** The open drawer, its cash sales and every movement since it was opened */
export function useCashShift() {
  const [activeShift, setActiveShift] = useState<CashShiftRow | null>(null);
  const [load, setLoad] = useState<LoadState>('loading');
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [cashSalesPaise, setCashSalesPaise] = useState(0);

  // Load active shift & movements from SQLite
  const loadActiveShift = useCallback(async () => {
    setLoad(startLoad);
    try {
      const db = await getDatabase();
      const shift = await db.getFirstAsync<CashShiftRow>(
        "SELECT * FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1",
      );

      if (!shift) {
        setActiveShift(null);
        setMovements([]);
        setCashSalesPaise(0);
        setLoad('ready');
        return;
      }

      setActiveShift(shift);

      // 1. Fetch cash sales made during this shift
      const salesRow = await db.getFirstAsync<{ total_cash_sales: number }>(
        `SELECT COALESCE(SUM(cash_paid), 0) AS total_cash_sales 
         FROM transactions 
         WHERE transaction_type IN ('SALE', 'RETURN') AND status IN ('COMPLETED', 'Paid', 'PENDING_UPI')
           AND is_deleted = 0 AND created_at >= ?`,
        [shift.opened_at],
      );
      const salesTotal = salesRow?.total_cash_sales || 0;
      setCashSalesPaise(salesTotal);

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

      const mapped: CashMovement[] = ledgerRows.map((r) => ({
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

      setMovements(mapped);
      setLoad('ready');
    } catch (err) {
      console.error('[CashRegister] Failed to load shift:', err);
      setLoad('failed');
    }
  }, []);

  useEffect(() => {
    loadActiveShift();
  }, [loadActiveShift]);

  // Calculations
  const openingPaise = activeShift?.opening_float || 0;
  const totalInPaise = movements.filter((m) => m.type === 'in').reduce((sum, m) => sum + m.amountPaise, 0);
  const totalOutPaise = movements.filter((m) => m.type === 'out').reduce((sum, m) => sum + m.amountPaise, 0);
  const expectedCashPaise = openingPaise + cashSalesPaise + totalInPaise - totalOutPaise;

  return {
    loadActiveShift,
    expectedCashPaise,
    activeShift,
    openingPaise,
    cashSalesPaise,
    totalInPaise,
    totalOutPaise,
    movements,
    load,
  };
}

export type CashShift = ReturnType<typeof useCashShift>;
