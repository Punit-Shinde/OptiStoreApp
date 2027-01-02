import { View, TouchableOpacity, Image } from 'react-native';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Card } from '../../../components/ui/Card';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { getAbsoluteMediaPath } from '../../../lib/mediaEngine';
import { isMadeToOrder } from '../../../lib/sellable';
import { useAppStore } from '../../../lib/store';
import { tourRef } from '../../../lib/tourTargets';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import type { ProductSearch } from '../hooks/useProductSearch';

interface QuickItemsProps {
  bill: Bill;
  productSearch: ProductSearch;
  onAddProduct: () => void;
}

/** Items that sold the most lately, to add with one tap */
export function QuickItems({ bill, productSearch, onAddProduct }: QuickItemsProps) {
  const { t, colors, businessConfig, products } = useAppStore('t', 'colors', 'businessConfig', 'products');
  const { s } = useStyles();
  const { addToCart } = bill;
  const { fastMovingItems } = productSearch;

  if (products.length === 0)
    return (
      <Card ref={tourRef('billing.quick')}>
        <EmptyState
          icon="lucide:box"
          illustration="inventory"
          title="No products yet"
          description="Products you add to Stock show here, ready to sell with one tap."
          actionLabel="Add your first product"
          onAction={onAddProduct}
        />
      </Card>
    );

  return (
    <Card ref={tourRef('billing.quick')}>
      <View style={styles.fastMovingHeaderRow}>
        <Text style={[styles.sectionHeading, s.textMuted, s.mb0]}>{t.pos.quickAdd}</Text>
        <Text style={[styles.fastMovingSubText, s.textMuted]}>{t.pos.quickAddHint}</Text>
      </View>

      <View style={styles.fastMovingGrid}>
        {fastMovingItems.map((item) => {
          const isLowStock = !isMadeToOrder(item, businessConfig) && item.stockQuantity <= item.reorderLevel;

          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.fastMovingCard, s.fillRaised]}
              onPress={() => addToCart(item)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={styles.fastMovingTopRow}>
                <View style={[styles.fastMovingImgBox, s.fillRaisedStrong]}>
                  {item.imageUrl ? (
                    <Image source={{ uri: getAbsoluteMediaPath(item.imageUrl) }} style={styles.fastMovingImg} />
                  ) : (
                    <IconifyIcon name="lucide:package" size={18} color={colors.textSecondary} />
                  )}
                </View>
                <View style={[s.fill, s.ml8]}>
                  <Text asIs style={[styles.fastMovingItemName, s.text]} numberOfLines={2}>
                    {item.name}
                  </Text>
                </View>
              </View>

              <View style={styles.fastMovingBottomRow}>
                <Text style={[styles.fastMovingPrice, s.text]}>₹{item.sellingPrice.toFixed(2)}</Text>

                {isLowStock && (
                  <View style={styles.lowStockBadgeRow}>
                    <View style={[styles.amberDot, s.fillWarning]} />
                    <Text style={[styles.lowStockText, s.textWarning]}>Low ({item.stockQuantity})</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </Card>
  );
}
