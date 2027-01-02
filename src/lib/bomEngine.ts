import type { Product, BOMItem } from './store';

export interface AtomicComponentRequirement {
  componentProductId: string;
  componentName: string;
  requiredQty: number;
  availableQty: number;
  unit: string;
  costPrice: number;
  sufficient: boolean;
}

export interface ProductionFeasibility {
  possible: boolean;
  maxPossible: number;
  requirements: AtomicComponentRequirement[];
}

export function calculateBOMCost(products: Product[], bom?: BOMItem[]): number {
  if (!bom || bom.length === 0) return 0;

  return bom.reduce((total, item) => {
    const component = products.find((p) => p.id === item.componentProductId);
    if (!component) return total;
    return total + component.costPrice * item.quantity;
  }, 0);
}

/** What one unit costs: its own cost price, or the cost of its recipe. 0 means it is not known, and is never guessed. */
export function unitCost(product: Product | undefined, products: Product[], seen: string[] = []): number {
  if (!product) return 0;
  if (product.costPrice > 0) return product.costPrice;
  if (!product.bom?.length || seen.includes(product.id)) return 0;
  let total = 0;
  for (const part of product.bom) {
    const cost = unitCost(
      products.find((p) => p.id === part.componentProductId),
      products,
      [...seen, product.id],
    );
    // Half a cost would look like a real one
    if (!(cost > 0)) return 0;
    total += cost * part.quantity;
  }
  return total;
}

export function resolveAtomicBOM(
  products: Product[],
  finishedProductId: string,
  quantity: number,
  visited: Set<string> = new Set(),
): AtomicComponentRequirement[] {
  if (visited.has(finishedProductId)) {
    console.warn(`Circular BOM detected for product ${finishedProductId}`);
    return [];
  }

  const targetProduct = products.find((p) => p.id === finishedProductId);
  if (!targetProduct || !targetProduct.bom || targetProduct.bom.length === 0) {
    return [];
  }

  visited.add(finishedProductId);
  const requirementMap = new Map<string, AtomicComponentRequirement>();

  for (const bomItem of targetProduct.bom) {
    const compProduct = products.find((p) => p.id === bomItem.componentProductId);
    if (!compProduct) continue;

    const totalQtyNeeded = bomItem.quantity * quantity;

    if (compProduct.itemType === 'manufactured' && compProduct.bom && compProduct.bom.length > 0) {
      const subRequirements = resolveAtomicBOM(products, compProduct.id, totalQtyNeeded, new Set(visited));
      for (const sub of subRequirements) {
        if (requirementMap.has(sub.componentProductId)) {
          const existing = requirementMap.get(sub.componentProductId)!;
          existing.requiredQty += sub.requiredQty;
          existing.sufficient = existing.availableQty >= existing.requiredQty;
        } else {
          requirementMap.set(sub.componentProductId, { ...sub });
        }
      }
    } else {
      if (requirementMap.has(compProduct.id)) {
        const existing = requirementMap.get(compProduct.id)!;
        existing.requiredQty += totalQtyNeeded;
        existing.sufficient = existing.availableQty >= existing.requiredQty;
      } else {
        requirementMap.set(compProduct.id, {
          componentProductId: compProduct.id,
          componentName: compProduct.name,
          requiredQty: totalQtyNeeded,
          availableQty: compProduct.stockQuantity,
          unit: compProduct.unit || 'pcs',
          costPrice: compProduct.costPrice,
          sufficient: compProduct.stockQuantity >= totalQtyNeeded,
        });
      }
    }
  }

  return Array.from(requirementMap.values());
}

export function checkProductionFeasibility(
  products: Product[],
  finishedProductId: string,
  batchQty: number,
): ProductionFeasibility {
  const requirements = resolveAtomicBOM(products, finishedProductId, batchQty);

  if (requirements.length === 0) {
    return { possible: false, maxPossible: 0, requirements: [] };
  }

  const allSufficient = requirements.every((r) => r.sufficient);

  const singleUnitRequirements = resolveAtomicBOM(products, finishedProductId, 1);
  let maxPossible = Infinity;

  for (const singleReq of singleUnitRequirements) {
    if (singleReq.requiredQty <= 0) continue;
    const possibleFromThisComp = Math.floor(singleReq.availableQty / singleReq.requiredQty);
    if (possibleFromThisComp < maxPossible) {
      maxPossible = possibleFromThisComp;
    }
  }

  if (maxPossible === Infinity) maxPossible = 0;

  return {
    possible: allSufficient && batchQty > 0,
    maxPossible,
    requirements,
  };
}
