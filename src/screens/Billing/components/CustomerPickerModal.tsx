import { View, TouchableOpacity } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Modal } from '../../../components/ui/Modal';
import { TextInput, Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import type { CustomerPicker } from '../hooks/useCustomerPicker';

interface CustomerPickerModalProps {
  bill: Bill;
  customerPicker: CustomerPicker;
}

/** Pick a customer or khata account */
export function CustomerPickerModal({ bill, customerPicker }: CustomerPickerModalProps) {
  const { colors } = useAppStore();
  const { s } = useStyles();
  const { setSelectedCustomer } = bill;
  const {
    customerModalVisible,
    setCustomerModalVisible,
    customerSearchQuery,
    setCustomerSearchQuery,
    filteredCustomers,
  } = customerPicker;

  return (
    <Modal
      visible={customerModalVisible}
      title="Select Customer / Khata Account"
      onClose={() => setCustomerModalVisible(false)}
    >
      <View style={styles.modalBody}>
        <View style={[styles.modalSearchBox, s.fillSurface, s.line]}>
          <IconifyIcon name="lucide:search" size={16} color={colors.textSecondary} />
          <TextInput
            placeholder="Search by customer name or phone..."
            placeholderTextColor={colors.textSecondary}
            value={customerSearchQuery}
            onChangeText={setCustomerSearchQuery}
            style={[styles.modalSearchInput, s.text]}
          />
        </View>

        <View>
          {filteredCustomers.length === 0 && (
            <Text style={s.emptyLine}>
              {customerSearchQuery.trim() ? 'No customer matches.' : 'Add customers in Khata first.'}
            </Text>
          )}
          {filteredCustomers.map((cust) => {
            const hasDebt = (cust.currentBalance || 0) > 0;

            return (
              <TouchableOpacity
                key={cust.id}
                style={[styles.customerModalRow, s.lineBottom]}
                onPress={() => {
                  setSelectedCustomer(cust);
                  setCustomerModalVisible(false);
                }}
              >
                <View style={s.fill}>
                  <Text style={[styles.custModalName, s.text]}>{cust.name}</Text>
                  <Text style={[styles.custModalPhone, s.textMuted]}>
                    {cust.phone || 'No phone'} • {cust.tier || 'Standard'}
                  </Text>
                </View>

                {hasDebt ? (
                  <View style={[styles.debtBadge, s.softWarning, s.lineWarning]}>
                    <Text style={[styles.debtBadgeText, s.textWarning]}>
                      Due: ₹{(cust.currentBalance || 0).toFixed(2)}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.debtBadgeText, s.textMuted]}>Due: ₹0.00</Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}
