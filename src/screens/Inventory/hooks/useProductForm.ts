import { useMemo } from 'react';
import { Platform } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { customAlert as Alert } from '../../../lib/customAlert';
import { type ItemType, type BOMItem, type Product, useAppStore } from '../../../lib/store';
import { useFieldErrors } from '../../../lib/useFieldErrors';
import { parseAmount } from '../../../lib/utils';
import { type TaxSlab } from '../types';
import { typed, useFields } from '../../../stores/useFields';

/** The form that adds, edits or deletes a product, with its recipe and barcode camera */
export function useProductForm() {
  const { products, suppliers, updateProduct, addProduct, deleteProduct } = useAppStore(
    'products',
    'suppliers',
    'updateProduct',
    'addProduct',
    'deleteProduct',
  );

  const [
    { showTaxDetails, showAdvancedDetails, cameraVisible, isScanningActive },
    {
      showTaxDetails: setShowTaxDetails,
      showAdvancedDetails: setShowAdvancedDetails,
      cameraVisible: setCameraVisible,
      isScanningActive: setIsScanningActive,
    },
  ] = useFields(() => ({
    showTaxDetails: false,
    showAdvancedDetails: false,
    // Camera Barcode Scanner State (for Add/Edit Modal)
    cameraVisible: false,
    isScanningActive: false,
  }));
  const [permission, requestPermission] = useCameraPermissions();

  const [
    { productModalVisible, editingId, name, sku, barcode, hsnCode, taxSlab, category },
    {
      productModalVisible: setProductModalVisible,
      editingId: setEditingId,
      name: setName,
      sku: setSku,
      barcode: setBarcode,
      hsnCode: setHsnCode,
      taxSlab: setTaxSlab,
      category: setCategory,
    },
  ] = useFields(() => ({
    // Add / Edit Product Modal state
    productModalVisible: false,
    editingId: typed<string | null>(null),
    name: '',
    sku: '',
    barcode: '',
    hsnCode: '0000',
    taxSlab: typed<TaxSlab>('18%'),
    category: 'General',
  }));
  const categoryOptions = [...new Set(['General', ...products.map((p) => p.category).filter(Boolean)])]
    .sort()
    .map((c) => ({ value: c as string, label: c as string }));
  const [
    {
      costPrice,
      sellingPrice,
      wholesalePrice,
      wholesaleMinQty,
      stockQuantity,
      reorderLevel,
      unit,
      itemType,
      supplierId,
      bom,
      imageUrl,
      selectedBomCandidateId,
      bomQtyRequired,
    },
    {
      costPrice: setCostPrice,
      sellingPrice: setSellingPrice,
      wholesalePrice: setWholesalePrice,
      wholesaleMinQty: setWholesaleMinQty,
      stockQuantity: setStockQuantity,
      reorderLevel: setReorderLevel,
      unit: setUnit,
      itemType: setItemType,
      supplierId: setSupplierId,
      bom: setBom,
      imageUrl: setImageUrl,
      selectedBomCandidateId: setSelectedBomCandidateId,
      bomQtyRequired: setBomQtyRequired,
    },
  ] = useFields(() => ({
    costPrice: '',
    sellingPrice: '',
    wholesalePrice: '',
    wholesaleMinQty: '10',
    stockQuantity: '0',
    reorderLevel: '5',
    unit: 'PCS',
    itemType: typed<ItemType>('trading_good'),
    supplierId: '',
    bom: typed<BOMItem[]>([]),
    imageUrl: '',
    // BOM Builder State inside Add/Edit modal
    selectedBomCandidateId: '',
    bomQtyRequired: '1',
  }));

  // Raw materials and trading goods that can be used as BOM components
  const availableBomCandidates = useMemo(
    () =>
      products.filter((p) => p.id !== editingId && (p.itemType === 'raw_material' || p.itemType === 'trading_good')),
    [products, editingId],
  );

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setSku(`SKU-${Date.now().toString().slice(-4)}`);
    setBarcode('');
    setHsnCode('0000');
    setTaxSlab('18%');
    setCategory('General');
    setCostPrice('');
    setSellingPrice('');
    setWholesalePrice('');
    setWholesaleMinQty('10');
    setStockQuantity('0');
    setReorderLevel('5');
    setUnit('PCS');
    setItemType('trading_good');
    setSupplierId('');
    setBom([]);
    setSelectedBomCandidateId('');
    setBomQtyRequired('1');
    setImageUrl('');
    setShowTaxDetails(false);
    setShowAdvancedDetails(false);
    setProductModalVisible(true);
  };

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode || '');
    setHsnCode(p.hsnCode || '0000');

    // Resolve tax slab from igstRate or default 18%
    if (p.igstRate === 0) setTaxSlab('0%');
    else if (p.igstRate === 500) setTaxSlab('5%');
    else if (p.igstRate === 1200) setTaxSlab('12%');
    else if (p.igstRate === 2800) setTaxSlab('28%');
    else setTaxSlab('18%');

    setCategory(p.category || 'General');
    setCostPrice(String(p.costPrice));
    setSellingPrice(String(p.sellingPrice));
    // Older versions copied the selling price here, which then stayed behind when the price went up
    setWholesalePrice(p.wholesalePrice && p.wholesalePrice !== p.sellingPrice ? String(p.wholesalePrice) : '');
    setWholesaleMinQty(p.wholesaleMinQty ? String(p.wholesaleMinQty) : '10');
    setStockQuantity(String(p.stockQuantity));
    setReorderLevel(String(p.reorderLevel));
    setUnit(p.unit ? p.unit.toUpperCase() : 'PCS');
    setItemType(p.itemType || 'trading_good');
    setSupplierId(p.supplierId || '');
    setBom(p.bom || []);
    setSelectedBomCandidateId('');
    setBomQtyRequired('1');
    setImageUrl(p.imageUrl || '');
    setShowTaxDetails(false);
    setShowAdvancedDetails(p.itemType === 'manufactured' || Boolean(p.wholesalePrice));
    setProductModalVisible(true);
  };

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
    const scanned = data.trim();
    if (scanned) {
      setBarcode(scanned);
      setCameraVisible(false);
      Alert.alert('Barcode Scanned', `Barcode: ${scanned}`);
    }
  };

  const { fail, field } = useFieldErrors(productModalVisible);

  const handleAddBomItem = () => {
    if (!selectedBomCandidateId) {
      Alert.alert('Nothing Chosen', 'Please choose a raw material.');
      return;
    }
    const qty = parseAmount(bomQtyRequired);
    if (qty <= 0) {
      return fail('bomQty', 'Enter more than 0.');
    }

    if (bom.some((b) => b.componentProductId === selectedBomCandidateId)) {
      setBom((prev) =>
        prev.map((b) => (b.componentProductId === selectedBomCandidateId ? { ...b, quantity: b.quantity + qty } : b)),
      );
    } else {
      setBom((prev) => [...prev, { componentProductId: selectedBomCandidateId, quantity: qty }]);
    }

    setBomQtyRequired('1');
    setSelectedBomCandidateId('');
  };

  const handleRemoveBomItem = (index: number) => {
    setBom((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveProduct = async () => {
    if (!name.trim()) {
      return fail('name', 'Enter the product name.');
    }

    if (Math.min(parseAmount(sellingPrice), parseAmount(costPrice), parseAmount(wholesalePrice)) < 0) {
      Alert.alert('Wrong Price', 'Prices cannot be less than zero.');
      return;
    }

    const supplierObj = suppliers.find((s) => s.id === supplierId);

    // Compute basis points based on selected tax slab
    let cgstRate = 900;
    let sgstRate = 900;
    let igstRate = 1800;
    if (taxSlab === '0%') {
      cgstRate = 0;
      sgstRate = 0;
      igstRate = 0;
    } else if (taxSlab === '5%') {
      cgstRate = 250;
      sgstRate = 250;
      igstRate = 500;
    } else if (taxSlab === '12%') {
      cgstRate = 600;
      sgstRate = 600;
      igstRate = 1200;
    } else if (taxSlab === '18%') {
      cgstRate = 900;
      sgstRate = 900;
      igstRate = 1800;
    } else if (taxSlab === '28%') {
      cgstRate = 1400;
      sgstRate = 1400;
      igstRate = 2800;
    }

    const productPayload = {
      name: name.trim(),
      sku: sku.trim() || `SKU-${Date.now()}`,
      barcode: barcode.trim() || undefined,
      hsnCode: hsnCode.trim() || '0000',
      cgstRate,
      sgstRate,
      igstRate,
      category: category.trim() || 'General',
      costPrice: parseAmount(costPrice),
      sellingPrice: parseAmount(sellingPrice),
      wholesalePrice: parseAmount(wholesalePrice) || undefined,
      wholesaleMinQty: Math.max(1, parseAmount(wholesaleMinQty)),
      stockQuantity: Math.max(0, parseAmount(stockQuantity)),
      reorderLevel: Math.max(0, parseAmount(reorderLevel)),
      unit: unit.toUpperCase(),
      itemType,
      supplierId,
      supplierName: supplierObj ? supplierObj.name : 'No supplier',
      bom: itemType === 'manufactured' ? bom : [],
      imageUrl: imageUrl || undefined,
    };

    try {
      if (editingId) {
        await updateProduct(editingId, productPayload);
      } else {
        await addProduct(productPayload);
      }
      setProductModalVisible(false);
    } catch (err: any) {
      Alert.alert('Product Not Saved', err?.message || 'Could not save this product. Please try again.');
    }
  };

  const handleDeleteProduct = (id: string, prodName: string) => {
    setProductModalVisible(false);
    // iOS cannot show the confirmation while the edit sheet is still closing
    setTimeout(
      () =>
        Alert.alert('Delete Product', `Delete ${prodName}?`, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              await deleteProduct(id);
            },
          },
        ]),
      Platform.OS === 'ios' ? 400 : 0,
    );
  };

  return {
    showTaxDetails,
    setShowTaxDetails,
    showAdvancedDetails,
    setShowAdvancedDetails,
    cameraVisible,
    setCameraVisible,
    isScanningActive,
    productModalVisible,
    setProductModalVisible,
    editingId,
    name,
    setName,
    sku,
    setSku,
    barcode,
    setBarcode,
    hsnCode,
    setHsnCode,
    taxSlab,
    setTaxSlab,
    category,
    setCategory,
    categoryOptions,
    costPrice,
    setCostPrice,
    sellingPrice,
    setSellingPrice,
    wholesalePrice,
    setWholesalePrice,
    wholesaleMinQty,
    setWholesaleMinQty,
    stockQuantity,
    setStockQuantity,
    reorderLevel,
    setReorderLevel,
    unit,
    setUnit,
    itemType,
    setItemType,
    supplierId,
    setSupplierId,
    bom,
    imageUrl,
    setImageUrl,
    selectedBomCandidateId,
    setSelectedBomCandidateId,
    bomQtyRequired,
    setBomQtyRequired,
    availableBomCandidates,
    openAddModal,
    openEditModal,
    handleOpenBarcodeScanner,
    handleBarcodeScanned,
    field,
    handleAddBomItem,
    handleRemoveBomItem,
    handleSaveProduct,
    handleDeleteProduct,
  };
}

export type ProductForm = ReturnType<typeof useProductForm>;
