import { TouchableOpacity } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { payrollStyles as styles } from '../../../styles/screens/payroll';
import { useStyles } from '../../../styles/useStyles';

import type { SalaryPayments } from '../hooks/useSalaryPayments';

interface AdvanceModalProps {
  salaryPayments: SalaryPayments;
}

/** Pay a salary advance */
export function AdvanceModal({ salaryPayments }: AdvanceModalProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const {
    advanceModalVisible,
    selectedStaff,
    setAdvanceModalVisible,
    advanceAmountInput,
    paymentField,
    setAdvanceAmountInput,
    advanceReason,
    setAdvanceReason,
    setDeductFromTill,
    deductFromTill,
    handleDisburseAdvance,
  } = salaryPayments;

  return (
    <Modal
      visible={advanceModalVisible}
      title={`Pay Advance: ${selectedStaff?.name || ''}`}
      onClose={() => setAdvanceModalVisible(false)}
    >
      <Input
        label="Advance Amount (₹) *"
        value={advanceAmountInput}
        {...paymentField('advance', setAdvanceAmountInput)}
        keyboardType="numeric"
        placeholder="1000.00"
      />
      <Input
        label="Note"
        value={advanceReason}
        onChangeText={setAdvanceReason}
        placeholder="Example: Festival advance"
      />

      {/* Deduct from till toggle */}
      <TouchableOpacity
        style={[styles.toggleRow, s.fillElevated]}
        onPress={() => setDeductFromTill(!deductFromTill)}
        accessibilityRole="button"
      >
        <IconifyIcon name={deductFromTill ? 'lucide:check-square' : 'lucide:square'} size={18} color={colors.text} />
        <Text style={[styles.toggleText, s.text]}>Pay it from the cash drawer</Text>
      </TouchableOpacity>

      <Button title="Pay Advance" variant="primary" style={s.mt16} onPress={handleDisburseAdvance} />
    </Modal>
  );
}
