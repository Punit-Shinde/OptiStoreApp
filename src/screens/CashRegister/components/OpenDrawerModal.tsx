import { Modal } from '../../../components/ui/Modal';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { useStyles } from '../../../styles/useStyles';
import type { CashEntries } from '../hooks/useCashEntries';

interface OpenDrawerModalProps {
  cashEntries: CashEntries;
}

/** Starts the drawer with the cash already in it */
export function OpenDrawerModal({ cashEntries }: OpenDrawerModalProps) {
  const { s } = useStyles();
  const {
    openShiftModalVisible,
    setOpenShiftModalVisible,
    openingFloatInput,
    field,
    setOpeningFloatInput,
    handleOpenShift,
  } = cashEntries;

  return (
    <Modal visible={openShiftModalVisible} title="Open Cash Drawer" onClose={() => setOpenShiftModalVisible(false)}>
      <Input
        label="Cash in the drawer now (₹) *"
        value={openingFloatInput}
        {...field('float', setOpeningFloatInput)}
        keyboardType="numeric"
        placeholder="2000"
      />
      <Button title="Open Drawer" variant="primary" style={s.mt12} onPress={handleOpenShift} />
    </Modal>
  );
}
