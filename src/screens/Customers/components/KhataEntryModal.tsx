import { Modal } from '../../../components/ui/Modal';
import { Input } from '../../../components/ui/Input';
import { Text } from '../../../components/ui/Text';
import { customersStyles as styles } from '../../../styles/screens/customers';
import { View, TouchableOpacity } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { useStyles } from '../../../styles/useStyles';
import type { KhataEntry } from '../hooks/useKhataEntry';

interface KhataEntryModalProps {
  khataEntry: KhataEntry;
}

/** A payment received, or udhar given */
export function KhataEntryModal({ khataEntry }: KhataEntryModalProps) {
  const { s } = useStyles();
  const {
    paymentModalVisible,
    khataAction,
    selectedContactForPay,
    setPaymentModalVisible,
    paymentAmount,
    paymentField,
    setPaymentAmount,
    paymentMode,
    setPaymentMode,
    paymentNotes,
    setPaymentNotes,
    handleRecordPayment,
  } = khataEntry;

  return (
    <Modal
      visible={paymentModalVisible}
      title={`${khataAction === 'CREDIT' ? 'Give Udhar' : 'Got Payment'}: ${selectedContactForPay?.name || ''}`}
      onClose={() => setPaymentModalVisible(false)}
    >
      <Input
        label={khataAction === 'CREDIT' ? 'Udhar Amount (₹) *' : 'Amount Received (₹) *'}
        value={paymentAmount}
        {...paymentField('amount', setPaymentAmount)}
        keyboardType="numeric"
        placeholder="500.00"
      />

      {khataAction === 'PAYMENT' && (
        <>
          <Text style={[styles.formLabel, s.text]}>Paid By</Text>
          <View style={styles.tierRow}>
            {(['UPI', 'CASH', 'BANK'] as const).map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.tierChip, paymentMode === m ? s.fillSelected : s.fillButton, s.border1]}
                onPress={() => setPaymentMode(m)}
                accessibilityRole="button"
                accessibilityState={{ selected: paymentMode === m }}
              >
                <Text style={[paymentMode === m ? s.textSelected : s.text, s.size12, s.weight700]}>
                  {m === 'UPI' ? 'Store UPI' : m === 'CASH' ? 'Cash' : 'Bank'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Input
        label="Note"
        value={paymentNotes}
        onChangeText={setPaymentNotes}
        placeholder={khataAction === 'CREDIT' ? 'Example: Goods taken on udhar' : 'Example: Paid for old bills'}
      />

      <Button
        title={khataAction === 'CREDIT' ? 'Save Udhar' : 'Save Payment'}
        variant="primary"
        style={s.mt14}
        onPress={handleRecordPayment}
      />
    </Modal>
  );
}
