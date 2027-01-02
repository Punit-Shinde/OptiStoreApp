import { Modal } from '../../../components/ui/Modal';
import { Input } from '../../../components/ui/Input';
import { Text } from '../../../components/ui/Text';
import { cashRegisterStyles as styles } from '../../../styles/screens/cashRegister';
import { View, TouchableOpacity } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { useStyles } from '../../../styles/useStyles';
import type { CashEntries } from '../hooks/useCashEntries';

interface CashOutModalProps {
  cashEntries: CashEntries;
}

/** Takes cash out for an expense or the owner */
export function CashOutModal({ cashEntries }: CashOutModalProps) {
  const { s } = useStyles();
  const {
    cashOutModalVisible,
    setCashOutModalVisible,
    cashOutAmount,
    field,
    setCashOutAmount,
    cashOutCategory,
    setCashOutCategory,
    cashOutNotes,
    setCashOutNotes,
    handleAddCashOut,
  } = cashEntries;

  return (
    <Modal visible={cashOutModalVisible} title="Take Out Cash" onClose={() => setCashOutModalVisible(false)}>
      <Input
        label="Amount (₹) *"
        value={cashOutAmount}
        {...field('cashOut', setCashOutAmount)}
        keyboardType="numeric"
        placeholder="200.00"
      />

      <Text style={[styles.formLabel, s.text]}>What is it for?</Text>
      <View style={styles.categoryPills}>
        <TouchableOpacity
          style={[styles.catChip, cashOutCategory === 'EXPENSE' && s.fillSelected, s.line]}
          onPress={() => setCashOutCategory('EXPENSE')}
          accessibilityRole="button"
          accessibilityState={{ selected: cashOutCategory === 'EXPENSE' }}
        >
          <Text style={[s.size12, s.weight700, cashOutCategory === 'EXPENSE' ? s.textSelected : s.text]}>
            Store expense (tea, fuel, supplies)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.catChip, cashOutCategory === 'CASH_FLOAT' && s.fillSelected, s.line]}
          onPress={() => setCashOutCategory('CASH_FLOAT')}
          accessibilityRole="button"
          accessibilityState={{ selected: cashOutCategory === 'CASH_FLOAT' }}
        >
          <Text style={[s.size12, s.weight700, cashOutCategory === 'CASH_FLOAT' ? s.textSelected : s.text]}>
            Owner took it, or put in the bank
          </Text>
        </TouchableOpacity>
      </View>

      <Input label="Note" value={cashOutNotes} onChangeText={setCashOutNotes} placeholder="Example: Tea and snacks" />
      <Button title="Save" variant="primary" style={s.mt12} onPress={handleAddCashOut} />
    </Modal>
  );
}
