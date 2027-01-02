import { money, MONTH, NO_MARGIN, percent, proof, readAmount, readHistory } from './history';
import { bullets } from './shared';
import type { Skill } from './types';

export const testCost: Skill = {
  label: 'Test a New Cost',
  detail: 'Can the shop carry a new helper, rent or loan payment every month',
  question: 'can I afford ',
  example: 'can I afford 15000 a month',
  group: 'plan',
  areas: ['business'],
  says: [
    /^(?:can i afford|test (?:a )?(?:new )?cost)(?: (?:of )?(.+?))?(?: (?:(?:a|per|every) month|monthly))?$/,
    /^(?:har mahine |mahine (?:ka|ke) )?(.+?) (?:ka )?(?:naya )?kharcha (?:utha sakte hain|utha sakta hu|utha sakta hun|chalega)(?: kya)?$/,
  ],
  run: async ({ db, store, about }) => {
    const cost = readAmount(about);
    if (!cost)
      return {
        text: 'How much will it cost every month? For example: can I afford 15000',
        actions: [{ label: 'Type the Cost', type: 'write', insert: 'can I afford ' }],
      };
    const read = await readHistory(db, store);
    if ('answer' in read) return read.answer;
    const { history } = read;
    const { margin, month, costs } = history;
    if (margin <= 0) return NO_MARGIN;
    const extra = cost / margin;
    const now = month.usual * margin - costs;
    const usual = now - cost;
    const low = month.low * margin - costs - cost;
    const result = (profit: number) => (profit < 0 ? `loss of ${money(-profit)}` : `profit of ${money(profit)}`);
    const verdict =
      now < 0
        ? 'No. The shop already runs at a loss, and this makes it worse.'
        : usual < 0
          ? 'No, not at the present sales. It turns your profit into a loss unless it brings in the extra sales below.'
          : low < 0
            ? 'Risky. It fits a usual month, but weak weeks would put you in a loss.'
            : 'Yes, by your records. Even your weakest week, for a whole month, would cover it.';
    return {
      text: [
        `New cost: ${money(cost)} a month\n${verdict}`,
        bullets([
          `A usual month now: ${result(now)}`,
          `With this cost: ${result(usual)}`,
          `If every week is like your weakest: ${result(low)}`,
          `Extra sales to pay for it: ${money(extra)} a month, ${money(extra / MONTH)} a day` +
            (month.usual > 0 ? ` (${percent(extra / month.usual)} more)` : ''),
        ]),
        'Ask yourself: what exactly will bring those extra sales, and by when? If you have no answer, wait.',
        proof(history, 'I cannot see your bank balance, loans or home expenses. Keep those apart before you decide.'),
      ].join('\n\n'),
      source: 'completed bills, expenses and staff',
      actions: [
        { label: 'Try Another Cost', type: 'write', insert: 'can I afford ' },
        { label: 'Plan My Month', type: 'ask', question: 'Plan my month' },
      ],
    };
  },
};
