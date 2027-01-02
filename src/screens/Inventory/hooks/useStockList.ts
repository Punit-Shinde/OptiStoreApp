import { useMemo } from 'react';
import { useAppStore } from '../../../lib/store';
import { type InventorySegment } from '../types';
import { typed, useFields } from '../../../stores/useFields';

/** The product list with its tabs, search and stock totals */
export function useStockList() {
  const { products, featureFlags, businessConfig } = useAppStore('products', 'featureFlags', 'businessConfig');

  const [
    { activeSegment, searchQuery, expandedProductId },
    { activeSegment: setActiveSegment, searchQuery: setSearchQuery, expandedProductId: setExpandedProductId },
  ] = useFields(() => ({
    activeSegment: typed<InventorySegment>('all'),
    searchQuery: '',
    expandedProductId: typed<string | null>(null),
  }));

  // Valuation metrics
  const totalStockUnits = products.reduce((sum, p) => sum + p.stockQuantity, 0);
  const totalCostValuation = products.reduce((sum, p) => sum + p.costPrice * p.stockQuantity, 0);
  const lowStockCount = products.filter((p) => p.stockQuantity <= p.reorderLevel).length;

  const manufacturedProducts = products.filter((p) => p.itemType === 'manufactured');

  // Filter products by active segment and search query
  const filteredProducts = products.filter((p) => {
    const searchLower = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !searchLower ||
      p.name.toLowerCase().includes(searchLower) ||
      p.sku.toLowerCase().includes(searchLower) ||
      (p.category && p.category.toLowerCase().includes(searchLower)) ||
      (p.barcode && p.barcode.toLowerCase().includes(searchLower)) ||
      (p.hsnCode && p.hsnCode.toLowerCase().includes(searchLower));

    if (!matchesSearch) return false;

    if (activeSegment === 'low') {
      return p.stockQuantity <= p.reorderLevel;
    }
    if (activeSegment === 'raw') {
      return p.itemType === 'raw_material';
    }
    if (activeSegment === 'assemblies') {
      return p.itemType === 'manufactured';
    }
    return true;
  });

  // Available subpage segments
  const availableSegments: InventorySegment[] = useMemo(() => {
    const segs: InventorySegment[] = ['all', 'low'];
    // Only show Raw Materials and Assemblies tabs when BOM module is enabled
    if (featureFlags.enableInventoryBOM) {
      segs.push('raw');
      if (businessConfig.showBOMBuilder || businessConfig.allowManufacturedItems || manufacturedProducts.length > 0) {
        segs.push('assemblies');
      }
    }
    return segs;
  }, [
    businessConfig.showBOMBuilder,
    businessConfig.allowManufacturedItems,
    manufacturedProducts.length,
    featureFlags.enableInventoryBOM,
  ]);

  return {
    activeSegment,
    setActiveSegment,
    searchQuery,
    setSearchQuery,
    expandedProductId,
    setExpandedProductId,
    totalStockUnits,
    totalCostValuation,
    lowStockCount,
    manufacturedProducts,
    filteredProducts,
    availableSegments,
  };
}

export type StockList = ReturnType<typeof useStockList>;
