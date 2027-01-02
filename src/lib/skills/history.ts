import type * as SQLite from 'expo-sqlite';
import type { AssistantStore } from '../assistantCommands';
import type { AssistantAnswer } from '../storeAssistant';
import { bullets, dayStart } from './shared';

/** What planning skills know about the past. Only whole weeks are used, so a busy Sunday never tips the result. */

export const MAX_WEEKS = 12;
/** Fewer weeks than this cannot show what is normal */
const MIN_WEEKS = 2;
/** The average uses the newest weeks, as the shop is now */
const RECENT_WEEKS = 4;
/** Working days in a month for staff paid by the day */
const PAID_DAYS = 26;
export const MONTH = 30;

const SALE = "t.transaction_type IN ('SALE', 'RETURN') AND t.status IN ('COMPLETED', 'Paid') AND t.is_deleted = 0";

export interface Bill {
  at: number;
  isSale: boolean;
  /** Without GST, in paise. A return is below zero. */
  sales: number;
  goods: number;
  noCost: number;
  customer: string | null;
}

export interface History {
  weeks: number;
  start: number;
  bills: Bill[];
  /** Sales of each week, oldest first */
  weekly: number[];
  sales: number;
  /** Share of sales left after paying for the goods, 0 to 1 */
  margin: number;
  /** Sales in 30 days at the pace of the last weeks, the weakest week and the best week */
  month: { usual: number; low: number; high: number };
  perDay: number;
  averageBill: number;
  /** Expenses and salaries for 30 days */
  costs: number;
  hasExpenses: boolean;
  /** Reasons to trust the figures less */
  doubts: string[];
}

/** Whole rupees: a plan is never exact to the paisa */
export const money = (paise: number) =>
  `${paise < 0 ? '-' : ''}₹${Math.round(Math.abs(paise) / 100).toLocaleString('en-IN')}`;
export const percent = (share: number) => `${Math.round(share * 100)}%`;
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** "2 lakh", "50k", "1,50,000" in paise. Null when it is not an amount. */
export function readAmount(text: string): number | null {
  const found = text
    .replace(/,/g, '')
    .match(/^(?:rs\.? ?|₹ ?)?(\d+(?:\.\d+)?) ?(k|thousand|haza+r|lakhs?|lacs?|crores?)?(?: (?:rupees|rupaye|rs))?$/);
  if (!found) return null;
  const unit = found[2] || '';
  const size = /^(k|t|h)/.test(unit) ? 1000 : /^l/.test(unit) ? 100_000 : /^c/.test(unit) ? 10_000_000 : 1;
  return Math.round(Number(found[1]) * size * 100) || null;
}

