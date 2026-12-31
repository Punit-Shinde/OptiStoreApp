import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';

import type { StockChange } from '../hooks/useStockChange';

interface ProductionModalProps {
  stockChange: StockChange;
}

/** Make a batch from a recipe */
export function ProductionModal({ stockChange }: ProductionModalProps) {
  const { t } = useAppStore();
  const { s } = useStyles();
  const {
    productionModalVisible,
    selectedProduct,
    setProductionModalVisible,
    productionBatchQty,
    setProductionBatchQty,
    handleExecuteProduction,
  } = stockChange;

  return (
    <Modal
      visible={productionModalVisible}
      title={`${t.inventory.batchSize}: ${selectedProduct?.name || ''}`}
      onClose={() => setProductionModalVisible(false)}
    >
      <Text style={[styles.modalDesc, s.textMuted]}>
        Deducts component BOM raw materials and produces finished goods into inventory.
      </Text>
      <Input
        label={t.inventory.batchSize}
        value={productionBatchQty}
        onChangeText={setProductionBatchQty}
        keyboardType="numeric"
        placeholder="10"
      />
      <Button title={t.inventory.produceBtn} variant="primary" style={s.mt12} onPress={handleExecuteProduction} />
    </Modal>
  );
}
