import { matching } from '../assistantCommands';
import { getUnitsSold } from '../counterData';
import { closeNames } from '../soundsLike';
import { money, MONTH, NO_MARGIN, percent, proof, readAmount, readHistory } from './history';
import { bullets, dayStart } from './shared';
import type { Skill, SkillInput } from './types';

/** What must happen to the number sold for the profit to stay the same */
export function volumeNeeded(price: number, cost: number, newPrice: number): number | null {
  return newPrice > cost ? (price - cost) / (newPrice - cost) - 1 : null;
}

async function testWholeShop({ db, store }: SkillInput, cut: number) {
  const read = await readHistory(db, store);
  if ('answer' in read) return read.answer;
  const { history } = read;
  const { margin, month } = history;
  if (margin <= 0) return NO_MARGIN;
  const more = volumeNeeded(1, 1 - margin, 1 - cut);
  const text =
    more === null
      ? `Do not do this. You keep ${percent(margin)} after paying for goods, so ${percent(cut)} off takes all of it and every sale makes a loss.`
      : [
          `${percent(cut)} off everything\n${bullets([
            `You keep ${percent(margin)} of each sale now, and ${percent((margin - cut) / (1 - cut))} with the discount`,
            `Cost to you at the present pace: ${money(month.usual * cut)} a month`,
            `You must sell ${percent(more)} more items only to earn what you earn now`,
          ])}`,
          more > 0.5
            ? 'This is a bad trade unless it clears old stock. Nothing in your records shows that a discount brings that many more buyers.'
            : 'Try it on a few items for 7 days first. Stop if you do not sell that many more.',
          proof(
            history,
            'Wrong if: the discount brings new customers who come back. Your records cannot show that before you try.',
          ),
        ].join('\n\n');
  return { text, source: 'completed bills' };
}

export const testPrice: Skill = {
  label: 'Test a Price or Discount',
  detail: 'How many more you must sell before a discount or a new price pays off',
  question: 'test discount ',
  example: 'test discount 10 on 3D TOP',
  group: 'plan',
  areas: ['stock', 'business'],
  says: [
    /^(test (?:a )?(?:price|discount).*)$/,
    /^((?:should|can) i give (?:a )?\d+(?:\.\d+)? ?(?:%|percent)? (?:discount|off)(?: on .+)?)$/,
    /^((?:(?:.+) (?:par|pe) )?\d+(?:\.\d+)? ?(?:%|percent)? (?:discount|chhoot) (?:du|dun|doon|dena chahiye|de sakte hain|theek hai|sahi hai)(?: kya)?)$/,
  ],
  run: async (input) => {
    const { store, about } = input;
    const hindi = about.match(/^(?:(.+) (?:par|pe) )?(\d+(?:\.\d+)?) ?(?:%|percent)? (?:discount|chhoot) /);
    const discount = about.match(
      /(?:discount|give)(?: a)?(?: of)? (\d+(?:\.\d+)?) ?(?:%|percent)?(?: (?:discount|off))?(?: on (.+))?$/,
    );
    const price = about.match(/^test (?:a )?price (?:of )?(.+?)(?: at| to)? ((?:rs\.? ?|₹ ?)?[\d.,]+)$/);
    const cut = Number(discount?.[1] ?? hindi?.[2] ?? 0) / 100;
    const name = price?.[1] ?? discount?.[2] ?? hindi?.[1];
    if (!price && !cut)
      return {
        text: 'Say the discount, or the item and its new price. For example:\n• test discount 10\n• test discount 10 on 3D TOP\n• test price 3D TOP 400',
        actions: [
          { label: 'Test a Discount', type: 'write', insert: 'test discount ' },
          { label: 'Test a Price', type: 'write', insert: 'test price @' },
        ],
      };
    if (cut >= 1) return { text: 'A discount must be below 100%.' };
    if (!name) return testWholeShop(input, cut);

    const again = (item: string) =>
      price ? `test price ${item} ${price[2]}` : `test discount ${Number((cut * 100).toFixed(2))} on ${item}`;
    const found = matching(store.products, name, (p) => p.sku);
    if (found.length !== 1) {
      const names = found.length
        ? found.map((p) => p.name)
        : closeNames(
            name,
            store.products.map((p) => p.name),
          );
      return {
        text: found.length ? 'Which item do you mean?' : `I could not find an item called "${name}".`,
        actions: [...new Set(names)]
          .slice(0, 6)
          .map((label) => ({ label, type: 'ask' as const, question: again(label) })),
      };
    }
    const [item] = found;
    const before = Math.round(item.sellingPrice * 100);
    const cost = Math.round(item.costPrice * 100);
    const after = price ? (readAmount(price[2]) ?? 0) : Math.round(before * (1 - cut));
    if (!cost || !before)
      return {
        text: `${item.name} has no ${cost ? 'selling price' : 'cost price'} saved, so I cannot test this. Add it first.`,
        actions: [{ label: 'View Stock', type: 'tab', tab: 'Inventory' }],
      };
    if (after === before) return { text: `${item.name} already sells at ${money(before)}.` };
    const sold = Math.max(0, (await getUnitsSold(dayStart(1 - MONTH))).get(item.id) || 0);
    const title = `${item.name}: ${money(before)} to ${money(after)} without GST`;
    if (before <= cost)
      return {
        text: `${title}\nYou already sell this at or below its cost of ${money(cost)}. Raise the price above that first.`,
      };
    const more = volumeNeeded(before, cost, after);
    if (more === null)
      return {
        text: `${title}\nDo not do this. It costs you ${money(cost)}, so you earn nothing or lose on every piece.`,
      };

    const unit = item.unit || 'pcs';
    const needed = Math.ceil(sold * (1 + more) - 1e-9);
    const rows = [`Profit on each: ${money(before - cost)} now, ${money(after - cost)} after`];
    if (sold) {
      rows.push(`Sold in 30 days: ${sold} ${unit}`);
      rows.push(
        after < before
          ? `You must sell ${needed} ${unit} to earn the same, ${percent(more)} more`
          : `You earn the same even if sales drop to ${needed} ${unit}, ${percent(-more)} less`,
      );
      if (needed > item.stockQuantity + 1e-9 && after < before)
        rows.push(`You have only ${item.stockQuantity} ${unit} in stock`);
    }
    const advice = !sold
      ? after < before
        ? 'It did not sell in 30 days. A lower price can clear it, but price may not be the reason.'
        : 'It did not sell in 30 days. A higher price will not help.'
      : after > before
        ? 'Try it for 2 weeks and count what you sell. Go back if sales drop below that number.'
        : more > 0.5
          ? 'This is a bad trade unless you want to clear old stock. Nothing in your records shows that a discount brings that many more buyers.'
          : 'Try it for 2 weeks and count what you sell. Stop if you stay below that number.';
    return {
      text: [
        `${title}\n${bullets(rows)}`,
        advice,
        `How sure is this?\n${bullets([
          'The profit figures are exact if the cost price is right',
          'How buyers will react is not in your records. Only a trial can show it.',
        ])}`,
      ].join('\n\n'),
      source: 'stock and completed bills',
      actions: [
        {
          label: 'Use This Price',
          type: 'ask',
          question: `set price of ${item.name} to ${after / 100}`,
        },
      ],
    };
  },
};
