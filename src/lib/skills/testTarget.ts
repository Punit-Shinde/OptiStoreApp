import { money, MONTH, NO_MARGIN, percent, proof, readAmount, readHistory } from './history';
import { bullets } from './shared';
import type { Skill } from './types';

export const testTarget: Skill = {
  label: 'Test a Target',
  detail: 'Is a monthly sales target real, and what it needs each day',
  question: 'can I sell ',
  example: 'can I sell 2 lakh in a month',
  group: 'plan',
  areas: ['business'],
  says: [
    /^can i sell$/,
    /^(?:test |check )?(?:my )?(?:sales )?target(?: (?:of )?(.+?))?(?: (?:in |for )?(?:a|this|next|per) month)?$/,
    /^can i sell ((?:rs\.? ?|₹ ?)?[\d.,]+ ?(?:k|thousand|haza+r|lakhs?|lacs?|crores?)?(?: rupees)?)(?: (?:in |for )?(?:a|this|next|per) month)?$/,
    /^(?:mahine (?:me|mein) )?(.+?) (?:ka|ki) (?:target|bikri) (?:ho sakta hai|ho sakti hai|rakhu|rakhun|theek hai|sahi hai)(?: kya)?$/,
  ],
  run: async ({ db, store, about }) => {
    const target = readAmount(about);
    if (!target)
      return {
        text: 'How much do you want to sell in 30 days, without GST? For example: can I sell 2 lakh',
        actions: [{ label: 'Type the Target', type: 'write', insert: 'can I sell ' }],
      };
    const read = await readHistory(db, store);
    if ('answer' in read) return read.answer;
    const { history } = read;
    const { margin, month, costs, perDay, averageBill, weeks } = history;
    if (margin <= 0) return NO_MARGIN;
    const daily = target / MONTH;
    const extraBills = averageBill > 0 ? Math.ceil((daily - perDay) / averageBill) : 0;
    const profit = target * margin - costs;

    const verdict =
      target <= month.usual
        ? 'Too easy. You already sell this much, so it is not a target. Aim higher.'
        : target <= month.high
          ? 'Possible, but hard. Every week must be close to the best one you ever had here.'
          : `Your records do not support this. In ${weeks} weeks you never sold at this pace, not even for one week.`;
    const rows = [
      `Needed each day: ${money(daily)}. You make ${money(perDay)}.`,
      ...(target > month.usual && month.usual > 0 ? [`Growth needed: ${percent(target / month.usual - 1)}`] : []),
      `Your best week, for a whole month: ${money(month.high)}`,
      ...(target > month.usual && extraBills > 0
        ? [`Extra bills each day: ${extraBills}, at ${money(averageBill)} a bill`]
        : []),
      profit < 0 ? `Even then you lose: ${money(-profit)}` : `Profit if you reach it: ${money(profit)}`,
    ];
    return {
      text: [
        `Target: ${money(target)} in 30 days without GST\n${verdict}`,
        bullets(rows),
        ...(target > month.usual
          ? [
              `Check after 7 days. Below ${money(daily * 7)} of sales means the target is failing. Change the plan then, not at the end of the month.`,
            ]
          : []),
        proof(
          history,
          'Wrong if: you give big discounts to reach it. Sales go up, but the profit above will not come.',
        ),
      ].join('\n\n'),
      source: 'completed bills, expenses and staff',
      actions: [
        ...(target > month.usual
          ? [{ label: 'Study My Sales', type: 'ask' as const, question: 'Study my sales' }]
          : []),
        { label: 'Try Another Target', type: 'write', insert: 'can I sell ' },
      ],
    };
  },
};
