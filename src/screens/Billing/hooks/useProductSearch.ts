import { useState, useMemo } from 'react';
import { Vibration } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { customAlert as Alert } from '../../../lib/customAlert';
import { useAppStore } from '../../../lib/store';
import type { Bill } from './useBill';

/** Finding products to bill: search, quick items and barcode camera */
export function useProductSearch(bill: Bill) {
  const { products } = useAppStore();
  const { addToCart } = bill;

  const [searchQuery, setSearchQuery] = useState('');

  // Camera Barcode Scanner State
  const [cameraVisible, setCameraVisible] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [isScanningActive, setIsScanningActive] = useState(true);

  // Fast-Moving Top 12 Items (Current Stock Descending)
  const fastMovingItems = useMemo(() => {
    return [...products]
      .filter((p) => p.stockQuantity > 0 || p.stockQuantity !== undefined)
      .sort((a, b) => b.stockQuantity - a.stockQuantity)
      .slice(0, 12);
  }, [products]);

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
        Alert.alert('Camera Permission', 'Camera access is required to scan product barcodes.');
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
      addToCart(matchedProduct);
      setCameraVisible(false);
      Alert.alert('Item Added', `Scanned: ${matchedProduct.name}`);
    } else {
      Alert.alert('Barcode Not Found', `No item registered with barcode: ${scannedCode}`, [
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
