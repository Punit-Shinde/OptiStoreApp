import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  PanResponder,
  Modal as RNModal,
  Platform,
} from 'react-native';
import { Text, TextInput } from '../components/ui/Text';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Product, type ItemType, type BOMItem } from '../lib/store';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { QtyStepper } from '../components/ui/QtyStepper';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { scanAndParseDocument, type ScanResult } from '../lib/scannerEngine';
import { ScanReviewScreen } from './ScanReviewScreen';
import { promptProductImageOptions } from '../lib/imagePickerHelper';
import { compressAndStoreMedia, getAbsoluteMediaPath } from '../lib/mediaEngine';
import { FIXED } from '../styles/global';
import { useStyles } from '../styles/useStyles';

export type InventorySegment = 'all' | 'low' | 'raw' | 'assemblies';

const TAX_SLABS = ['0%', '5%', '12%', '18%', '28%'] as const;
type TaxSlab = (typeof TAX_SLABS)[number];

const UNIT_OPTIONS = ['PCS', 'KG', 'LTR', 'MTR', 'BOX', 'SET'] as const;

export const InventoryScreen: React.FC = () => {
  const {
    products,
    suppliers,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    executeProductionRun,
    businessConfig,
    featureFlags,
    colors,
    reloadFromDatabase,
    t,
  } = useAppStore();
  const { s } = useStyles();

  const [activeSegment, setActiveSegment] = useState<InventorySegment>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Scanner Review Staging Modal State
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);

  // Modals state
  const [adjustModalVisible, setAdjustModalVisible] = useState(false);
  const [adjustDelta, setAdjustDelta] = useState('10');

  const [productionModalVisible, setProductionModalVisible] = useState(false);
  const [productionBatchQty, setProductionBatchQty] = useState('10');

  // Camera Barcode Scanner State (for Add/Edit Modal)
  const [cameraVisible, setCameraVisible] = useState(false);
  const [isScanningActive, setIsScanningActive] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  // Add / Edit Product Modal state
  const [productModalVisible, setProductModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [hsnCode, setHsnCode] = useState('0000');
  const [taxSlab, setTaxSlab] = useState<TaxSlab>('18%');
  const [category, setCategory] = useState('General');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [wholesaleMinQty, setWholesaleMinQty] = useState('10');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [unit, setUnit] = useState('PCS');
  const [itemType, setItemType] = useState<ItemType>('trading_good');
  const [supplierId, setSupplierId] = useState('');
  const [bom, setBom] = useState<BOMItem[]>([]);
  const [imageUrl, setImageUrl] = useState('');

  // BOM Builder State inside Add/Edit modal
  const [selectedBomCandidateId, setSelectedBomCandidateId] = useState('');
  const [bomQtyRequired, setBomQtyRequired] = useState('1');

  // Valuation metrics
  const totalStockUnits = products.reduce((sum, p) => sum + p.stockQuantity, 0);
  const totalCostValuation = products.reduce((sum, p) => sum + p.costPrice * p.stockQuantity, 0);
  const lowStockCount = products.filter((p) => p.stockQuantity <= p.reorderLevel).length;

  const manufacturedProducts = products.filter((p) => p.itemType === 'manufactured');

  // Raw materials and trading goods that can be used as BOM components
  const availableBomCandidates = useMemo(
    () =>
      products.filter(
        (p) =>
          p.id !== editingId &&
          (p.itemType === 'raw_material' || p.itemType === 'trading_good')
      ),
    [products, editingId]
  );

  // Filter products by active segment and search query
  const filteredProducts = products.filter((p) => {
    const searchLower = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !searchLower ||
      p.name.toLowerCase().includes(searchLower) ||
      p.sku.toLowerCase().includes(searchLower) ||
      (p.category && p.category.toLowerCase().includes(searchLower)) ||
      (p.barcode && p.barcode.toLowerCase().includes(searchLower)) ||
      (p.hsnCode && p.hsnCode.toLowerCase().includes(searchLower));

    if (!matchesSearch) return false;

    if (activeSegment === 'low') {
      return p.stockQuantity <= p.reorderLevel;
    }
    if (activeSegment === 'raw') {
      return p.itemType === 'raw_material';
    }
    if (activeSegment === 'assemblies') {
      return p.itemType === 'manufactured';
    }
    return true;
  });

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
    setSupplierId(suppliers[0]?.id || '');
    setBom([]);
    setSelectedBomCandidateId('');
    setBomQtyRequired('1');
    setImageUrl('');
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
    setWholesalePrice(p.wholesalePrice ? String(p.wholesalePrice) : '');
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
    setProductModalVisible(true);
  };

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
    const scanned = data.trim();
    if (scanned) {
      setBarcode(scanned);
      setCameraVisible(false);
      Alert.alert('Barcode Scanned', `Detected barcode: ${scanned}`);
    }
  };

  const handleAddBomItem = () => {
    if (!selectedBomCandidateId) {
      Alert.alert('Selection Error', 'Please select a raw material or component item.');
      return;
    }
    const qty = parseFloat(bomQtyRequired) || 0;
    if (qty <= 0) {
      Alert.alert('Invalid Quantity', 'Component requirement quantity must be greater than 0.');
      return;
    }

    if (bom.some((b) => b.componentProductId === selectedBomCandidateId)) {
      setBom((prev) =>
        prev.map((b) =>
          b.componentProductId === selectedBomCandidateId
            ? { ...b, quantity: b.quantity + qty }
            : b
        )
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
      Alert.alert('Validation Error', 'Product name is required.');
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
      costPrice: parseFloat(costPrice) || 0,
      sellingPrice: parseFloat(sellingPrice) || 0,
      wholesalePrice: wholesalePrice ? parseFloat(wholesalePrice) : undefined,
      wholesaleMinQty: wholesaleMinQty ? parseInt(wholesaleMinQty, 10) : 1,
      stockQuantity: parseInt(stockQuantity, 10) || 0,
      reorderLevel: Math.max(0, parseInt(reorderLevel, 10) || 0),
      unit: unit.toUpperCase(),
      itemType,
      supplierId,
      supplierName: supplierObj ? supplierObj.name : 'Default Vendor',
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
    setTimeout(() => Alert.alert(
      'Delete Product',
      `Are you sure you want to delete ${prodName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteProduct(id);
          },
        },
      ]
    ), Platform.OS === 'ios' ? 400 : 0);
  };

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

  const handleTriggerScan = async () => {
    const result = await scanAndParseDocument();
    if (result) {
      setScanResult(result);
      setReviewModalVisible(true);
    }
  };

  // Available subpage segments
  const availableSegments: InventorySegment[] = useMemo(() => {
    const segs: InventorySegment[] = ['all', 'low'];
    // Only show Raw Materials and Assemblies tabs when BOM module is enabled
    if (featureFlags.enableInventoryBOM) {
      segs.push('raw');
      if (businessConfig.showBOMBuilder || businessConfig.allowManufacturedItems || manufacturedProducts.length > 0) {
        segs.push('assemblies');
      }
    }
    return segs;
  }, [businessConfig.showBOMBuilder, businessConfig.allowManufacturedItems, manufacturedProducts.length, featureFlags.enableInventoryBOM]);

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
            Math.abs(gestureState.dx) > 28 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 2.2;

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
      availableSegments,
      productModalVisible,
      adjustModalVisible,
      productionModalVisible,
      reviewModalVisible,
      cameraVisible,
    ]
  );

  const primaryActiveText = colors.onPrimary;

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background }]}
      {...panResponder.panHandlers}
    >
      {/* 4-Tab Top Segmented Control */}
      <View style={[styles.segmentedContainer, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmentedScroll}>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeSegment === 'all' && { backgroundColor: colors.primary },
            ]}
            onPress={() => setActiveSegment('all')}
          >
            <Text style={[styles.segmentText, { color: activeSegment === 'all' ? primaryActiveText : colors.text }]}>
              {t.inventory.allStock} ({products.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeSegment === 'low' && { backgroundColor: colors.danger },
            ]}
            onPress={() => setActiveSegment('low')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {lowStockCount > 0 && (
                <IconifyIcon
                  name="lucide:alert-triangle"
                  size={13}
                  color={activeSegment === 'low' ? primaryActiveText : colors.danger}
                />
              )}
              <Text
                style={[
                  styles.segmentText,
                  { color: activeSegment === 'low' ? primaryActiveText : colors.text },
                ]}
              >
                {t.inventory.lowStock} ({lowStockCount})
              </Text>
            </View>
          </TouchableOpacity>

          {featureFlags.enableInventoryBOM && (
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeSegment === 'raw' && { backgroundColor: colors.primary },
              ]}
              onPress={() => setActiveSegment('raw')}
            >
              <Text style={[styles.segmentText, { color: activeSegment === 'raw' ? primaryActiveText : colors.text }]}>
                {t.inventory.rawMaterials} ({products.filter((p) => p.itemType === 'raw_material').length})
              </Text>
            </TouchableOpacity>
          )}

          {featureFlags.enableInventoryBOM && availableSegments.includes('assemblies') && (
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeSegment === 'assemblies' && { backgroundColor: colors.primary },
              ]}
              onPress={() => setActiveSegment('assemblies')}
            >
              <Text style={[styles.segmentText, { color: activeSegment === 'assemblies' ? primaryActiveText : colors.text }]}>
                {t.inventory.assemblies} ({manufacturedProducts.length})
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Metric Valuation Summary */}
        <View style={styles.metricsRow}>
          <StatCard
            title="Total Stock"
            value={`${totalStockUnits} pcs`}
            subtitle={`${products.length} SKUs`}
            icon={<IconifyIcon name="lucide:box" size={18} color={colors.textSecondary} />}
          />
          <StatCard
            title="Cost Valuation"
            value={`₹${Math.round(totalCostValuation).toLocaleString('en-IN')}`}
            subtitle="Inventory Cost"
            icon={<IconifyIcon name="lucide:indian-rupee" size={18} color={colors.textSecondary} />}
          />
        </View>

        {/* Action Header & Contextual Search */}
        <View style={styles.actionHeader}>
          <View style={[styles.searchBar, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <IconifyIcon name="lucide:search" size={17} color={colors.textTertiary} />
            <TextInput
              placeholder="Search product, SKU, barcode, HSN..."
              placeholderTextColor={colors.textTertiary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.buttonRow}>
            <Button
              title="Scan Inward Stock"
              icon={<IconifyIcon name="lucide:scan-line" size={15} color={colors.text} />}
              variant="outline"
              size="sm"
              onPress={handleTriggerScan}
            />
            <Button
              title="Add Product"
              icon={<IconifyIcon name="lucide:plus" size={15} color={primaryActiveText} />}
              variant="primary"
              size="sm"
              onPress={openAddModal}
            />
            {manufacturedProducts.length > 0 && (
              <Button
                title="Produce Batch"
                icon={<IconifyIcon name="lucide:sparkles" size={14} color={colors.text} />}
                variant="secondary"
                size="sm"
                onPress={() => {
                  setSelectedProduct(manufacturedProducts[0]);
                  setProductionModalVisible(true);
                }}
              />
            )}
          </View>
        </View>

        {/* Product Catalog List */}
        {filteredProducts.length === 0 ? (
          <EmptyState
            title="No Products Found"
            description={
              searchQuery
                ? `No items match "${searchQuery}".`
                : 'No products in this segment. Tap "+ Add Product" to get started.'
            }
            icon={<IconifyIcon name="lucide:box" size={48} color={colors.textTertiary} />}
            actionLabel="+ Add Product"
            onAction={openAddModal}
          />
        ) : (
          <View style={styles.list}>
            {filteredProducts.map((product) => {
              const isLowStock = product.stockQuantity <= product.reorderLevel;
              const resolvedImageUri = product.imageUrl
                ? getAbsoluteMediaPath(product.imageUrl)
                : '';

              return (
                <Card key={product.id} style={styles.productCard}>
                  <View style={styles.productHeader}>
                    {/* Clickable Product Thumbnail with Media Sandboxing */}
                    <TouchableOpacity
                      style={[
                        styles.productThumbWrap,
                        { backgroundColor: colors.inputBg, borderColor: colors.border },
                      ]}
                      onPress={() => {
                        promptProductImageOptions(async (newUri) => {
                          if (newUri) {
                            try {
                              const sandboxedPath = await compressAndStoreMedia(newUri, 'PRODUCT');
                              await updateProduct(product.id, { imageUrl: sandboxedPath });
                            } catch (err) {
                              console.warn('[Inventory] Media compression error:', err);
                              await updateProduct(product.id, { imageUrl: newUri });
                            }
                          } else {
                            await updateProduct(product.id, { imageUrl: '' });
                          }
                        }, !!product.imageUrl);
                      }}
                      activeOpacity={0.7}
                    >
                      {resolvedImageUri ? (
                        <Image source={{ uri: resolvedImageUri }} style={styles.productThumbImg} />
                      ) : (
                        <View style={styles.productThumbPlaceholder}>
                          <IconifyIcon name="lucide:camera" size={16} color={colors.textTertiary} />
                          <Text style={[styles.productThumbPlaceholderText, { color: colors.textTertiary }]}>+ Photo</Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={[styles.productName, { color: colors.text }]}>{product.name}</Text>
                      <Text style={[styles.productMeta, { color: colors.textSecondary }]}>
                        SKU: {product.sku}
                        {product.barcode ? ` • Barcode: ${product.barcode}` : ''}
                        {product.hsnCode ? ` • HSN: ${product.hsnCode}` : ''}
                      </Text>
                      <Text style={[styles.productMeta, { color: colors.textTertiary }]}>
                        {product.category || 'General'}
                        {product.itemType === 'manufactured' && ' • BOM Assembly'}
                        {product.itemType === 'raw_material' && ' • Raw Material'}
                      </Text>
                    </View>

                    <Badge
                      label={`${product.stockQuantity} ${product.unit || 'PCS'}`}
                      variant={product.stockQuantity === 0 ? 'danger' : isLowStock ? 'warning' : 'neutral'}
                    />
                  </View>

                  {/* Standardized 2-Decimal Currency Display */}
                  <View style={styles.priceRow}>
                    <View>
                      <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Cost / Unit</Text>
                      <Text style={[styles.priceVal, { color: colors.text }]}>₹{product.costPrice.toFixed(2)}</Text>
                    </View>
                    <View>
                      <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Retail Price</Text>
                      <Text style={[styles.priceVal, { color: colors.text }]}>₹{product.sellingPrice.toFixed(2)}</Text>
                    </View>
                    {product.wholesalePrice !== undefined && product.wholesalePrice !== null ? (
                      <View>
                        <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Wholesale</Text>
                        <Text style={[styles.priceVal, { color: colors.success }]}>₹{product.wholesalePrice.toFixed(2)}</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Quick Card Actions */}
                  <View style={[styles.cardActions, { borderTopColor: colors.divider }]}>
                    <TouchableOpacity
                      style={styles.cardActionBtn}
                      onPress={() => {
                        setSelectedProduct(product);
                        setAdjustDelta('10');
                        setAdjustModalVisible(true);
                      }}
                    >
                      <IconifyIcon name="lucide:sliders-horizontal" size={14} color={colors.primary} />
                      <Text style={[styles.cardActionText, { color: colors.primary }]}>Adjust</Text>
                    </TouchableOpacity>

                    {product.itemType === 'manufactured' && (
                      <TouchableOpacity
                        style={styles.cardActionBtn}
                        onPress={() => {
                          setSelectedProduct(product);
                          setProductionBatchQty('10');
                          setProductionModalVisible(true);
                        }}
                      >
                        <IconifyIcon name="lucide:sparkles" size={14} color={colors.success} />
                        <Text style={[styles.cardActionText, { color: colors.success }]}>{t.inventory.produceBtn}</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={styles.cardActionBtn}
                      onPress={() => openEditModal(product)}
                    >
                      <IconifyIcon name="lucide:edit-3" size={14} color={colors.textSecondary} />
                      <Text style={[styles.cardActionText, { color: colors.textSecondary }]}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Stock Adjustment Modal */}
      <Modal
        visible={adjustModalVisible}
        title={`Adjust Stock: ${selectedProduct?.name || ''}`}
        onClose={() => setAdjustModalVisible(false)}
      >
        <Text style={[styles.modalDesc, { color: colors.textSecondary }]}>
          Current Stock: {selectedProduct?.stockQuantity} {selectedProduct?.unit || 'PCS'}
        </Text>
        <QtyStepper value={adjustDelta} onChange={setAdjustDelta} quickAdds={[10, 50, 100]} />
        <View style={styles.modalBtnRow}>
          <Button
            title="➖ Reduce Stock"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => handleExecuteAdjust(false)}
          />
          <Button
            title="➕ Add Stock"
            variant="primary"
            style={{ flex: 1 }}
            onPress={() => handleExecuteAdjust(true)}
          />
        </View>
      </Modal>

      {/* Production Run Modal */}
      <Modal
        visible={productionModalVisible}
        title={`${t.inventory.batchSize}: ${selectedProduct?.name || ''}`}
        onClose={() => setProductionModalVisible(false)}
      >
        <Text style={[styles.modalDesc, { color: colors.textSecondary }]}>
          Deducts component BOM raw materials and produces finished goods into inventory.
        </Text>
        <Input
          label={t.inventory.batchSize}
          value={productionBatchQty}
          onChangeText={setProductionBatchQty}
          keyboardType="numeric"
          placeholder="10"
        />
        <Button
          title={t.inventory.produceBtn}
          variant="primary"
          style={{ marginTop: 12 }}
          onPress={handleExecuteProduction}
        />
      </Modal>

      {/* Add / Edit Product Modal */}
      <Modal
        visible={productModalVisible}
        title={editingId ? 'Edit Product' : 'Add New Product'}
        onClose={() => setProductModalVisible(false)}
      >
        {/* Product Photo Selector with Sandboxing */}
        <View style={styles.modalImageSection}>
          <TouchableOpacity
            style={[
              styles.modalImagePicker,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
            ]}
            onPress={() => {
              promptProductImageOptions(async (newUri) => {
                if (newUri) {
                  try {
                    const sandboxed = await compressAndStoreMedia(newUri, 'PRODUCT');
                    setImageUrl(sandboxed);
                  } catch (err) {
                    console.warn('[Inventory] Image compression error:', err);
                    setImageUrl(newUri);
                  }
                } else {
                  setImageUrl('');
                }
              }, !!imageUrl);
            }}
            activeOpacity={0.7}
          >
            {imageUrl ? (
              <Image source={{ uri: getAbsoluteMediaPath(imageUrl) }} style={styles.modalImagePreview} />
            ) : (
              <View style={styles.modalImagePlaceholder}>
                <IconifyIcon name="lucide:camera" size={24} color={colors.primary} />
                <Text style={[styles.modalImagePlaceholderText, { color: colors.text }]}>
                  Tap to Add Product Photo
                </Text>
                <Text style={[styles.modalImageSubText, { color: colors.textSecondary }]}>
                  Saved as sandboxed 512x512 WebP
                </Text>
              </View>
            )}
          </TouchableOpacity>
          {imageUrl ? (
            <TouchableOpacity
              style={styles.modalRemoveImageBtn}
              onPress={() => setImageUrl('')}
            >
              <IconifyIcon name="lucide:trash-2" size={13} color={colors.danger} />
              <Text style={[styles.modalRemoveImageText, { color: colors.danger }]}>Remove Photo</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <Input
          label="Product Name *"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Activa Seat Cover"
        />

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Input
              label="SKU Code"
              value={sku}
              onChangeText={setSku}
              placeholder="e.g. ACT-001"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label="Category"
              value={category}
              onChangeText={setCategory}
              placeholder="e.g. Seat Covers"
            />
          </View>
        </View>

        {/* Barcode Input with Embedded Camera Trigger */}
        <View style={{ marginBottom: 14 }}>
          <Text style={[styles.formLabel, { color: colors.text }]}>Barcode (EAN-13 / UPC / Code128)</Text>
          <View style={[styles.barcodeInputRow, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <TextInput
              placeholder="Scan or type barcode..."
              placeholderTextColor={colors.textTertiary}
              value={barcode}
              onChangeText={setBarcode}
              style={[styles.barcodeTextInput, { color: colors.text }]}
            />
            <TouchableOpacity
              style={[styles.barcodeScanBtn, { backgroundColor: colors.primary }]}
              onPress={handleOpenBarcodeScanner}
              activeOpacity={0.8}
            >
              <IconifyIcon name="lucide:camera" size={16} color={primaryActiveText} />
            </TouchableOpacity>
          </View>
        </View>

        {/* HSN Code & GST Tax Slab Picker */}
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Input
              label="HSN Code"
              value={hsnCode}
              onChangeText={setHsnCode}
              placeholder="e.g. 8708"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.formLabel, { color: colors.text }]}>GST Tax Slab</Text>
            <View style={styles.slabRow}>
              {TAX_SLABS.map((slab) => (
                <TouchableOpacity
                  key={slab}
                  style={[
                    styles.slabBtn,
                    {
                      backgroundColor: taxSlab === slab ? colors.primary : colors.inputBg,
                      borderColor: taxSlab === slab ? colors.primary : colors.inputBorder,
                    },
                  ]}
                  onPress={() => setTaxSlab(slab)}
                >
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: '700',
                      color: taxSlab === slab ? primaryActiveText : colors.text,
                    }}
                  >
                    {slab}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Unit of Measure Selector */}
        <Text style={[styles.formLabel, { color: colors.text }]}>Unit of Measure</Text>
        <View style={[styles.slabRow, { marginBottom: 14 }]}>
          {UNIT_OPTIONS.map((u) => (
            <TouchableOpacity
              key={u}
              style={[
                styles.slabBtn,
                {
                  backgroundColor: unit.toUpperCase() === u ? colors.primary : colors.inputBg,
                  borderColor: unit.toUpperCase() === u ? colors.primary : colors.inputBorder,
                },
              ]}
              onPress={() => setUnit(u)}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: unit.toUpperCase() === u ? primaryActiveText : colors.text,
                }}
              >
                {u}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Item Classification Type */}
        <Text style={[styles.formLabel, { color: colors.text }]}>Item Classification</Text>
        <View style={styles.typeRow}>
          {(['trading_good', 'manufactured', 'raw_material'] as ItemType[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[
                styles.typeBtn,
                {
                  backgroundColor: itemType === t ? colors.primary : colors.inputBg,
                  borderColor: itemType === t ? colors.primary : colors.inputBorder,
                },
              ]}
              onPress={() => setItemType(t)}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: itemType === t ? primaryActiveText : colors.text }}>
                {t === 'trading_good' ? 'Trading Good' : t === 'manufactured' ? 'Manufactured' : 'Raw Material'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Bill of Materials (BOM) Recipe Builder */}
        {itemType === 'manufactured' && (
          <View style={[styles.bomContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <IconifyIcon name="lucide:sparkles" size={16} color={colors.primary} />
              <Text style={[styles.bomTitle, { color: colors.text }]}>Recipe / Bill of Materials (BOM)</Text>
            </View>
            <Text style={[styles.bomDesc, { color: colors.textSecondary }]}>
              Add raw material or trading components deducted whenever 1 unit of this finished item is produced.
            </Text>

            {/* List of currently assigned components */}
            {bom.length > 0 ? (
              <View style={styles.bomList}>
                {bom.map((b, idx) => {
                  const compProduct = products.find((p) => p.id === b.componentProductId);
                  return (
                    <View
                      key={b.componentProductId + idx}
                      style={[styles.bomItemRow, { borderColor: colors.border, backgroundColor: colors.card }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.bomItemName, { color: colors.text }]}>
                          {compProduct?.name || 'Unknown Component'}
                        </Text>
                        <Text style={[styles.bomItemMeta, { color: colors.textSecondary }]}>
                          Requires: {b.quantity} {compProduct?.unit || 'PCS'} per finished unit
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleRemoveBomItem(idx)}
                        style={styles.bomItemDeleteBtn}
                      >
                        <IconifyIcon name="lucide:trash-2" size={16} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={[styles.bomEmptyText, { color: colors.textTertiary }]}>
                No component items added yet. Select a raw material below.
              </Text>
            )}

            {/* Component Picker & Adder */}
            {availableBomCandidates.length > 0 ? (
              <View style={[styles.bomAddSection, s.divided]}>
                <Text style={[styles.bomAddLabel, { color: colors.text }]}>Add Component to Recipe:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bomCandidateScroll}>
                  {availableBomCandidates.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.bomCandidateChip,
                        {
                          backgroundColor: selectedBomCandidateId === c.id ? colors.primary : colors.inputBg,
                          borderColor: selectedBomCandidateId === c.id ? colors.primary : colors.inputBorder,
                        },
                      ]}
                      onPress={() => setSelectedBomCandidateId(c.id)}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: selectedBomCandidateId === c.id ? primaryActiveText : colors.text,
                        }}
                      >
                        {c.name} ({c.stockQuantity} {c.unit || 'PCS'})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <View style={styles.bomAddInputsRow}>
                  <View style={{ flex: 1 }}>
                    <Input
                      label="Qty Required"
                      value={bomQtyRequired}
                      onChangeText={setBomQtyRequired}
                      keyboardType="numeric"
                      placeholder="1"
                      containerStyle={{ marginBottom: 0 }}
                    />
                  </View>
                  <Button
                    title="+ Add to Recipe"
                    variant="secondary"
                    size="sm"
                    style={{ alignSelf: 'flex-end', height: 48 }}
                    onPress={handleAddBomItem}
                  />
                </View>
              </View>
            ) : (
              <Text style={[styles.bomEmptyText, { color: colors.warning }]}>
                ⚠️ No raw materials or trading goods available to link. Add raw materials first.
              </Text>
            )}
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Input
              label="Cost Price (₹)"
              value={costPrice}
              onChangeText={setCostPrice}
              keyboardType="numeric"
              placeholder="0.00"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label="Selling Price (₹) *"
              value={sellingPrice}
              onChangeText={setSellingPrice}
              keyboardType="numeric"
              placeholder="0.00"
            />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Input
              label="Current Stock"
              value={stockQuantity}
              onChangeText={setStockQuantity}
              keyboardType="numeric"
              placeholder="0"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label="Reorder Level"
              value={reorderLevel}
              onChangeText={setReorderLevel}
              keyboardType="numeric"
              placeholder="5"
            />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Input
              label="Wholesale Price (₹)"
              value={wholesalePrice}
              onChangeText={setWholesalePrice}
              keyboardType="numeric"
              placeholder="Optional"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label="Wholesale Min Qty"
              value={wholesaleMinQty}
              onChangeText={setWholesaleMinQty}
              keyboardType="numeric"
              placeholder="10"
            />
          </View>
        </View>

        <Button
          title={editingId ? 'Save Changes' : 'Create Product'}
          variant="primary"
          style={{ marginTop: 16 }}
          onPress={handleSaveProduct}
        />

        {editingId && (
          <Button
            title="Delete Product"
            icon={<IconifyIcon name="lucide:trash-2" size={14} color={colors.danger} />}
            variant="ghost"
            style={{ marginTop: 8 }}
            textStyle={{ color: colors.danger }}
            onPress={() => handleDeleteProduct(editingId, name)}
          />
        )}
      </Modal>

      {/* Document Scanner Staging Review Modal */}
      {scanResult && (
        <Modal
          visible={reviewModalVisible}
          title="Document Scanner"
          onClose={() => setReviewModalVisible(false)}
        >
          <ScanReviewScreen
            scanResult={scanResult}
            onClose={() => setReviewModalVisible(false)}
            onSaved={async () => {
              setReviewModalVisible(false);
              setScanResult(null);
              await reloadFromDatabase();
            }}
          />
        </Modal>
      )}

      {/* Dedicated Fullscreen Camera Barcode Scanner Modal */}
      <RNModal
        visible={cameraVisible}
        animationType="slide"
        onRequestClose={() => setCameraVisible(false)}
      >
        <View style={[styles.cameraModalContainer, s.fillCamera]}>
          <View style={styles.cameraHeader}>
            <Text style={styles.cameraTitle}>Scan Product Barcode</Text>
            <TouchableOpacity
              style={styles.cameraCloseBtn}
              onPress={() => setCameraVisible(false)}
            >
              <IconifyIcon name="lucide:x" size={22} color={FIXED.white} />
            </TouchableOpacity>
          </View>

          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ['qr', 'ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'],
            }}
            onBarcodeScanned={isScanningActive ? handleBarcodeScanned : undefined}
          />

          <View style={styles.scannerOverlay}>
            <View style={styles.scannerTargetBox}>
              <View style={[styles.targetCorner, styles.targetTopLeft]} />
              <View style={[styles.targetCorner, styles.targetTopRight]} />
              <View style={[styles.targetCorner, styles.targetBottomLeft]} />
              <View style={[styles.targetCorner, styles.targetBottomRight]} />
            </View>
            <Text style={styles.scannerInstructionText}>Align barcode inside frame to scan</Text>
          </View>
        </View>
      </RNModal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  segmentedContainer: {
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  segmentedScroll: {
    paddingHorizontal: 12,
    gap: 8,
  },
  segmentBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  actionHeader: {
    marginBottom: 16,
    gap: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  list: {
    gap: 12,
  },
  productCard: {
    padding: 14,
    borderRadius: 14,
  },
  productHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  productName: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
  },
  productMeta: {
    fontSize: 12,
  },
  priceRow: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 12,
  },
  priceLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  priceVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 1,
  },
  cardActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 10,
    justifyContent: 'space-around',
  },
  cardActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  cardActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalDesc: {
    fontSize: 13,
    marginBottom: 12,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 4,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productThumbWrap: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productThumbImg: {
    width: '100%',
    height: '100%',
    borderRadius: 7,
    resizeMode: 'cover',
  },
  productThumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  productThumbPlaceholderText: {
    fontSize: 8,
    fontWeight: '700',
    marginTop: 1,
  },
  modalImageSection: {
    alignItems: 'center',
    marginBottom: 14,
  },
  modalImagePicker: {
    width: '100%',
    height: 110,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  modalImagePreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  modalImagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  modalImagePlaceholderText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalImageSubText: {
    fontSize: 11,
  },
  modalRemoveImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  modalRemoveImageText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  barcodeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    height: 48,
    paddingLeft: 12,
    paddingRight: 4,
  },
  barcodeTextInput: {
    flex: 1,
    fontSize: 14,
  },
  barcodeScanBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slabRow: {
    flexDirection: 'row',
    gap: 6,
  },
  slabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bomContainer: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    marginTop: 6,
  },
  bomTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  bomDesc: {
    fontSize: 11.5,
    marginBottom: 10,
  },
  bomList: {
    gap: 8,
    marginBottom: 10,
  },
  bomItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  bomItemName: {
    fontSize: 13,
    fontWeight: '700',
  },
  bomItemMeta: {
    fontSize: 11.5,
    marginTop: 2,
  },
  bomItemDeleteBtn: {
    padding: 6,
  },
  bomEmptyText: {
    fontSize: 12,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  bomAddSection: {
    marginTop: 4,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  bomAddLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  bomCandidateScroll: {
    gap: 6,
    paddingBottom: 8,
  },
  bomCandidateChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  bomAddInputsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cameraModalContainer: {
    flex: 1,
  },
  cameraHeader: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cameraTitle: {
    color: FIXED.white,
    fontSize: 18,
    fontWeight: '700',
  },
  cameraCloseBtn: {
    padding: 8,
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerTargetBox: {
    width: 260,
    height: 160,
    position: 'relative',
  },
  targetCorner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: FIXED.white,
  },
  targetTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  targetTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  targetBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  targetBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  scannerInstructionText: {
    color: FIXED.white,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 24,
    backgroundColor: FIXED.photoLabel,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
});
