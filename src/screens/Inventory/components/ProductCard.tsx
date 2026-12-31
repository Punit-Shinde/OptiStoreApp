import { View } from 'react-native';
import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { Text } from '../../../components/ui/Text';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';
import type { Product } from '../../../lib/store';
import type { StockList } from '../hooks/useStockList';
import type { ProductForm } from '../hooks/useProductForm';
import type { StockChange } from '../hooks/useStockChange';
import { ProductPhoto } from './ProductPhoto';
import { ProductCardActions } from './ProductCardActions';

interface ProductCardProps {
  stockList: StockList;
  productForm: ProductForm;
  stockChange: StockChange;
  product: Product;
  isLowStock: boolean;
  isExpanded: boolean;
  resolvedImageUri: string;
}

/** One product with its stock and quick actions */
export function ProductCard({
  stockList,
  productForm,
  stockChange,
  product,
  isLowStock,
  isExpanded,
  resolvedImageUri,
}: ProductCardProps) {
  const { s } = useStyles();

  return (
    <Card style={styles.productCard}>
      <View style={styles.productHeader}>
        {/* Clickable Product Thumbnail with Media Sandboxing */}
        <ProductPhoto product={product} resolvedImageUri={resolvedImageUri} />

        <View style={[s.fill, s.ml10]}>
          <Text asIs style={[styles.productName, s.text]} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={[styles.productMeta, s.textMuted]}>
            ₹{product.sellingPrice.toFixed(2)} • {product.category || 'General'}
            {product.itemType === 'manufactured' && ' • Made here'}
            {product.itemType === 'raw_material' && ' • Raw material'}
          </Text>
        </View>

        <Badge
          label={`${product.stockQuantity} ${product.unit || 'PCS'}`}
          variant={product.stockQuantity === 0 ? 'danger' : isLowStock ? 'warning' : 'neutral'}
        />
      </View>

      {isExpanded && (
        <View style={[s.fillRaised, s.rounded, s.p8, s.mb10, s.gap6]}>
          <Text style={[styles.productMeta, s.textMuted]}>
            SKU: {product.sku}
            {product.barcode ? ` • Barcode: ${product.barcode}` : ''}
            {product.hsnCode ? ` • HSN: ${product.hsnCode}` : ''}
          </Text>
          <View style={styles.priceRow}>
            <View>
              <Text style={[styles.priceLabel, s.textMuted]}>Cost</Text>
              <Text style={[styles.priceVal, s.text]}>₹{product.costPrice.toFixed(2)}</Text>
            </View>
            <View>
              <Text style={[styles.priceLabel, s.textMuted]}>Price</Text>
              <Text style={[styles.priceVal, s.text]}>₹{product.sellingPrice.toFixed(2)}</Text>
            </View>
            {product.wholesalePrice !== undefined && product.wholesalePrice !== null ? (
              <View>
                <Text style={[styles.priceLabel, s.textMuted]}>Wholesale</Text>
                <Text style={[styles.priceVal, s.textSuccess]}>₹{product.wholesalePrice.toFixed(2)}</Text>
              </View>
            ) : null}
          </View>
        </View>
      )}

      {/* Quick Card Actions */}
      <ProductCardActions
        stockList={stockList}
        productForm={productForm}
        stockChange={stockChange}
        product={product}
        isExpanded={isExpanded}
      />
    </Card>
  );
}
