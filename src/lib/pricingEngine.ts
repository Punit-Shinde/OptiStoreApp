import type { Product, CustomerTier, SalesChannel } from './store';

export interface PriceResolutionParams {
  product: Product;
  quantity: number;
  channel?: SalesChannel;
  customerTier?: CustomerTier;
  customPriceOverride?: number;
}

export type PricingReason =
  | 'retail_standard'
  | 'wholesale_channel'
  | 'bulk_quantity_slab'
  | 'wholesale_customer_tier'
  | 'custom_override';

export interface PriceResolutionResult {
  unitPrice: number;
  originalRetailPrice: number;
  isWholesaleApplied: boolean;
  pricingReason: PricingReason;
  savingsPerUnit: number;
  lineTotal: number;
}

export function resolveItemPrice({
  product,
  quantity,
  channel = 'retail',
  customerTier = 'Standard',
  customPriceOverride,
}: PriceResolutionParams): PriceResolutionResult {
  const originalRetailPrice = product.sellingPrice;

  if (customPriceOverride !== undefined && !isNaN(customPriceOverride) && customPriceOverride >= 0) {
    return {
      unitPrice: customPriceOverride,
      originalRetailPrice,
      isWholesaleApplied: customPriceOverride < originalRetailPrice,
      pricingReason: 'custom_override',
      savingsPerUnit: Math.max(0, originalRetailPrice - customPriceOverride),
      lineTotal: customPriceOverride * quantity,
    };
  }

  const hasWholesalePrice =
    typeof product.wholesalePrice === 'number' && product.wholesalePrice > 0;
  const minWholesaleQty = product.wholesaleMinQty || 1;

  if (hasWholesalePrice) {
    const wholesalePrice = product.wholesalePrice!;

    if (channel === 'wholesale') {
      return {
        unitPrice: wholesalePrice,
        originalRetailPrice,
        isWholesaleApplied: true,
        pricingReason: 'wholesale_channel',
        savingsPerUnit: Math.max(0, originalRetailPrice - wholesalePrice),
        lineTotal: wholesalePrice * quantity,
      };
    }

    if (quantity >= minWholesaleQty && minWholesaleQty > 1) {
      return {
        unitPrice: wholesalePrice,
        originalRetailPrice,
        isWholesaleApplied: true,
        pricingReason: 'bulk_quantity_slab',
        savingsPerUnit: Math.max(0, originalRetailPrice - wholesalePrice),
        lineTotal: wholesalePrice * quantity,
      };
    }

    if (customerTier === 'Wholesale_Distributor') {
      return {
        unitPrice: wholesalePrice,
        originalRetailPrice,
        isWholesaleApplied: true,
        pricingReason: 'wholesale_customer_tier',
        savingsPerUnit: Math.max(0, originalRetailPrice - wholesalePrice),
        lineTotal: wholesalePrice * quantity,
      };
    }
  }

  return {
    unitPrice: originalRetailPrice,
    originalRetailPrice,
    isWholesaleApplied: false,
    pricingReason: 'retail_standard',
    savingsPerUnit: 0,
    lineTotal: originalRetailPrice * quantity,
  };
}
