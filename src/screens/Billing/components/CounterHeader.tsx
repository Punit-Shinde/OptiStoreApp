import { View, TouchableOpacity } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { TextInput } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { tourRef } from '../../../lib/tourTargets';
import { HIT_SLOP } from '../../../styles/global';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { ProductSearch } from '../hooks/useProductSearch';

interface CounterHeaderProps {
  productSearch: ProductSearch;
}

/** Product search and barcode camera */
export function CounterHeader({ productSearch }: CounterHeaderProps) {
  const { colors, t } = useAppStore('colors', 't');
  const { s } = useStyles();
  const { searchQuery, setSearchQuery, handleOpenBarcodeScanner } = productSearch;

  return (
    <View style={[styles.headerContainer, s.fillCanvas]}>
      <View
        ref={tourRef('billing.search')}
        collapsable={false}
        style={[styles.searchBarWrapper, s.fillCard, s.lineInput]}
      >
        <IconifyIcon name="lucide:search" size={17} color={colors.textSecondary} />
        <TextInput
          placeholder={t.pos.searchPlaceholder}
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={[styles.searchInput, s.text]}
          autoCapitalize="none"
        />
        {searchQuery ? (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            style={styles.searchClearBtn}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <IconifyIcon name="lucide:x" size={15} color={colors.textSecondary} />
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          style={[styles.cameraTriggerBtn, s.line]}
          hitSlop={HIT_SLOP}
          onPress={handleOpenBarcodeScanner}
          activeOpacity={0.7}
          accessibilityLabel="Scan product barcode"
          accessibilityRole="button"
        >
          <IconifyIcon name="lucide:scan-barcode" size={18} color={colors.text} />
        </TouchableOpacity>
      </View>
    </View>
  );
}
