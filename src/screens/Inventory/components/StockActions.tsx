import { View, TouchableOpacity } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { TextInput } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { tourRef } from '../../../lib/tourTargets';
import { HIT_SLOP } from '../../../styles/global';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';

import type { StockList } from '../hooks/useStockList';
import type { ProductForm } from '../hooks/useProductForm';
import type { StockChange } from '../hooks/useStockChange';
import type { BillScan } from '../hooks/useBillScan';

interface StockActionsProps {
  stockList: StockList;
  productForm: ProductForm;
  stockChange: StockChange;
  billScan: BillScan;
}

/** Search, scan a bill, add a product or make a batch */
export function StockActions({ stockList, productForm, stockChange, billScan }: StockActionsProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { searchQuery, setSearchQuery, manufacturedProducts } = stockList;
  const { openAddModal } = productForm;
  const { setSelectedProduct, setProductionModalVisible } = stockChange;
  const { handleTriggerScan } = billScan;

  return (
    <View style={styles.actionHeader}>
      <View ref={tourRef('stock.search')} collapsable={false} style={[styles.searchBar, s.fillCard, s.lineInput]}>
        <IconifyIcon name="lucide:search" size={17} color={colors.textTertiary} />
        <TextInput
          placeholder="Search name, code or barcode..."
          placeholderTextColor={colors.textTertiary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={[styles.searchInput, s.text]}
        />
        {searchQuery ? (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <IconifyIcon name="lucide:x" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.buttonRow}>
        <Button
          ref={tourRef('stock.scan')}
          title="Scan Supplier Bill"
          icon={<IconifyIcon name="lucide:scan-line" size={15} color={colors.text} />}
          variant="outline"
          size="sm"
          onPress={handleTriggerScan}
        />
        <Button
          ref={tourRef('stock.add')}
          title="Add Product"
          icon={<IconifyIcon name="lucide:plus" size={15} color={colors.onPrimary} />}
          variant="primary"
          size="sm"
          onPress={openAddModal}
        />
        {manufacturedProducts.length > 0 && (
          <Button
            title="Make Items"
            icon={<IconifyIcon name="lucide:sparkles" size={14} color={colors.text} />}
            variant="secondary"
            size="sm"
            onPress={() => {
              setSelectedProduct(manufacturedProducts[0]);
              setProductionModalVisible(true);
            }}
          />
        )}
      </View>
    </View>
  );
}
