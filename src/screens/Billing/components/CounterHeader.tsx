import { View, TouchableOpacity } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { TextInput, Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { HIT_SLOP } from '../../../styles/global';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import type { ProductSearch } from '../hooks/useProductSearch';

interface CounterHeaderProps {
  bill: Bill;
  productSearch: ProductSearch;
}

/** Product search, barcode camera and the retail / wholesale switch */
export function CounterHeader({ bill, productSearch }: CounterHeaderProps) {
  const { colors, t, businessConfig } = useAppStore();
  const { s } = useStyles();
  const { channel, setChannel } = bill;
  const { searchQuery, setSearchQuery, handleOpenBarcodeScanner } = productSearch;

  return (
    <View style={[styles.headerContainer, s.fillSurface, s.lineBottom]}>
      <View style={[styles.searchBarWrapper, s.fillRaised, s.line]}>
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
        >
          <IconifyIcon name="lucide:scan-barcode" size={18} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Optional Retail / Wholesale POS Channel Toggle */}
      {businessConfig.showPOSChannelToggle && (
        <View style={styles.channelSegmentRow}>
          <TouchableOpacity
            style={[styles.channelBtn, channel === 'retail' ? s.fillSelected : [s.fillNone, s.line, s.border1]]}
            onPress={() => setChannel('retail')}
          >
            <Text style={[styles.channelBtnText, channel === 'retail' ? s.textSelected : s.text]}>Retail</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.channelBtn, channel === 'wholesale' ? s.fillSelected : [s.fillNone, s.line, s.border1]]}
            onPress={() => setChannel('wholesale')}
          >
            <Text style={[styles.channelBtnText, channel === 'wholesale' ? s.textSelected : s.text]}>Wholesale</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
