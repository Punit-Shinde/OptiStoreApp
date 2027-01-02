import { getContactBalances } from '../khataEngine';
import { money, NO_MARGIN, percent, proof, readHistory, sum } from './history';
import { bullets } from './shared';
import type { Skill } from './types';

export const planMonth: Skill = {
  label: 'Plan My Month',
  detail: 'Likely sales and profit for 30 days, and the sales you need to avoid a loss',
  question: 'Plan my month',
  group: 'plan',
  areas: ['business'],
  says: [
    /^plan (?:my |the |for )?(?:next |this )?(?:month|business|shop|store)$/,
    /^(?:make (?:me )?(?:a )?)?(?:business|month|monthly) plan(?:ning)?$/,
    /^(?:agle |is )?(?:mahine|mahina|business|dhandhe|dhande) (?:ka|ki) plan(?:ning)?(?: (?:banao|karo|batao))?$/,
  ],
  run: async ({ db, store }) => {
    const read = await readHistory(db, store);
    if ('answer' in read) return read.answer;
    const { history } = read;
    const { margin, month, costs, perDay } = history;
    if (margin <= 0) return NO_MARGIN;
    const profit = (sales: number) => sales * margin - costs;
    const breakEven = costs / margin / 30;
    const low = profit(month.low);
    const usual = profit(month.usual);

    const rows = [
      `Sales: about ${money(month.usual)}`,
      `Left after paying for goods: ${money(month.usual * margin)} (${percent(margin)})`,
      `Expenses and salaries: ${money(costs)}`,
      usual < 0 ? `Likely loss: ${money(-usual)}` : `Likely profit: ${money(usual)}`,
      `If every week is like your weakest: ${low < 0 ? `loss of ${money(-low)}` : `profit of ${money(low)}`}`,
      ...(costs ? [`No profit, no loss at ${money(breakEven)} of sales a day. You make ${money(perDay)}.`] : []),
    ];
    const bills: string[] = [];
    if (store.featureFlags.enableKhataCRM) {
      const due = async (type: 'CUSTOMER' | 'SUPPLIER') =>
        sum((await getContactBalances(db, type)).map((c) => Math.max(0, c.calculatedBalance)));
      const [owed, owe] = [await due('CUSTOMER'), await due('SUPPLIER')];
      if (owe) bills.push(`You owe suppliers: ${money(owe)}`);
      if (owed) bills.push(`Customers owe you: ${money(owed)}. Do not count on it until it is paid.`);
    }
    const verdict =
      usual < 0
        ? 'This is not working at the present pace. Sell more, earn more on each sale, or cut costs.'
        : low < 0
          ? 'This is fragile. One month of weak weeks turns it into a loss, so do not add fixed costs yet.'
          : 'This holds even if every week is as weak as your worst one.';
    const text = [
      `Next 30 days, if nothing changes:\n${bullets(rows)}`,
      ...(bills.length ? [`Money to pay and to get:\n${bullets(bills)}`] : []),
      verdict,
      proof(
        history,
        'Wrong if: a festival, a new shop nearby, or a price change is coming. Past weeks cannot show that.',
      ),
    ].join('\n\n');
    return {
      text,
      source: 'completed bills, expenses, staff and Khata',
      actions: [
        { label: 'Test a Target', type: 'write', insert: 'can I sell ' },
        { label: 'Find Weak Spots', type: 'ask', question: 'Find weak spots' },
        { label: 'Share Plan', type: 'share', text: `*${store.businessProfile.tradeName || 'Store'}*\n${text}` },
      ],
    };
  },
};
