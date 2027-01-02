import { resolveAtomicBOM } from './bomEngine';
import type { Product } from './store';

/** Sold by weight, volume or length, so half of one is fine */
const PART_UNITS = /^(kgs?|kilos?|g|gms?|grams?|l|ltrs?|lit(re|er)s?|ml|m|mtrs?|met(re|er)s?|ft|feet)$/i;
export const allowsParts = (unit?: string) => PART_UNITS.test((unit || '').trim());

// Adding and taking away part units, such as 0.1 KG, leaves tiny errors
export const cleanQty = (qty: number) => Math.round(qty * 1000) / 1000;

interface StockRules {
  deductRawMaterialsOnSale: boolean;
}

/** Cafes make these when they are ordered, so there is never any in stock */
export const isMadeToOrder = (product: Pick<Product, 'bom'>, { deductRawMaterialsOnSale }: StockRules) =>
  deductRawMaterialsOnSale && !!product.bom?.length;

/**
 * Why this item cannot be sold in this quantity, or null when it can. `lines` is the whole bill with that quantity
 * in it, because two dishes can need the same milk.
 */
export function stockProblem(
  product: Product,
  lines: readonly { productId: string; quantity: number }[],
  products: Product[],
  rules: StockRules,
): { title: string; message: string } | null {
  const used = new Map<string, number>();
  const need = (id: string, qty: number) => used.set(id, (used.get(id) || 0) + qty);
  for (const { productId, quantity } of lines) {
    const sold = products.find((p) => p.id === productId);
    if (sold && isMadeToOrder(sold, rules)) {
      resolveAtomicBOM(products, productId, quantity).forEach((part) =>
        need(part.componentProductId, part.requiredQty),
      );
    } else {
      need(productId, quantity);
    }
  }
  const isShort = (id: string, stock: number) => (used.get(id) || 0) > stock + 1e-6;

  if (isMadeToOrder(product, rules)) {
    const short = resolveAtomicBOM(products, product.id, 1).find((need) =>
      isShort(need.componentProductId, need.availableQty),
    );
    if (!short) return null;
    return {
      title: 'Not Enough Ingredients',
      message: `${product.name} needs more ${short.componentName}. You have only ${cleanQty(short.availableQty)} ${short.unit} in stock.`,
    };
  }
  if (product.stockQuantity <= 0) return { title: 'Out of Stock', message: `${product.name} is out of stock.` };
  if (!isShort(product.id, product.stockQuantity)) return null;
  return { title: 'Not Enough Stock', message: `You have only ${cleanQty(product.stockQuantity)} in stock.` };
}
