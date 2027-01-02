import { customAlert as Alert } from '../../../lib/customAlert';
import { type Product, useAppStore } from '../../../lib/store';
import { parseAmount } from '../../../lib/utils';
import { typed, useFields } from '../../../stores/useFields';

/** Adding or reducing stock by hand, and making a batch from a recipe */
export function useStockChange() {
  const { adjustStock, executeProductionRun } = useAppStore('adjustStock', 'executeProductionRun');

  const [
    { selectedProduct, adjustModalVisible, adjustDelta, productionModalVisible, productionBatchQty },
    {
      selectedProduct: setSelectedProduct,
      adjustModalVisible: setAdjustModalVisible,
      adjustDelta: setAdjustDelta,
      productionModalVisible: setProductionModalVisible,
      productionBatchQty: setProductionBatchQty,
    },
  ] = useFields(() => ({
    selectedProduct: typed<Product | null>(null),
    // Modals state
    adjustModalVisible: false,
    adjustDelta: '10',
    productionModalVisible: false,
    productionBatchQty: '10',
  }));

  const handleExecuteAdjust = async (isAdd: boolean) => {
    if (!selectedProduct) return;
    const qty = parseAmount(adjustDelta);
    if (qty <= 0) {
      Alert.alert('Wrong Quantity', 'Enter a number above 0.');
      return;
    }
    if (!isAdd && qty > selectedProduct.stockQuantity) {
      Alert.alert('Not Enough Stock', `You have only ${selectedProduct.stockQuantity} in stock.`);
      return;
    }
    const delta = isAdd ? qty : -qty;
    try {
      await adjustStock(selectedProduct.id, delta);
    } catch (err: any) {
      Alert.alert('Stock Not Updated', err?.message || 'Please try again.');
      return;
    }
    setAdjustModalVisible(false);
    setSelectedProduct(null);
  };

  const handleExecuteProduction = async () => {
    if (!selectedProduct) return;
    const batchQty = parseInt(productionBatchQty, 10) || 0;
    const result = await executeProductionRun(selectedProduct.id, batchQty);

    if (result.success) {
      Alert.alert('Items Made', result.message);
      setProductionModalVisible(false);
      setSelectedProduct(null);
    } else {
      Alert.alert('Items Not Made', result.message);
    }
  };

  return {
    selectedProduct,
    setSelectedProduct,
    adjustModalVisible,
    setAdjustModalVisible,
    adjustDelta,
    setAdjustDelta,
    productionModalVisible,
    setProductionModalVisible,
    productionBatchQty,
    setProductionBatchQty,
    handleExecuteAdjust,
    handleExecuteProduction,
  };
}

export type StockChange = ReturnType<typeof useStockChange>;
