import { View } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Modal } from '../../../components/ui/Modal';
import { QtyStepper } from '../../../components/ui/QtyStepper';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';

import type { StockChange } from '../hooks/useStockChange';

interface AdjustStockModalProps {
  stockChange: StockChange;
}

/** Add or reduce stock by hand */
export function AdjustStockModal({ stockChange }: AdjustStockModalProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const {
    adjustModalVisible,
    selectedProduct,
    setAdjustModalVisible,
    adjustDelta,
    setAdjustDelta,
    handleExecuteAdjust,
  } = stockChange;

  return (
    <Modal
      visible={adjustModalVisible}
      title={`Change Stock: ${selectedProduct?.name || ''}`}
      onClose={() => setAdjustModalVisible(false)}
    >
      <Text style={[styles.modalDesc, s.textMuted]}>
        Current Stock: {selectedProduct?.stockQuantity} {selectedProduct?.unit || 'PCS'}
      </Text>
      <QtyStepper value={adjustDelta} onChange={setAdjustDelta} quickAdds={[10, 50, 100]} />
      <View style={styles.modalBtnRow}>
        <Button
          title="Reduce Stock"
          icon={<IconifyIcon name="lucide:minus" size={16} color={colors.text} />}
          variant="outline"
          style={s.fill}
          onPress={() => handleExecuteAdjust(false)}
        />
        <Button
          title="Add Stock"
          icon={<IconifyIcon name="lucide:plus" size={16} color={colors.onPrimary} />}
          variant="primary"
          style={s.fill}
          onPress={() => handleExecuteAdjust(true)}
        />
      </View>
    </Modal>
  );
}
