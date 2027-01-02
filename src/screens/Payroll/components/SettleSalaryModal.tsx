import { View, TouchableOpacity } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Text } from '../../../components/ui/Text';
import { formatPaise } from '../../../lib/utils';
import { payrollStyles as styles } from '../../../styles/screens/payroll';
import { useStyles } from '../../../styles/useStyles';

import type { StaffRoster } from '../hooks/useStaffRoster';
import type { SalaryPayments } from '../hooks/useSalaryPayments';

interface SettleSalaryModalProps {
  staffRoster: StaffRoster;
  salaryPayments: SalaryPayments;
}

/** Pay what is due for the month */
export function SettleSalaryModal({ staffRoster, salaryPayments }: SettleSalaryModalProps) {
  const { s } = useStyles();
  const { monthName } = staffRoster;
  const {
    settleModalVisible,
    selectedStaff,
    setSettleModalVisible,
    settleAmountInput,
    paymentField,
    setSettleAmountInput,
    settlePaymentMode,
    setSettlePaymentMode,
    handleDisburseSettlement,
  } = salaryPayments;

  return (
    <Modal
      visible={settleModalVisible}
      title={`Pay Salary: ${selectedStaff?.name || ''}`}
      onClose={() => setSettleModalVisible(false)}
    >
      <View style={[styles.settleSummaryCard, s.fillSurface, s.line]}>
        <View style={styles.settleSummaryRow}>
          <Text style={[styles.settleSummaryLabel, s.textMuted]}>Month:</Text>
          <Text style={[styles.settleSummaryVal, s.text]}>{monthName}</Text>
        </View>
        <View style={styles.settleSummaryRow}>
          <Text style={[styles.settleSummaryLabel, s.textMuted]}>Salary earned:</Text>
          <Text style={[styles.settleSummaryVal, s.text]}>
            {selectedStaff ? formatPaise(selectedStaff.accruedWagesPaise) : '₹0.00'}
          </Text>
        </View>
        <View style={styles.settleSummaryRow}>
          <Text style={[styles.settleSummaryLabel, s.textMuted]}>Advance already paid:</Text>
          <Text style={[styles.settleSummaryVal, s.textMuted]}>
            -{selectedStaff ? formatPaise(selectedStaff.totalAdvancesPaise) : '₹0.00'}
          </Text>
        </View>
        <View style={[styles.settleSummaryDivider, s.fillBorder]} />
        <View style={styles.settleSummaryRow}>
          <Text style={[styles.settleSummaryLabel, s.text, s.weight800]}>Left to pay:</Text>
          <Text style={[styles.settleSummaryVal, s.textSuccess, s.weight800, s.size16]}>
            {selectedStaff ? formatPaise(Math.max(0, selectedStaff.netPayablePaise)) : '₹0.00'}
          </Text>
        </View>
      </View>

      <Input
        label="Amount to Pay (₹) *"
        value={settleAmountInput}
        {...paymentField('settle', setSettleAmountInput)}
        keyboardType="numeric"
        placeholder="Enter the amount"
      />

      <Text style={[styles.formLabel, s.text]}>Paid From</Text>
      <View style={styles.typeRow}>
        {(['CASH', 'UPI', 'BANK'] as const).map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.typeChip, settlePaymentMode === m && s.fillSelected, s.line]}
            onPress={() => setSettlePaymentMode(m)}
            accessibilityRole="button"
            accessibilityState={{ selected: settlePaymentMode === m }}
          >
            <Text style={[s.size12, s.weight700, settlePaymentMode === m ? s.textSelected : s.text]}>
              {m === 'CASH' ? 'Cash drawer' : m === 'UPI' ? 'Store UPI' : 'Bank'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Button title="Save Salary Payment" variant="primary" style={s.mt16} onPress={handleDisburseSettlement} />
    </Modal>
  );
}
