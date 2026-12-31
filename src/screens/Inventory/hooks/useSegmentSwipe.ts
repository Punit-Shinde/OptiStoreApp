import { useMemo } from 'react';
import { PanResponder } from 'react-native';
import type { StockList } from './useStockList';
import type { ProductForm } from './useProductForm';
import type { StockChange } from './useStockChange';
import type { BillScan } from './useBillScan';

/** Swipe left or right to change tab, unless a form is open */
export function useSegmentSwipe(
  stockList: StockList,
  productForm: ProductForm,
  stockChange: StockChange,
  billScan: BillScan,
) {
  const { availableSegments, activeSegment, setActiveSegment } = stockList;
  const { productModalVisible, cameraVisible } = productForm;
  const { adjustModalVisible, productionModalVisible } = stockChange;
  const { reviewModalVisible } = billScan;

  // Swipe Left / Right Gesture Handler to navigate between Inventory subpages
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          if (
            productModalVisible ||
            adjustModalVisible ||
            productionModalVisible ||
            reviewModalVisible ||
            cameraVisible
          ) {
            return false;
          }

          const isDominantHorizontal =
            Math.abs(gestureState.dx) > 28 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 2.2;

          return isDominantHorizontal;
        },
        onPanResponderRelease: (_, gestureState) => {
          const isFast = Math.abs(gestureState.vx) > 0.3;
          const isLong = Math.abs(gestureState.dx) > 55;

          if (!isFast && !isLong) return;

          const currentIndex = availableSegments.indexOf(activeSegment);

          if (gestureState.dx < 0) {
            if (currentIndex >= 0 && currentIndex < availableSegments.length - 1) {
              setActiveSegment(availableSegments[currentIndex + 1]);
            }
          } else if (gestureState.dx > 0) {
            if (currentIndex > 0) {
              setActiveSegment(availableSegments[currentIndex - 1]);
            }
          }
        },
      }),
    [
      activeSegment,
      setActiveSegment,
      availableSegments,
      productModalVisible,
      adjustModalVisible,
      productionModalVisible,
      reviewModalVisible,
      cameraVisible,
    ],
  );

  return { panResponder };
}

export type SegmentSwipe = ReturnType<typeof useSegmentSwipe>;
