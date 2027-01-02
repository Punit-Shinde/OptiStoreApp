import type { SQLiteDatabase } from 'expo-sqlite';
import { NO_COST_SALES } from './missingCost';
import { type getPeriod, loadSalesTrend } from './salesSeries';

export interface TenderDistribution {
  cashPaise: number;
  upiPaise: number;
  khataPaise: number;
}

export interface TopProductRow {
  item_id: string;
  name: string;
  hsn: string;
  total_qty_sold: number;
  total_revenue_paise: number;
}

export interface AnalyticsMetrics {
  revenuePaise: number;
  cogsPaise: number;
  noCostPaise: number;
  grossProfitPaise: number;
  overheadPaise: number;
  netProfitPaise: number;
  netMarginPct: string;
  grossMarginPct: string;
  growthPct: string;
  isPositiveGrowth: boolean;
  transactionCount: number;
  aovPaise: number;
  totalUnitsSold: number;
  topMoverName: string;
}

export interface Reports {
  metrics: AnalyticsMetrics;
  tenders: TenderDistribution;
  topProducts: TopProductRow[];
  trend: { current: number[]; previous: number[] };
}

export const NO_REPORTS: Reports = {
  metrics: {
    revenuePaise: 0,
    cogsPaise: 0,
    noCostPaise: 0,
    grossProfitPaise: 0,
    overheadPaise: 0,
    netProfitPaise: 0,
    netMarginPct: '0.0',
    grossMarginPct: '0.0',
    growthPct: '0.0',
    isPositiveGrowth: true,
    transactionCount: 0,
    aovPaise: 0,
    totalUnitsSold: 0,
    topMoverName: 'N/A',
  },
  tenders: { cashPaise: 0, upiPaise: 0, khataPaise: 0 },
  topProducts: [],
  trend: { current: [], previous: [] },
};

/** Sales, profit, payments and best sellers of one period, compared with the period before */
export async function readReports(db: SQLiteDatabase, period: ReturnType<typeof getPeriod>): Promise<Reports> {
  const { currentStart, priorStart, priorEnd } = period;
  const trend = await loadSalesTrend(db, period);

  const revRow = await db.getFirstAsync<{ rev: number; tx_count: number }>(
    `SELECT 
           COALESCE(SUM(total_amount), 0) AS rev, 
           COALESCE(SUM(transaction_type = 'SALE'), 0) AS tx_count 
         FROM transactions 
         WHERE transaction_type IN ('SALE', 'RETURN') 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ?`,
    [currentStart],
  );
  const revenuePaise = revRow?.rev || 0;
  const txCount = revRow?.tx_count || 0;

  const priorRevRow = await db.getFirstAsync<{ prior_rev: number }>(
    `SELECT COALESCE(SUM(total_amount), 0) AS prior_rev 
         FROM transactions 
         WHERE transaction_type IN ('SALE', 'RETURN') 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ? AND created_at < ?`,
    [priorStart, priorEnd],
  );
  const priorRevenuePaise = priorRevRow?.prior_rev || 0;

  const cogsRow = await db.getFirstAsync<{ cogs: number; total_units: number; no_cost: number }>(
    `SELECT 
           COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS cogs,
           COALESCE(SUM(ti.quantity), 0) AS total_units,
           ${NO_COST_SALES} AS no_cost
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.transaction_type IN ('SALE', 'RETURN') 
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0 
           AND t.created_at >= ?`,
    [currentStart],
  );
  const cogsPaise = cogsRow?.cogs || 0;
  const totalUnitsSold = cogsRow?.total_units || 0;

  const expRow = await db.getFirstAsync<{ total_exp: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS total_exp 
         FROM ledger_entries 
         WHERE account_category IN ('EXPENSE', 'SALARY') 
           AND is_deleted = 0 
           AND created_at >= ?`,
    [currentStart],
  );
  const overheadPaise = expRow?.total_exp || 0;

  const grossProfitPaise = revenuePaise - cogsPaise;
  const netProfitPaise = grossProfitPaise - overheadPaise;
  const grossMarginPct = revenuePaise > 0 ? ((grossProfitPaise / revenuePaise) * 100).toFixed(1) : '0.0';
  const netMarginPct = revenuePaise > 0 ? ((netProfitPaise / revenuePaise) * 100).toFixed(1) : '0.0';
  const aovPaise = txCount > 0 ? Math.round(revenuePaise / txCount) : 0;

  let growthPct = '0.0%';
  let isPositiveGrowth = true;
  if (priorRevenuePaise > 0) {
    const diff = ((revenuePaise - priorRevenuePaise) / priorRevenuePaise) * 100;
    growthPct = (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%';
    isPositiveGrowth = diff >= 0;
  } else if (revenuePaise > 0) {
    growthPct = '+100.0%';
    isPositiveGrowth = true;
  }

  const tenderRow = await db.getFirstAsync<{
    total_cash: number;
    total_upi: number;
    total_khata: number;
  }>(
    `SELECT 
           COALESCE(SUM(cash_paid), 0) AS total_cash,
           COALESCE(SUM(upi_paid), 0) AS total_upi,
           COALESCE(SUM(khata_added), 0) AS total_khata
         FROM transactions 
         WHERE transaction_type IN ('SALE', 'RETURN') 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ?`,
    [currentStart],
  );

  // More refunds than sales in one way of paying would be below zero, which a chart cannot show
  const cashPaise = Math.max(0, tenderRow?.total_cash || 0);
  const upiPaise = Math.max(0, tenderRow?.total_upi || 0);
  const khataPaise = Math.max(0, tenderRow?.total_khata || 0);

  const topRows = await db.getAllAsync<TopProductRow>(
    `SELECT 
           ti.item_id,
           ti.item_name_snapshot AS name,
           ti.hsn_code_snapshot AS hsn,
           COALESCE(SUM(ti.quantity), 0) AS total_qty_sold,
           COALESCE(SUM(ti.line_total), 0) AS total_revenue_paise
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.transaction_type IN ('SALE', 'RETURN') 
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0 
           AND t.created_at >= ?
         GROUP BY ti.item_id
         HAVING total_qty_sold > 0
         ORDER BY total_revenue_paise DESC 
         LIMIT 5`,
    [currentStart],
  );
  return {
    trend,
    tenders: { cashPaise, upiPaise, khataPaise },
    topProducts: topRows,
    metrics: {
      revenuePaise,
      cogsPaise,
      noCostPaise: cogsRow?.no_cost || 0,
      grossProfitPaise,
      overheadPaise,
      netProfitPaise,
      netMarginPct,
      grossMarginPct,
      growthPct,
      isPositiveGrowth,
      transactionCount: txCount,
      aovPaise,
      totalUnitsSold,
      topMoverName: topRows.length > 0 ? topRows[0].name : 'N/A',
    },
  };
}
