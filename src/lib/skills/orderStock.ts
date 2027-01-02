import { getUnitsSold } from '../counterData';
import type { Product } from '../store';
import type { AssistantAction } from '../storeAssistant';
import { matching } from '../assistantCommands';
import { bullets, dayStart } from './shared';
import type { Skill } from './types';

/** Sales are looked at over this many days, and an order should last as long */
const DAYS = 30;
/** An item that runs out within a week is ordered too, even above its low stock level */
const SOON = 7;
const MAX_SUPPLIERS = 5;

const unitOf = (p: Product) => p.unit || 'pcs';

export const orderStock: Skill = {
  label: 'Order Stock',
  detail: 'What to order from each supplier, and how many',
  question: 'Order stock',
  areas: ['stock'],
  says: [
    /^(?:order|reorder) (?:my |the |low |more )?(?:stock|items|maal)(?: from (.+))?$/,
    /^(?:stock|maal) (?:order|manga|mangao|mangwao|mangana)(?: (?:karo|karna hai|hai|lo))?$/,
  ],
  run: async ({ store, about }) => {
    const { products, suppliers, businessProfile } = store;
    const sold = await getUnitsSold(dayStart(1 - DAYS));
    const needed = products
      .map((p) => {
        const sales = Math.max(0, sold.get(p.id) || 0);
        const isShort = p.stockQuantity <= p.reorderLevel || p.stockQuantity < (sales / DAYS) * SOON;
        // Enough for a month of sales, and never less than twice the low stock level
        const quantity = Math.ceil(Math.max(sales, p.reorderLevel * 2) - p.stockQuantity);
        return { p, sales, isShort, quantity: Math.max(1, quantity) };
      })
      .filter((row) => row.isShort);

    const wanted = about ? matching(suppliers, about, (s) => s.company || '') : [];
    if (about && !wanted.length) return { text: `I could not find a supplier called "${about}".` };
    const groups = new Map<string, typeof needed>();
    for (const row of needed) {
      const id = suppliers.some((s) => s.id === row.p.supplierId) ? row.p.supplierId : '';
      if (about && !wanted.some((s) => s.id === id)) continue;
      groups.set(id, [...(groups.get(id) || []), row]);
    }
    if (!groups.size)
      return { text: 'Nothing to order. Every item has enough stock.', source: 'stock levels and sales' };

    const from = businessProfile.tradeName || 'Store Counter';
    const parts: string[] = [];
    const actions: AssistantAction[] = [];
    // The supplier with the most items first, items without a supplier last
    const sorted = [...groups].sort(([a, x], [b, y]) => Number(!a) - Number(!b) || y.length - x.length);
    for (const [id, rows] of sorted.slice(0, MAX_SUPPLIERS)) {
      const supplier = suppliers.find((s) => s.id === id);
      const lines = rows.map(
        ({ p, sales, quantity }) =>
          `${p.name}: order ${quantity} ${unitOf(p)} (${p.stockQuantity} left, ${sales} sold in ${DAYS} days)`,
      );
      parts.push(`${supplier ? supplier.name : 'No supplier saved'}:\n${bullets(lines, 8)}`);
      const order = bullets(rows.map(({ p, quantity }) => `${p.name}: ${quantity} ${unitOf(p)}`));
      if (supplier) {
        actions.push({
          label: `Send Order to ${supplier.name}`,
          type: 'order',
          phone: supplier.phone,
          text: `*Order from ${from}*\n\nNamaste ${supplier.name},\nPlease send:\n${order}\n\nPlease share the price and delivery date.`,
        });
      } else actions.push({ label: 'Share List', type: 'share', text: `*Items to order*\n${order}` });
    }
    const left = groups.size - MAX_SUPPLIERS;
    if (left > 0)
      parts.push(`Suppliers not shown: ${left}. Ask again after these, or say "order stock from" and the name.`);
    actions.push({ label: 'View Stock', type: 'tab', tab: 'Inventory' });
    return { text: parts.join('\n\n'), source: 'stock levels and sales', actions };
  },
};
