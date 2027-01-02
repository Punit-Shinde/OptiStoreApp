import { useState, useCallback, useEffect } from 'react';
import { type ExpenseRow, loadExpenses, EXPENSES_PAGE } from '../../../lib/expenses';
import { type LoadState, startLoad } from '../../../components/ui/LoadArea';
import { type MonthlyAccounts, loadMonthlyAccounts } from '../../../lib/salesSeries';
import { getDatabase } from '../../../lib/db';
import { customAlert as Alert } from '../../../lib/customAlert';

type PeriodOption = 'today' | 'mtd' | 'ytd' | 'all';

interface HsnGstSummary {
  hsn_code: string;
  taxable_amount: number;
  cgst_total: number;
  sgst_total: number;
  igst_total: number;
  tax_total: number;
}

// Period Start Timestamp Calculation
const getPeriodStartTimestamp = (period: PeriodOption): number => {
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

/** Sales, costs, GST and expenses for the chosen period, read from the phone */
export function useAccounts() {
  // Period Horizon & Sub-View State
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodOption>('mtd');

  // Financial Metrics State (In Paise)
  const [grossRevenuePaise, setGrossRevenuePaise] = useState(0);
  const [cogsPaise, setCogsPaise] = useState(0);
  const [generalExpensesPaise, setGeneralExpensesPaise] = useState(0);
  const [salaryExpensesPaise, setSalaryExpensesPaise] = useState(0);
  const [itcPaise, setItcPaise] = useState(0);
  const [gstSummary, setGstSummary] = useState<HsnGstSummary[]>([]);
  const [expenseList, setExpenseList] = useState<ExpenseRow[]>([]);
  const [expenseCount, setExpenseCount] = useState(0);
  const [load, setLoad] = useState<LoadState>('loading');

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;
  const fyLabel = `FY ${String(fyStartYear).slice(-2)}-${String(fyStartYear + 1).slice(-2)}`;

  const [monthly, setMonthly] = useState<MonthlyAccounts | null>(null);

  const loadFinancialData = useCallback(async () => {
    setLoad(startLoad);
    try {
      const db = await getDatabase();
      const startTimestamp = getPeriodStartTimestamp(selectedPeriod);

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
      setGrossRevenuePaise(revRow?.rev || 0);

      // 2. Cost of Goods Sold (COGS)
      const cogsRow = await db.getFirstAsync<{ cogs: number }>(
        `SELECT COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS cogs 
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.transaction_type IN ('SALE', 'RETURN') 
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0 
           AND t.created_at >= ?`,
        [startTimestamp],
      );
      setCogsPaise(cogsRow?.cogs || 0);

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
      setGeneralExpensesPaise(expRow?.general_exp || 0);
      setSalaryExpensesPaise(expRow?.salary_exp || 0);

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
      setItcPaise(itcRow?.itc || 0);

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
      setGstSummary(hsnRows);

      // 6. Recent Overhead Expenses
      const expenses = await loadExpenses(db, startTimestamp, EXPENSES_PAGE);
      setExpenseList(expenses.rows);
      setExpenseCount(expenses.total);
      setMonthly(await loadMonthlyAccounts(db));
      setLoad('ready');
    } catch (err) {
      console.error('[AccountingScreen] Failed to load financial data:', err);
      setLoad('failed');
    }
  }, [selectedPeriod]);

  useEffect(() => {
    loadFinancialData();
  }, [loadFinancialData]);

  const showMoreExpenses = async () => {
    try {
      const expenses = await loadExpenses(
        await getDatabase(),
        getPeriodStartTimestamp(selectedPeriod),
        expenseList.length + EXPENSES_PAGE,
      );
      setExpenseList(expenses.rows);
      setExpenseCount(expenses.total);
    } catch (err) {
      console.warn('[AccountingScreen] Could not load more expenses:', err);
      Alert.alert('Could not load this', 'Please try again.');
    }
  };

  return {
    load,
    grossRevenuePaise,
    cogsPaise,
    generalExpensesPaise,
    salaryExpensesPaise,
    gstSummary,
    itcPaise,
    fyLabel,
    selectedPeriod,
    loadFinancialData,
    monthly,
    expenseCount,
    expenseList,
    showMoreExpenses,
    setSelectedPeriod,
  };
}

export type Accounts = ReturnType<typeof useAccounts>;
