import { isMadeToOrder } from './sellable';
import type { Product } from './store';

export const QUICK_ITEMS = 12;
/** Days of sales that decide the quick items */
export const QUICK_ITEMS_DAYS = 30;

/** Products to add with one tap: in stock first, then what sold the most, then what there is most of */
export function pickQuickItems(
  products: readonly Product[],
  sold: ReadonlyMap<string, number>,
  rules = { deductRawMaterialsOnSale: false },
): Product[] {
  const inStock = (p: Product) => Number(p.stockQuantity > 0 || isMadeToOrder(p, rules));
  const unitsSold = (p: Product) => Math.max(0, sold.get(p.id) ?? 0);
  return products
    .filter((p) => p.itemType !== 'raw_material')
    .sort((a, b) => inStock(b) - inStock(a) || unitsSold(b) - unitsSold(a) || b.stockQuantity - a.stockQuantity)
    .slice(0, QUICK_ITEMS);
}
