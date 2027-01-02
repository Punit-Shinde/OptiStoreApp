import { View, TouchableOpacity } from 'react-native';
import { Card } from '../../../components/ui/Card';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { tourRef } from '../../../lib/tourTargets';
import { HIT_SLOP } from '../../../styles/global';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import type { CustomerPicker } from '../hooks/useCustomerPicker';

interface CustomerCardProps {
  bill: Bill;
  customerPicker: CustomerPicker;
}

/** Who the bill is for */
export function CustomerCard({ bill, customerPicker }: CustomerCardProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { selectedCustomer, setSelectedCustomer } = bill;
  const { setCustomerModalVisible } = customerPicker;

  return (
    <Card ref={tourRef('billing.customer')}>
      <View style={[s.row, s.gap8]}>
        <View style={s.iconCircleSm}>
          <IconifyIcon name="lucide:user" size={16} color={selectedCustomer ? colors.primary : colors.textSecondary} />
        </View>
        <View style={s.fill}>
          <Text asIs style={[styles.customerActiveName, s.text]} numberOfLines={1}>
            {selectedCustomer ? selectedCustomer.name : 'Walk-in Customer'}
          </Text>
          {selectedCustomer ? (
            <Text style={[styles.customerActiveSub, s.textMuted]} numberOfLines={1}>
              {selectedCustomer.phone || 'No phone'} • Due: ₹{(selectedCustomer.currentBalance || 0).toFixed(2)}
            </Text>
          ) : (
            <Text style={[styles.customerActiveSub, s.textMuted]}>Tap Select Khata for udhar or a GST bill</Text>
          )}
        </View>
        <TouchableOpacity
          style={[s.pill, s.fillButton]}
          onPress={() => setCustomerModalVisible(true)}
          accessibilityRole="button"
        >
          <Text style={[s.pillText, s.textPrimary]}>{selectedCustomer ? 'Change' : 'Select Khata'}</Text>
        </TouchableOpacity>
        {selectedCustomer && (
          <TouchableOpacity
            onPress={() => setSelectedCustomer(null)}
            hitSlop={HIT_SLOP}
            style={styles.customerClearIconBtn}
            accessibilityLabel="Clear customer"
            accessibilityRole="button"
          >
            <IconifyIcon name="lucide:x" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
    </Card>
  );
}
