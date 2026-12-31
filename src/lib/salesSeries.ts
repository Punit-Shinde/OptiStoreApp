import type * as SQLite from 'expo-sqlite';

/** Splits a period into chart points: days, weeks or months. All money is in paise. */

export type TimeHorizon = '7D' | '30D' | '90D' | 'YTD';

const DAY = 86_400_000;
const startOfDay = (value: number | Date) => new Date(value).setHours(0, 0, 0, 0);
const dayLabel = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export interface Period {
  currentStart: number;
  priorStart: number;
  /** The earlier period stops at the same point, so a half-finished day is compared fairly */
  priorEnd: number;
  /** Short names under the chart */
  labels: string[];
  /** Full names for the selected point */
  titles: string[];
  indexOf: (time: number, periodStart: number) => number;
}

export function getPeriod(range: TimeHorizon, now = new Date()): Period {
  if (range === 'YTD') {
    // Indian financial year, against the same months last year
    const fy = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const months = (now.getFullYear() - fy) * 12 + now.getMonth() - 3 + 1;
    const firsts = Array.from({ length: months }, (_, i) => new Date(fy, 3 + i, 1));
    const priorEnd = new Date(now);
    priorEnd.setFullYear(now.getFullYear() - 1);
    // 29 February has no match last year and would roll into March
    if (priorEnd.getMonth() !== now.getMonth()) priorEnd.setDate(0);
    return {
      currentStart: firsts[0].getTime(),
      priorStart: new Date(fy - 1, 3, 1).getTime(),
      priorEnd: priorEnd.getTime(),
      labels: firsts.map((d) => d.toLocaleDateString('en-IN', { month: 'short' })),
      titles: firsts.map((d) => d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })),
      indexOf: (time, periodStart) => {
        const d = new Date(time);
        const first = new Date(periodStart);
        return (d.getFullYear() - first.getFullYear()) * 12 + d.getMonth() - first.getMonth();
      },
    };
  }

  const days = { '7D': 7, '30D': 30, '90D': 90 }[range];
  const size = range === '90D' ? 7 : 1;
  const count = Math.ceil(days / size);
  const today = new Date(startOfDay(now));
  const dayAt = (offset: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - days + 1 + offset).getTime();
  const currentStart = dayAt(0);
  // Whole weeks end today, so only the oldest week can be short
  const firstDayOf = (i: number) => Math.max(0, days - (count - i) * size);
  const starts = Array.from({ length: count }, (_, i) => dayAt(firstDayOf(i)));
  return {
    currentStart,
    priorStart: dayAt(-days),
    priorEnd: now.getTime() - (currentStart - dayAt(-days)),
    labels: starts.map((t) =>
      range === '7D' ? new Date(t).toLocaleDateString('en-IN', { weekday: 'short' }) : dayLabel(t),
    ),
    titles: starts.map((t, i) =>
      size === 1 ? dayLabel(t) : `${dayLabel(t)} to ${dayLabel(dayAt(days - (count - 1 - i) * size - 1))}`,
    ),
    indexOf: (time, periodStart) => {
      const day = Math.round((startOfDay(time) - periodStart) / DAY);
      return count - 1 - Math.floor((days - 1 - day) / size);
    },
  };
}

/** Sales excluding GST for each point, for this period and the one before. */
export async function loadSalesTrend(
  db: SQLite.SQLiteDatabase,
  period: Period,
): Promise<{ current: number[]; previous: number[] }> {
  const rows = await db.getAllAsync<{ created_at: number; total_amount: number }>(
    `SELECT created_at, total_amount FROM transactions
     WHERE transaction_type IN ('SALE', 'RETURN') AND status IN ('COMPLETED', 'Paid') AND is_deleted = 0 AND created_at >= ?`,
    [period.priorStart],
  );
  const current = period.labels.map(() => 0);
  const previous = period.labels.map(() => 0);
  for (const row of rows) {
    const [list, start] =
      row.created_at >= period.currentStart ? [current, period.currentStart] : [previous, period.priorStart];
    if (list === previous && row.created_at >= period.priorEnd) continue;
    const i = period.indexOf(row.created_at, start);
    if (i >= 0 && i < list.length) list[i] += row.total_amount;
  }
  return { current, previous };
}

export interface MonthlyAccounts {
  labels: string[];
  titles: string[];
  sales: number[];
  costs: number[];
  gstCollected: number[];
  gstPaid: number[];
}

/** Sales, costs and GST for the last six months, this month included. */
export async function loadMonthlyAccounts(db: SQLite.SQLiteDatabase, now = new Date()): Promise<MonthlyAccounts> {
  const firsts = Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1));
  const start = firsts[0].getTime();
  const monthOf = (time: number) => {
    const d = new Date(time);
    return (d.getFullYear() - firsts[0].getFullYear()) * 12 + d.getMonth() - firsts[0].getMonth();
  };
  const zeros = () => firsts.map(() => 0);
  const result: MonthlyAccounts = {
    labels: firsts.map((d) => d.toLocaleDateString('en-IN', { month: 'short' })),
    titles: firsts.map((d) => d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })),
    sales: zeros(),
    costs: zeros(),
    gstCollected: zeros(),
    gstPaid: zeros(),
  };
  const add = (list: number[], time: number, amount: number) => {
    const i = monthOf(time);
    if (i >= 0 && i < list.length) list[i] += amount;
  };

  const bills = await db.getAllAsync<{ created_at: number; type: string; total: number; tax: number }>(
    `SELECT created_at, transaction_type AS type, total_amount AS total, tax_amount AS tax FROM transactions
     WHERE transaction_type IN ('SALE', 'RETURN', 'PURCHASE') AND status IN ('COMPLETED', 'Paid') AND is_deleted = 0 AND created_at >= ?`,
    [start],
  );
  for (const b of bills)
    if (b.type === 'PURCHASE') add(result.gstPaid, b.created_at, b.tax);
    else add(result.sales, b.created_at, b.total);

  const sold = await db.getAllAsync<{ created_at: number; cost: number; tax: number }>(
    `SELECT t.created_at, SUM(ti.unit_cost_snapshot * ti.quantity) AS cost, SUM(ti.tax_total) AS tax
     FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
     WHERE t.transaction_type IN ('SALE', 'RETURN') AND t.status IN ('COMPLETED', 'Paid') AND t.is_deleted = 0 AND t.created_at >= ?
     GROUP BY t.id`,
    [start],
  );
  for (const row of sold) {
    add(result.costs, row.created_at, row.cost);
    add(result.gstCollected, row.created_at, row.tax);
  }

  const spent = await db.getAllAsync<{ created_at: number; amount: number }>(
    `SELECT created_at, amount FROM ledger_entries
     WHERE account_category IN ('EXPENSE', 'SALARY') AND is_deleted = 0 AND created_at >= ?`,
    [start],
  );
  for (const row of spent) add(result.costs, row.created_at, row.amount);
  return result;
}
