import { useEffect, useState, useMemo } from 'react';
import { Vibration } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { customAlert as Alert } from '../../../lib/customAlert';
import { getUnitsSold } from '../../../lib/counterData';
import { pickQuickItems, QUICK_ITEMS_DAYS } from '../../../lib/quickItems';
import { useAppStore } from '../../../lib/store';
import type { Bill } from './useBill';

/** Finding products to bill: search, quick items and barcode camera */
export function useProductSearch(bill: Bill) {
  const { products, invoices } = useAppStore();
  const { addToCart } = bill;

  const [searchQuery, setSearchQuery] = useState('');

  // Camera Barcode Scanner State
  const [cameraVisible, setCameraVisible] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [isScanningActive, setIsScanningActive] = useState(true);

  // Units sold lately. Null until read, so the quick items do not change places under a finger
  const [sold, setSold] = useState<ReadonlyMap<string, number> | null>(null);
  useEffect(() => {
    let isCurrent = true;
    getUnitsSold(Date.now() - QUICK_ITEMS_DAYS * 86_400_000)
      .catch((err) => {
        console.warn('[useProductSearch] Could not read recent sales:', err);
        return new Map<string, number>();
      })
      .then((units) => {
        if (isCurrent) setSold(units);
      });
    return () => {
      isCurrent = false;
    };
  }, [invoices]);
  const fastMovingItems = useMemo(() => (sold ? pickQuickItems(products, sold) : []), [products, sold]);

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
      addToCart(matchedProduct);
      setCameraVisible(false);
      Alert.alert('Item Added', `Scanned: ${matchedProduct.name}`);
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
