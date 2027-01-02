import type { SQLiteDatabase } from 'expo-sqlite';
import { EXPENSES_PAGE, type ExpenseRow, loadExpenses } from '../../lib/expenses';
import { NO_COST_SALES } from '../../lib/missingCost';
import { loadMonthlyAccounts, type MonthlyAccounts } from '../../lib/salesSeries';

export type PeriodOption = 'today' | 'mtd' | 'ytd' | 'all';

export interface HsnGstSummary {
  hsn_code: string;
  taxable_amount: number;
  cgst_total: number;
  sgst_total: number;
  igst_total: number;
  tax_total: number;
}

// Period Start Timestamp Calculation
export const getPeriodStartTimestamp = (period: PeriodOption): number => {
  const now = new Date();
  if (period === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }
  if (period === 'mtd') {
    return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  }
  if (period === 'ytd') {
    // Indian Financial Year begins April 1
    const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return new Date(fyStartYear, 3, 1).getTime();
  }
  return 0; // 'all'
};

/** Amounts are in paise */
export interface AccountsData {
  grossRevenuePaise: number;
  cogsPaise: number;
  /** Sales of items with no cost price */
  noCostPaise: number;
  generalExpensesPaise: number;
  salaryExpensesPaise: number;
  itcPaise: number;
  gstSummary: HsnGstSummary[];
  expenseList: ExpenseRow[];
  expenseCount: number;
  monthly: MonthlyAccounts | null;
}

export const NO_ACCOUNTS: AccountsData = {
  grossRevenuePaise: 0,
  cogsPaise: 0,
  noCostPaise: 0,
  generalExpensesPaise: 0,
  salaryExpensesPaise: 0,
  itcPaise: 0,
  gstSummary: [],
  expenseList: [],
  expenseCount: 0,
  monthly: null,
};

/** Sales, costs, GST and the newest expenses since the period began */
export async function readAccounts(db: SQLiteDatabase, period: PeriodOption): Promise<AccountsData> {
  const startTimestamp = getPeriodStartTimestamp(period);

  // 1. Gross Revenue (Taxable amount of completed sales)
  const revRow = await db.getFirstAsync<{ rev: number }>(
    `SELECT COALESCE(SUM(total_amount), 0) AS rev 
       FROM transactions 
       WHERE transaction_type IN ('SALE', 'RETURN') 
         AND status IN ('COMPLETED', 'Paid') 
         AND is_deleted = 0 
         AND created_at >= ?`,
    [startTimestamp],
  );

  // 2. Cost of Goods Sold (COGS)
  const cogsRow = await db.getFirstAsync<{ cogs: number; no_cost: number }>(
    `SELECT COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS cogs, ${NO_COST_SALES} AS no_cost
       FROM transaction_items ti 
       JOIN transactions t ON ti.transaction_id = t.id 
       WHERE t.transaction_type IN ('SALE', 'RETURN') 
         AND t.status IN ('COMPLETED', 'Paid') 
         AND t.is_deleted = 0 
         AND t.created_at >= ?`,
    [startTimestamp],
  );

  // 3. Operating Expenses (General Overhead + Staff Wages/Advances)
  const expRow = await db.getFirstAsync<{ general_exp: number; salary_exp: number }>(
    `SELECT 
         COALESCE(SUM(CASE WHEN account_category = 'EXPENSE' THEN amount ELSE 0 END), 0) AS general_exp,
         COALESCE(SUM(CASE WHEN account_category = 'SALARY' THEN amount ELSE 0 END), 0) AS salary_exp
       FROM ledger_entries 
       WHERE account_category IN ('EXPENSE', 'SALARY') 
         AND is_deleted = 0 
         AND created_at >= ?`,
    [startTimestamp],
  );

  // 4. Input Tax Credit (ITC) from settled purchases
  const itcRow = await db.getFirstAsync<{ itc: number }>(
    `SELECT COALESCE(SUM(tax_amount), 0) AS itc 
       FROM transactions 
       WHERE transaction_type = 'PURCHASE' 
         AND status = 'COMPLETED' 
         AND is_deleted = 0 
         AND created_at >= ?`,
    [startTimestamp],
  );

  // 5. GST Summary grouped by HSN code (Outward Sales)
  const hsnRows = await db.getAllAsync<{
    hsn_code: string;
    taxable_amount: number;
    cgst_total: number;
    sgst_total: number;
    igst_total: number;
    tax_total: number;
  }>(
    `SELECT 
         COALESCE(ti.hsn_code_snapshot, '0000') AS hsn_code,
         COALESCE(SUM(ti.taxable_amount), 0) AS taxable_amount,
         COALESCE(SUM(ROUND((ti.taxable_amount * ti.cgst_rate_snapshot) / 10000)), 0) AS cgst_total,
         COALESCE(SUM(ROUND((ti.taxable_amount * ti.sgst_rate_snapshot) / 10000)), 0) AS sgst_total,
         COALESCE(SUM(ROUND((ti.taxable_amount * ti.igst_rate_snapshot) / 10000)), 0) AS igst_total,
         COALESCE(SUM(ti.tax_total), 0) AS tax_total
       FROM transaction_items ti
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE t.transaction_type IN ('SALE', 'RETURN')
         AND t.status IN ('COMPLETED', 'Paid') 
         AND t.is_deleted = 0
         AND t.created_at >= ?
       GROUP BY ti.hsn_code_snapshot
       ORDER BY taxable_amount DESC`,
    [startTimestamp],
  );

  const expenses = await loadExpenses(db, startTimestamp, EXPENSES_PAGE);

  return {
    grossRevenuePaise: revRow?.rev || 0,
    cogsPaise: cogsRow?.cogs || 0,
    noCostPaise: cogsRow?.no_cost || 0,
    generalExpensesPaise: expRow?.general_exp || 0,
    salaryExpensesPaise: expRow?.salary_exp || 0,
    itcPaise: itcRow?.itc || 0,
    gstSummary: hsnRows,
    expenseList: expenses.rows,
    expenseCount: expenses.total,
    monthly: await loadMonthlyAccounts(db),
  };
}
