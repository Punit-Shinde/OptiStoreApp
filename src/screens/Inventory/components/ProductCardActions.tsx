import { View, TouchableOpacity } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';
import type { Product } from '../../../lib/store';
import type { StockList } from '../hooks/useStockList';
import type { ProductForm } from '../hooks/useProductForm';
import type { StockChange } from '../hooks/useStockChange';

interface ProductCardActionsProps {
  stockList: StockList;
  productForm: ProductForm;
  stockChange: StockChange;
  product: Product;
  isExpanded: boolean;
}

/** Adjust, produce, details and edit */
export function ProductCardActions({
  stockList,
  productForm,
  stockChange,
  product,
  isExpanded,
}: ProductCardActionsProps) {
  const { colors, t } = useAppStore('colors', 't');
  const { s } = useStyles();
  const { setExpandedProductId } = stockList;
  const { openEditModal } = productForm;
  const {
    setSelectedProduct,
    setAdjustDelta,
    setAdjustModalVisible,
    setProductionBatchQty,
    setProductionModalVisible,
  } = stockChange;

  return (
    <View style={[styles.cardActions, s.lineTop]}>
      <TouchableOpacity
        style={styles.cardActionBtn}
        onPress={() => {
          setSelectedProduct(product);
          setAdjustDelta('10');
          setAdjustModalVisible(true);
        }}
        accessibilityRole="button"
      >
        <IconifyIcon name="lucide:sliders-horizontal" size={14} color={colors.primary} />
        <Text style={[styles.cardActionText, s.textPrimary]}>Change</Text>
      </TouchableOpacity>

      {product.itemType === 'manufactured' && (
        <TouchableOpacity
          style={styles.cardActionBtn}
          onPress={() => {
            setSelectedProduct(product);
            setProductionBatchQty('10');
            setProductionModalVisible(true);
          }}
          accessibilityRole="button"
        >
          <IconifyIcon name="lucide:sparkles" size={14} color={colors.success} />
          <Text style={[styles.cardActionText, s.textSuccess]}>{t.inventory.produceBtn}</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={styles.cardActionBtn}
        onPress={() => setExpandedProductId(isExpanded ? null : product.id)}
        accessibilityState={{ expanded: isExpanded }}
        accessibilityRole="button"
      >
        <IconifyIcon
          name={isExpanded ? 'lucide:chevron-up' : 'lucide:chevron-down'}
          size={14}
          color={colors.textSecondary}
        />
        <Text style={[styles.cardActionText, s.textMuted]}>{isExpanded ? 'Less' : 'Details'}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.cardActionBtn} onPress={() => openEditModal(product)} accessibilityRole="button">
        <IconifyIcon name="lucide:edit-3" size={14} color={colors.textSecondary} />
        <Text style={[styles.cardActionText, s.textMuted]}>Edit</Text>
      </TouchableOpacity>
    </View>
  );
}
