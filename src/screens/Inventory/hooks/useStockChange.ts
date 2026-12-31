import { useState } from 'react';
import { customAlert as Alert } from '../../../lib/customAlert';
import { type Product, useAppStore } from '../../../lib/store';

/** Adding or reducing stock by hand, and making a batch from a recipe */
export function useStockChange() {
  const { adjustStock, executeProductionRun } = useAppStore();

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Modals state
  const [adjustModalVisible, setAdjustModalVisible] = useState(false);
  const [adjustDelta, setAdjustDelta] = useState('10');

  const [productionModalVisible, setProductionModalVisible] = useState(false);
  const [productionBatchQty, setProductionBatchQty] = useState('10');

  const handleExecuteAdjust = async (isAdd: boolean) => {
    if (!selectedProduct) return;
    const qty = parseInt(adjustDelta, 10) || 0;
    if (qty <= 0) {
      Alert.alert('Invalid Quantity', 'Please enter a positive adjustment quantity.');
      return;
    }
    const delta = isAdd ? qty : -qty;
    await adjustStock(selectedProduct.id, delta);
    setAdjustModalVisible(false);
    setSelectedProduct(null);
  };

  const handleExecuteProduction = async () => {
    if (!selectedProduct) return;
    const batchQty = parseInt(productionBatchQty, 10) || 0;
    const result = await executeProductionRun(selectedProduct.id, batchQty);

    if (result.success) {
      Alert.alert('Production Run Successful', result.message);
      setProductionModalVisible(false);
      setSelectedProduct(null);
    } else {
      Alert.alert('Production Run Failed', result.message);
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
