import type { Product } from './store';

/** Items in stock that earned nothing. Ingredients of something that sold are in use, though nobody buys them alone. */
export function notSelling(products: Product[], sold: Map<string, number>): Product[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const ingredients = new Set(products.flatMap((p) => (p.bom || []).map((part) => part.componentProductId)));
  const inUse = new Set<string>();
  const markUsed = (id: string) => {
    if (inUse.has(id)) return;
    inUse.add(id);
    byId.get(id)?.bom?.forEach((part) => markUsed(part.componentProductId));
  };
  for (const [id, quantity] of sold) if (quantity > 0) markUsed(id);
  return products.filter(
    (p) =>
      p.stockQuantity > 0 &&
      !inUse.has(p.id) &&
      // Without a recipe, nothing says if a raw material is used or not
      (p.itemType !== 'raw_material' || ingredients.has(p.id)),
  );
}
