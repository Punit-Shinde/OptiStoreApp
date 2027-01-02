import type * as SQLite from 'expo-sqlite';
import { getUnitsSold } from '../counterData';
import { notSelling } from '../deadStock';
import { NO_COST_SALES, noCostNote } from '../missingCost';
import { rupees } from '../shareSummary';
import { bullets, DAY, dayStart } from './shared';
import type { Skill } from './types';

const DAYS = 30;
const SALE = "t.transaction_type IN ('SALE', 'RETURN') AND t.status IN ('COMPLETED', 'Paid') AND t.is_deleted = 0";

/** Sales without GST, what the goods cost, and the other costs, in paise */
async function totals(db: SQLite.SQLiteDatabase, start: number, end: number) {
  const row = await db.getFirstAsync<{ sales: number; goods: number; noCost: number; costs: number }>(
    `SELECT (SELECT COALESCE(SUM(t.total_amount), 0) FROM transactions t
             WHERE ${SALE} AND t.created_at >= ? AND t.created_at < ?) AS sales,
            (SELECT COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0)
             FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
             WHERE ${SALE} AND t.created_at >= ? AND t.created_at < ?) AS goods,
            (SELECT ${NO_COST_SALES}
             FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
             WHERE ${SALE} AND t.created_at >= ? AND t.created_at < ?) AS noCost,
            (SELECT COALESCE(SUM(amount), 0) FROM ledger_entries
             WHERE account_category IN ('EXPENSE', 'SALARY') AND is_deleted = 0 AND created_at >= ? AND created_at < ?) AS costs`,
    [start, end, start, end, start, end, start, end],
  );
  const { sales, goods, noCost, costs } = row || { sales: 0, goods: 0, noCost: 0, costs: 0 };
  return { sales, goods: Math.round(goods), noCost, costs, profit: Math.round(sales - goods - costs) };
}

const change = (now: number, before: number) => {
  if (before <= 0) return 'nothing to compare yet';
  const percent = Math.round(((now - before) / before) * 100);
  return percent === 0 ? 'same as before' : percent > 0 ? `up ${percent}%` : `down ${-percent}%`;
};

export const checkBusiness: Skill = {
  label: 'Check My Business',
  detail: 'Sales, profit and costs against the 30 days before, and items not selling',
  question: 'Check my business',
  areas: ['business'],
  says: [
    /^check (?:my |the )?(?:business|shop|store)$/,
    /^(?:business|shop|store) (?:check|health|report)$/,
    /^how(?: is|s) (?:my |the )?(?:business|shop|store)(?: doing| going)?$/,
    /^(?:dhandha|dhanda|business|dukaa?n) kais[ai] chal rah[ai] hai$/,
  ],
  run: async ({ db, store }) => {
    const start = dayStart(1 - DAYS);
    const now = Date.now();
    const current = await totals(db, start, now + 1);
    // Ends at the same time of day, so a half-finished day is compared fairly
    const before = await totals(db, dayStart(1 - 2 * DAYS), now - DAYS * DAY);
    const rows = [
      `Sales without GST: ${rupees(current.sales)}, ${change(current.sales, before.sales)}`,
      `Cost of goods sold: ${rupees(current.goods)}, ${change(current.goods, before.goods)}`,
      `Expenses and salaries: ${rupees(current.costs)}, ${change(current.costs, before.costs)}`,
      current.profit < 0
        ? `Loss: ${rupees(-current.profit)}`
        : `Profit: ${rupees(current.profit)}, ${
            before.profit < 0
              ? `it was a loss of ${rupees(-before.profit)} before`
              : change(current.profit, before.profit)
          }`,
    ];

    const sold = await getUnitsSold(start);
    const best = store.products
      .map((p) => ({ name: p.name, qty: sold.get(p.id) || 0 }))
      .filter((p) => p.qty > 0)
      .sort((a, b) => b.qty - a.qty)
      .map((p) => `${p.name}: ${p.qty} sold`);
    const old = new Set(
      (await db.getAllAsync<{ id: string }>('SELECT id FROM items WHERE created_at < ?', [start])).map((r) => r.id),
    );
    // Items added this month have had no time to sell
    const stuck = notSelling(store.products, sold)
      .filter((p) => old.has(p.id))
      .map((p) => ({ ...p, value: Math.round(p.stockQuantity * p.costPrice * 100) }))
      .sort((a, b) => b.value - a.value);

    const parts = [`Last ${DAYS} days:\n${bullets(rows)}`];
    if (current.noCost) parts.push(noCostNote(current.noCost));
    if (best.length) parts.push(`Best sellers:\n${bullets(best.slice(0, 3))}`);
    if (stuck.length) {
      parts.push(
        `Not sold in ${DAYS} days: ${stuck.length} items, ${rupees(stuck.reduce((sum, p) => sum + p.value, 0))} of stock\n${bullets(
          stuck.map((p) => `${p.name}: ${p.stockQuantity} ${p.unit || 'pcs'}, ${rupees(p.value)}`),
          3,
        )}`,
      );
    }
    if (current.profit < 0) parts.push('You spent more than you earned. Check expenses and prices first.');
    else if (before.sales > 0 && current.sales < before.sales * 0.8)
      parts.push('Sales are down by a lot. Check if your best sellers ran out of stock.');
    const text = parts.join('\n\n');
    return {
      text,
      source: 'completed bills, expenses and stock',
      actions: [
        { label: 'Open Reports', type: 'tab', tab: 'Analytics' },
        { label: 'Share Report', type: 'share', text: `*${store.businessProfile.tradeName || 'Store'}*\n${text}` },
      ],
    };
  },
};