/** The shop's past weeks, or an answer that says what is missing. A guess is never given as a plan. */
export async function readHistory(
  db: SQLite.SQLiteDatabase,
  store: AssistantStore,
): Promise<{ history: History } | { answer: AssistantAnswer }> {
  const today = dayStart();
  const first = await db.getFirstAsync<{ at: number | null }>(
    `SELECT MIN(t.created_at) AS at FROM transactions t WHERE ${SALE} AND t.transaction_type = 'SALE'`,
  );
  const daysSince = first?.at ? Math.round((today - new Date(first.at).setHours(0, 0, 0, 0)) / 86_400_000) : 0;
  const weeks = Math.min(MAX_WEEKS, Math.floor(daysSince / 7));
  const start = dayStart(-7 * weeks);
  const bills = (
    await db.getAllAsync<Omit<Bill, 'isSale'> & { type: string }>(
      `SELECT t.created_at AS at, t.transaction_type AS type, t.total_amount AS sales, t.contact_id AS customer,
              COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS goods,
              COALESCE(SUM(CASE WHEN ti.unit_cost_snapshot = 0 AND ti.quantity > 0 THEN ti.taxable_amount END), 0) AS noCost
       FROM transactions t LEFT JOIN transaction_items ti ON ti.transaction_id = t.id
       WHERE ${SALE} AND t.created_at >= ? AND t.created_at < ?
       GROUP BY t.id`,
      [start, today],
    )
  ).map(({ type, ...bill }) => ({ ...bill, isSale: type === 'SALE' }));

  const weekly = Array.from({ length: weeks }, (_, i) => {
    const from = dayStart(-7 * (weeks - i));
    const to = dayStart(-7 * (weeks - i - 1));
    return sum(bills.filter((b) => b.at >= from && b.at < to).map((b) => b.sales));
  });
  const sales = sum(weekly);
  const active = weekly.filter((week) => week > 0).length;
  if (weeks < MIN_WEEKS || active < MIN_WEEKS || sales <= 0) {
    return {
      answer: {
        text: `I will not guess. This needs at least ${MIN_WEEKS} full weeks of bills, and I can see ${active}. Make every bill in the app, then ask again.`,
        source: 'completed bills',
        actions: [{ label: 'Open Billing', type: 'tab', tab: 'POS' }],
      },
    };
  }

  const spent = await db.getFirstAsync<{ expenses: number; salaries: number }>(
    `SELECT COALESCE(SUM(CASE WHEN account_category = 'EXPENSE' THEN amount END), 0) AS expenses,
            COALESCE(SUM(CASE WHEN account_category = 'SALARY' THEN amount END), 0) AS salaries
     FROM ledger_entries WHERE is_deleted = 0 AND created_at >= ? AND created_at < ?`,
    [start, today],
  );
  const agreed = store.featureFlags.enableStaffPayroll
    ? await db.getFirstAsync<{ pay: number }>(
        `SELECT COALESCE(SUM(CASE WHEN salary_type = 'DAILY' THEN base_salary * ${PAID_DAYS} ELSE base_salary END), 0) AS pay
         FROM staff WHERE is_active = 1`,
      )
    : null;
  const aMonth = MONTH / (weeks * 7);
  // Salaries not paid yet still have to be paid, so the agreed pay counts when it is higher
  const paid = (spent?.salaries || 0) * aMonth;
  const salaries = Math.max(paid, agreed?.pay || 0);
  const expenses = (spent?.expenses || 0) * aMonth;

  const recent = weekly.slice(-RECENT_WEEKS);
  const perDay = sum(recent) / (recent.length * 7);
  const pace = (week: number) => (Math.max(0, week) / 7) * MONTH;
  const noCost = sum(bills.map((b) => b.noCost)) / sales;
  const doubts: string[] = [];
  if (weeks < 8) doubts.push(`Only ${weeks} weeks of bills, so a normal month is not clear yet.`);
  if (active < weeks) doubts.push(`Weeks with no sales: ${weeks - active}. Were those bills left out?`);
  if (noCost > 0.02)
    doubts.push(`${percent(noCost)} of sales are items with no cost price, so the real profit is lower.`);
  if (!expenses) doubts.push('No expenses are saved. Rent and electricity are missing, so the real profit is lower.');
  if (salaries > paid * 1.02)
    doubts.push(
      `Salaries count as ${money(salaries)} a month, as agreed with staff. Only ${money(paid)} a month is saved as paid, so Reports show a higher profit.`,
    );
  const count = bills.filter((b) => b.isSale).length;
  return {
    history: {
      weeks,
      start,
      bills,
      weekly,
      sales,
      margin: (sales - sum(bills.map((b) => b.goods))) / sales,
      month: { usual: Math.max(0, perDay * MONTH), low: pace(Math.min(...weekly)), high: pace(Math.max(...weekly)) },
      perDay: Math.max(0, perDay),
      averageBill: count ? sales / count : 0,
      costs: Math.round(expenses + salaries),
      hasExpenses: expenses > 0,
      doubts,
    },
  };
}

/** The last part of every plan: what it stands on, and what would prove it wrong */
export function proof(history: History, wrongIf: string): string {
  return `How sure is this?\n${bullets([
    `Based on ${history.weeks} full weeks and ${history.bills.filter((b) => b.isSale).length} bills`,
    ...history.doubts,
    wrongIf,
  ])}`;
}

/** Shown when goods cost as much as they sell for: no amount of sales can help */
export const NO_MARGIN: AssistantAnswer = {
  text: 'You sell your goods at or below cost, so selling more only adds to the loss. Fix your prices or cost prices before making a plan.',
  source: 'completed bills',
  actions: [
    { label: 'Find Weak Spots', type: 'ask', question: 'Find weak spots' },
    { label: 'View Stock', type: 'tab', tab: 'Inventory' },
  ],
};
