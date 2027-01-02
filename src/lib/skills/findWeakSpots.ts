import { getUnitsSold } from '../counterData';
import { notSelling } from '../deadStock';
import { getContactBalances } from '../khataEngine';
import { NO_COST_SALES } from '../missingCost';
import type { AssistantAction } from '../storeAssistant';
import { money, percent, proof, readHistory, sum } from './history';
import { bullets, dayStart } from './shared';
import type { Skill } from './types';

const MAX = 5;

interface WeakSpot {
  /** What it puts at risk, in paise. The biggest is shown first. */
  size: number;
  text: string;
  action?: AssistantAction;
}

export const findWeakSpots: Skill = {
  label: 'Find Weak Spots',
  detail: 'Where the shop loses money, and what could hurt it first',
  question: 'Find weak spots',
  group: 'plan',
  areas: ['business'],
  says: [
    /^(?:find|show) (?:my |the )?(?:weak spots?|weakness(?:es)?|risks?|problems?)$/,
    /^(?:business|shop|store) (?:risks?|problems?|weakness(?:es)?)$/,
    /^where (?:am i|do i) los(?:e|ing) money$/,
    /^(?:dukaa?n|business|dhandhe|dhande) (?:ki|ke) (?:kamzori|kamiyan?|problem|risk)(?: (?:batao|dikhao|kya hai))?$/,
    /^(?:nuksaa?n|paisa) kahaa?n (?:ho|ja) rah[ai] hai$/,
  ],
  run: async ({ db, store }) => {
    const read = await readHistory(db, store);
    if ('answer' in read) return read.answer;
    const { history } = read;
    const { bills, sales, margin, month, costs, start } = history;
    const { featureFlags: flags, products, customers } = store;
    const spots: WeakSpot[] = [];
    const good: string[] = [];

    const profit = month.usual * margin - costs;
    if (profit < 0)
      spots.push({
        size: Infinity,
        text: `You lose about ${money(-profit)} a month. This comes before everything else.`,
        action: { label: 'Plan My Month', type: 'ask', question: 'Plan my month' },
      });
    else if (month.low * margin >= costs) good.push('Even your weakest week covers your costs');

    const lines = await db.getAllAsync<{ name: string; sales: number; profit: number }>(
      `SELECT MAX(ti.item_name_snapshot) AS name, SUM(ti.taxable_amount) AS sales,
              SUM(ti.taxable_amount - ti.unit_cost_snapshot * ti.quantity) AS profit
       FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
       WHERE t.transaction_type IN ('SALE', 'RETURN') AND t.status IN ('COMPLETED', 'Paid') AND t.is_deleted = 0
         AND t.created_at >= ? AND t.created_at < ?
       GROUP BY ti.item_id
       -- Without a cost price, all of the sale would look like profit
       HAVING ${NO_COST_SALES} = 0 ORDER BY profit`,
      [start, dayStart()],
    );
    const atLoss = lines.filter((line) => line.sales > 0 && line.profit < 0);
    if (atLoss.length)
      spots.push({
        size: -sum(atLoss.map((line) => line.profit)),
        text: `Sold below cost: ${atLoss
          .slice(0, 3)
          .map((line) => line.name)
          .join(
            ', ',
          )}. Lost ${money(-sum(atLoss.map((line) => line.profit)))}. Raise the price or correct the cost price.`,
        action: { label: 'View Stock', type: 'tab', tab: 'Inventory' },
      });
    const top = lines[lines.length - 1];
    const earned = sum(lines.map((line) => Math.max(0, line.profit)));
    if (top && lines.length > 1 && top.profit > earned * 0.4)
      spots.push({
        size: top.profit,
        text: `${percent(top.profit / earned)} of your profit comes from ${top.name}. Never let it run out, and keep a second supplier.`,
      });
    else if (earned > 0 && lines.length > 1) good.push('Your profit does not hang on one item');

    const byCustomer = new Map<string, number>();
    for (const bill of bills)
      if (bill.customer) byCustomer.set(bill.customer, (byCustomer.get(bill.customer) || 0) + bill.sales);
    const biggest = customers
      .filter((c) => c.id !== 'cust-walkin')
      .map((c) => ({ name: c.name, sales: byCustomer.get(c.id) || 0 }))
      .sort((a, b) => b.sales - a.sales)[0];
    if (biggest && biggest.sales > sales * 0.3)
      spots.push({
        size: biggest.sales * margin,
        text: `${biggest.name} makes ${percent(biggest.sales / sales)} of your sales. What happens to the shop if they stop buying?`,
      });

    if (flags.enableKhataCRM) {
      const due = async (type: 'CUSTOMER' | 'SUPPLIER') =>
        sum((await getContactBalances(db, type)).map((c) => Math.max(0, c.calculatedBalance)));
      const [owed, owe] = [await due('CUSTOMER'), await due('SUPPLIER')];
      if (owed > month.usual * 0.25)
        spots.push({
          size: owed,
          text:
            `Customers owe you ${money(owed)}.` +
            (month.usual > 0
              ? ` That is ${percent(owed / month.usual)} of a month of sales, given without payment.`
              : ''),
          action: { label: 'Collect Udhar', type: 'ask', question: 'Collect udhar' },
        });
      else good.push('Udhar is under control');
      if (owe > month.usual * 0.5)
        spots.push({
          size: owe,
          text: `You owe suppliers ${money(owe)}, more than half a month of sales. They can stop your stock.`,
          action: { label: 'Open Khata', type: 'tab', tab: 'Khata' },
        });
    }

    const sold = await getUnitsSold(start);
    const isOld = new Set(
      (await db.getAllAsync<{ id: string }>('SELECT id FROM items WHERE created_at < ?', [start])).map((row) => row.id),
    );
    const value = (list: typeof products) => sum(list.map((p) => Math.max(0, p.stockQuantity) * p.costPrice * 100));
    const stuck = notSelling(products, sold).filter((p) => isOld.has(p.id));
    if (value(stuck) > value(products) * 0.2)
      spots.push({
        size: value(stuck),
        text: `${money(value(stuck))} is stuck in ${stuck.length} items that did not sell in ${history.weeks} weeks. That is ${percent(value(stuck) / value(products))} of your stock money.`,
        action: { label: 'Test a Discount', type: 'write', insert: 'test discount 10 on @' },
      });

    spots.sort((a, b) => b.size - a.size);
    const shown = spots.slice(0, MAX);
    const actions = shown.flatMap((spot) => spot.action || []);
    return {
      text: [
        shown.length
          ? `Biggest first:\n${bullets(shown.map((spot) => spot.text))}`
          : 'I found no big weak spot in your records. That is not proof that there is none.',
        ...(good.length ? [`What is strong:\n${bullets(good)}`] : []),
        proof(history, 'I cannot see your bank, loans, rivals or the quality of your goods. Check those yourself.'),
      ].join('\n\n'),
      source: 'completed bills, expenses, stock and Khata',
      actions: actions.length ? actions : [{ label: 'Plan My Month', type: 'ask', question: 'Plan my month' }],
    };
  },
};
