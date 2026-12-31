import { View, TouchableOpacity, Image } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { getAbsoluteMediaPath } from '../../../lib/mediaEngine';
import { useAppStore } from '../../../lib/store';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import type { ProductSearch } from '../hooks/useProductSearch';

interface SearchResultsProps {
  bill: Bill;
  productSearch: ProductSearch;
}

/** Products that match the search */
export function SearchResults({ bill, productSearch }: SearchResultsProps) {
  const { colors } = useAppStore();
  const { s } = useStyles();
  const { addToCart } = bill;
  const { filteredProducts, searchQuery, setSearchQuery } = productSearch;

  if (searchQuery.trim() && filteredProducts.length === 0) {
    return (
      <View style={[styles.searchMatchesCard, s.fillSurface, s.line]} accessibilityLiveRegion="polite">
        <Text style={s.emptyLine}>No product matches "{searchQuery.trim()}".</Text>
      </View>
    );
  }

  return (
    filteredProducts.length > 0 && (
      <View style={[styles.searchMatchesCard, s.fillSurface, s.line]}>
        <View style={[s.row, s.mb8]}>
          <Text style={[styles.sectionHeading, s.textMuted, s.mb0, s.fill]}>
            Search Results ({filteredProducts.length})
          </Text>
          {filteredProducts.length > 6 && <Text style={[s.size12, s.textMuted]}>Showing top 6</Text>}
        </View>
        {filteredProducts.slice(0, 6).map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.searchResultRow, s.lineBottom]}
            onPress={() => {
              addToCart(item);
              setSearchQuery('');
            }}
          >
            <View style={[styles.searchItemImgBox, s.fillRaisedStrong, s.line]}>
              {item.imageUrl ? (
                <Image source={{ uri: getAbsoluteMediaPath(item.imageUrl) }} style={styles.searchItemImg} />
              ) : (
                <IconifyIcon name="lucide:package" size={16} color={colors.textSecondary} />
              )}
            </View>
            <View style={s.fill}>
              <Text style={[styles.searchItemName, s.text]}>{item.name}</Text>
              <Text style={[styles.searchItemMeta, s.textMuted]}>
                Stock: {item.stockQuantity} {item.unit || 'pcs'}
              </Text>
            </View>
            <Text style={[styles.searchItemPrice, s.text]}>₹{item.sellingPrice.toFixed(2)}</Text>
            <View style={[styles.addBadge, s.fillPrimary]}>
              <Text style={[styles.addBadgeText, s.textOnPrimary]}>+ Add</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    )
  );
}
