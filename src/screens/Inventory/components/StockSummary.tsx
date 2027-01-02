import { View } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { StatCard } from '../../../components/ui/StatCard';
import { useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';

import type { StockList } from '../hooks/useStockList';

interface StockSummaryProps {
  stockList: StockList;
}

/** Total stock and what it cost */
export function StockSummary({ stockList }: StockSummaryProps) {
  const { products, colors } = useAppStore('products', 'colors');
  const { totalStockUnits, totalCostValuation } = stockList;

  return (
    <View style={styles.metricsRow}>
      <StatCard
        title="Total Stock"
        value={`${Number(totalStockUnits.toFixed(2))} pcs`}
        subtitle={`${products.length} products`}
        icon={<IconifyIcon name="lucide:box" size={18} color={colors.textSecondary} />}
      />
      <StatCard
        title="Stock Value"
        value={`₹${Math.round(totalCostValuation).toLocaleString('en-IN')}`}
        subtitle="At cost price"
        icon={<IconifyIcon name="lucide:indian-rupee" size={18} color={colors.textSecondary} />}
      />
    </View>
  );
}
