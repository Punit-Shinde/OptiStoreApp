import { Tabs } from '../../../components/ui/Tabs';
import { useAppStore } from '../../../lib/store';
import { tourRef } from '../../../lib/tourTargets';

import type { StockList } from '../hooks/useStockList';

interface StockTabsProps {
  stockList: StockList;
}

/** All, low stock, raw materials and assemblies */
export function StockTabs({ stockList }: StockTabsProps) {
  const { t, products } = useAppStore('t', 'products');
  const { availableSegments, lowStockCount, manufacturedProducts, activeSegment, setActiveSegment } = stockList;

  return (
    <Tabs
      ref={tourRef('stock.tabs')}
      options={availableSegments.map(
        (segment) =>
          ({
            all: { value: 'all' as const, label: `${t.inventory.allStock} (${products.length})` },
            low: {
              value: 'low' as const,
              label: `${t.inventory.lowStock} (${lowStockCount})`,
              icon: lowStockCount > 0 ? ('lucide:alert-triangle' as const) : undefined,
              iconTone: 'danger' as const,
            },
            raw: {
              value: 'raw' as const,
              label: `${t.inventory.rawMaterials} (${products.filter((p) => p.itemType === 'raw_material').length})`,
            },
            assemblies: {
              value: 'assemblies' as const,
              label: `${t.inventory.assemblies} (${manufacturedProducts.length})`,
            },
          })[segment],
      )}
      value={activeSegment}
      onChange={setActiveSegment}
    />
  );
}
