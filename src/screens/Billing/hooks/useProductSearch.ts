import { useCallback, useMemo } from 'react';
import { Vibration } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { customAlert as Alert } from '../../../lib/customAlert';
import { getUnitsSold } from '../../../lib/counterData';
import { pickQuickItems, QUICK_ITEMS_DAYS } from '../../../lib/quickItems';
import { useAppStore } from '../../../lib/store';
import type { Bill } from './useBill';
import { useStore } from 'zustand';
import { useOwnResource, useRead } from '../../../stores/useResource';
import { useFields } from '../../../stores/useFields';

/** Finding products to bill: search, quick items and barcode camera */
export function useProductSearch(bill: Bill) {
  const { products, invoices, businessConfig } = useAppStore('products', 'invoices', 'businessConfig');
  const { addToCart } = bill;

  const [{ searchQuery, cameraVisible }, { searchQuery: setSearchQuery, cameraVisible: setCameraVisible }] = useFields(
    () => ({
      searchQuery: '',
      // Camera Barcode Scanner State
      cameraVisible: false,
    }),
  );
  const [permission, requestPermission] = useCameraPermissions();
  const [{ isScanningActive }, { isScanningActive: setIsScanningActive }] = useFields(() => ({
    isScanningActive: true,
  }));

  // Units sold lately. Null until read, so the quick items do not change places under a finger
  const unitsSold = useOwnResource<ReadonlyMap<string, number>>();
  const sold = useStore(unitsSold, (state) => state.data);
  const readSold = useCallback(
    () =>
      unitsSold.run(() =>
        getUnitsSold(Date.now() - QUICK_ITEMS_DAYS * 86_400_000).catch((err) => {
          console.warn('[useProductSearch] Could not read recent sales:', err);
          return new Map<string, number>();
        }),
      ),
    [unitsSold],
  );
  useRead(readSold, invoices);
  const fastMovingItems = useMemo(
    () => (sold ? pickQuickItems(products, sold, businessConfig) : []),
    [products, sold, businessConfig],
  );

  // Filtered products for instant search
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)),
    );
  }, [searchQuery, products]);

  // Barcode scanner trigger handler
  const handleOpenBarcodeScanner = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Camera Not Allowed', 'Allow the camera for OptiStore in your phone settings to scan barcodes.');
        return;
      }
    }
    setIsScanningActive(true);
    setCameraVisible(true);
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (!isScanningActive) return;
    setIsScanningActive(false);

    const scannedCode = data.trim();
    const matchedProduct = products.find(
      (p) => (p.barcode && p.barcode.trim() === scannedCode) || p.sku.toLowerCase() === scannedCode.toLowerCase(),
    );

    if (matchedProduct) {
      try {
        Vibration.vibrate(60);
      } catch {}
      setCameraVisible(false);
      // When it could not be added, the reason is already on screen
      if (addToCart(matchedProduct)) Alert.alert('Item Added', `Scanned: ${matchedProduct.name}`);
    } else {
      Alert.alert('Barcode Not Found', `No product has this barcode: ${scannedCode}`, [
        { text: 'Scan Again', onPress: () => setIsScanningActive(true) },
        { text: 'Close', onPress: () => setCameraVisible(false), style: 'cancel' },
      ]);
    }
  };

  return {
    searchQuery,
    setSearchQuery,
    cameraVisible,
    setCameraVisible,
    isScanningActive,
    fastMovingItems,
    filteredProducts,
    handleOpenBarcodeScanner,
    handleBarcodeScanned,
  };
}

export type ProductSearch = ReturnType<typeof useProductSearch>;
