import { money, percent, proof, readHistory, sum } from './history';
import { bullets, dayStart } from './shared';
import type { Skill } from './types';

/** A weekday needs this many weeks behind it, and this much difference, before it is called a pattern */
const MIN_WEEKS = 4;
const CLEAR = 1.25;
const SLOTS = [
  { from: 0, name: 'Before 12 noon' },
  { from: 12, name: '12 noon to 4 pm' },
  { from: 16, name: '4 pm to 8 pm' },
  { from: 20, name: 'After 8 pm' },
];
/** 3 January 2027 is a Sunday */
const dayName = (day: number) => new Date(2027, 0, 3 + day).toLocaleDateString('en-IN', { weekday: 'long' });

export const studySales: Skill = {
  label: 'Study My Sales',
  detail: 'Growing or falling, best days and hours, and the size of a bill',
  question: 'Study my sales',
  group: 'plan',
  areas: ['business'],
  says: [
    /^(?:study|analy[sz]e) (?:my |the )?(?:sales|business)$/,
    /^(?:sales|business) (?:analysis|analytics|pattern|patterns|trend|trends)$/,
    /^(?:which|what) (?:is my |are my )?(?:best|busiest) (?:day|days|time|hours?)$/,
    /^(?:bikri|sales) (?:ka|ki) (?:analysis|jaa?nch)(?: (?:karo|batao|dikhao))?$/,
  ],
  run: async ({ db, store }) => {
    const read = await readHistory(db, store);
    if ('answer' in read) return read.answer;
    const { history } = read;
    const { weekly, weeks, bills, averageBill, sales, margin } = history;
    const rows: string[] = [];

    // The same number of weeks on both sides, or nothing is compared
    const side = Math.min(4, Math.floor(weeks / 2));
    const recent = sum(weekly.slice(-side));
    const before = sum(weekly.slice(-2 * side, -side));
    const growth = before > 0 ? recent / before - 1 : null;
    if (growth !== null) {
      rows.push(
        Math.abs(growth) < 0.1
          ? `Sales are flat: last ${side} weeks against the ${side} before`
          : `Sales are ${growth > 0 ? 'up' : 'down'} ${percent(Math.abs(growth))}: last ${side} weeks against the ${side} before`,
      );
    }
    rows.push(`Weakest week: ${money(Math.min(...weekly))}. Best week: ${money(Math.max(...weekly))}.`);
    rows.push(`Average bill: ${money(averageBill)}. You keep ${percent(margin)} after paying for goods.`);

    let weakDay = '';
    if (weeks >= MIN_WEEKS) {
      const days = Array.from({ length: 7 }, (_, day) => ({
        name: dayName(day),
        sales: sum(bills.filter((b) => new Date(b.at).getDay() === day).map((b) => b.sales)) / weeks,
      })).sort((a, b) => b.sales - a.sales);
      // A day without any sale is a closed day, not a weak one
      const open = days.filter((d) => d.sales > 0);
      const [best, worst] = [open[0], open[open.length - 1]];
      if (open.length > 1 && best.sales >= worst.sales * CLEAR) {
        rows.push(`Best day: ${best.name}, ${money(best.sales)}. Weakest: ${worst.name}, ${money(worst.sales)}.`);
        weakDay = worst.name;
      } else rows.push('No day is clearly better than the others');
    } else rows.push(`Best days need ${MIN_WEEKS} weeks of bills`);

    const made = bills.filter((b) => b.isSale);
    const slots = SLOTS.map((slot, i) => ({
      name: slot.name,
      share:
        made.filter((b) => {
          const hour = new Date(b.at).getHours();
          return hour >= slot.from && hour < (SLOTS[i + 1]?.from ?? 24);
        }).length / made.length,
    })).sort((a, b) => b.share - a.share);
    rows.push(`Busiest time: ${slots[0].name}, ${percent(slots[0].share)} of bills`);

    const start = dayStart(-7 * weeks);
    const items = await db.getAllAsync<{ name: string; profit: number }>(
      `SELECT MAX(ti.item_name_snapshot) AS name, SUM(ti.taxable_amount - ti.unit_cost_snapshot * ti.quantity) AS profit
       FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
       WHERE t.transaction_type IN ('SALE', 'RETURN') AND t.status IN ('COMPLETED', 'Paid') AND t.is_deleted = 0
         AND t.created_at >= ? AND t.created_at < ?
       GROUP BY ti.item_id HAVING SUM(CASE WHEN ti.unit_cost_snapshot = 0 THEN 1 ELSE 0 END) = 0
       ORDER BY profit DESC LIMIT 3`,
      [start, dayStart()],
    );
    const earners = items.filter((item) => item.profit > 0);

    const next =
      growth !== null && growth <= -0.1
        ? 'Sales are falling. Find the cause first: fewer buyers, smaller bills, or items out of stock?'
        : weakDay
          ? `Try one thing on ${weakDay} for 4 weeks, such as an offer, and compare the sales. Keep it only if they go up.`
          : sales > 0
            ? 'Nothing here calls for a big change. Change one thing at a time, so you can see what worked.'
            : '';
    return {
      text: [
        `Your last ${weeks} weeks:\n${bullets(rows)}`,
        ...(earners.length
          ? [
              `Items that earn you the most:\n${bullets(earners.map((item) => `${item.name}: ${money(item.profit)} profit`))}`,
            ]
          : []),
        next,
        proof(history, 'This shows what happened, not why. Weather, holidays and stock also change sales.'),
      ].join('\n\n'),
      source: 'completed bills',
      actions: [
        { label: 'Plan My Month', type: 'ask', question: 'Plan my month' },
        { label: 'Open Reports', type: 'tab', tab: 'Analytics' },
      ],
    };
  },
};
