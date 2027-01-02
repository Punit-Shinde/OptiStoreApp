import { Modal } from '../../../components/ui/Modal';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { useStyles } from '../../../styles/useStyles';
import type { CashEntries } from '../hooks/useCashEntries';

interface CashInModalProps {
  cashEntries: CashEntries;
}

/** Adds cash to the drawer */
export function CashInModal({ cashEntries }: CashInModalProps) {
  const { s } = useStyles();
  const {
    cashInModalVisible,
    setCashInModalVisible,
    cashInAmount,
    field,
    setCashInAmount,
    cashInNotes,
    setCashInNotes,
    handleAddCashIn,
  } = cashEntries;

  return (
    <Modal visible={cashInModalVisible} title="Add Cash to Drawer" onClose={() => setCashInModalVisible(false)}>
      <Input
        label="Amount to Add (₹) *"
        value={cashInAmount}
        {...field('cashIn', setCashInAmount)}
        keyboardType="numeric"
        placeholder="500.00"
      />
      <Input
        label="Note"
        value={cashInNotes}
        onChangeText={setCashInNotes}
        placeholder="Example: Brought change from the bank"
      />
      <Button title="Add Cash" variant="primary" style={s.mt12} onPress={handleAddCashIn} />
    </Modal>
  );
}
