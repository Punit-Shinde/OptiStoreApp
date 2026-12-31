import React, { useEffect, useMemo, useState } from 'react';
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
import { useFieldErrors } from '../lib/useFieldErrors';
import { Tabs } from '../components/ui/Tabs';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Product, type ItemType, type BOMItem } from '../lib/store';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { SelectField } from '../components/ui/SelectField';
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
import { inventoryStyles as styles } from '../styles/screens';

export type InventorySegment = 'all' | 'low' | 'raw' | 'assemblies';

const TAX_SLABS = ['0%', '5%', '12%', '18%', '28%'] as const;
type TaxSlab = (typeof TAX_SLABS)[number];

const UNIT_OPTIONS = ['PCS', 'KG', 'LTR', 'MTR', 'BOX', 'SET'] as const;

interface InventoryScreenProps {
  /** Opened from a Home button */
  startWith?: 'add-product' | 'scan-bill';
  onStarted?: () => void;
}

export const InventoryScreen: React.FC<InventoryScreenProps> = ({ startWith, onStarted }) => {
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
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [showTaxDetails, setShowTaxDetails] = useState(false);
  const [showAdvancedDetails, setShowAdvancedDetails] = useState(false);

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
  const categoryOptions = [...new Set(['General', ...products.map((p) => p.category).filter(Boolean)])]
    .sort()
    .map((c) => ({ value: c as string, label: c as string }));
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
    setShowTaxDetails(false);
    setShowAdvancedDetails(p.itemType === 'manufactured' || Boolean(p.wholesalePrice));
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

  const { fail, field } = useFieldErrors(productModalVisible);

  const handleAddBomItem = () => {
    if (!selectedBomCandidateId) {
      Alert.alert('Selection Error', 'Please select a raw material or component item.');
      return;
    }
    const qty = parseFloat(bomQtyRequired) || 0;
    if (qty <= 0) {
      return fail('bomQty', 'Enter more than 0.');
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
      return fail('name', 'Enter the product name.');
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

  useEffect(() => {
    if (!startWith) return;
    onStarted?.();
    if (startWith === 'add-product') openAddModal();
    else handleTriggerScan();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each request to open a form
  }, [startWith]);

  return (
    <View
      style={[styles.container, s.fillCanvas]}
      {...panResponder.panHandlers}
    >
      <Tabs
        bar
        options={availableSegments.map((segment) => ({
          all: { value: 'all' as const, label: `${t.inventory.allStock} (${products.length})` },
          low: {
            value: 'low' as const,
            label: `${t.inventory.lowStock} (${lowStockCount})`,
            icon: lowStockCount > 0 ? ('lucide:alert-triangle' as const) : undefined,
            iconTone: 'danger' as const,
          },
          raw: {
            value: 'raw' as const,
            label: `${t.inventory.rawMaterials} (${products.filter((p) => p.itemType === 'raw_material').length})`,
          },
          assemblies: { value: 'assemblies' as const, label: `${t.inventory.assemblies} (${manufacturedProducts.length})` },
        })[segment])}
        value={activeSegment}
        onChange={setActiveSegment}
      />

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
          <View style={[styles.searchBar, s.fillCard, s.lineInput]}>
            <IconifyIcon name="lucide:search" size={17} color={colors.textTertiary} />
            <TextInput
              placeholder="Search product, SKU, barcode, HSN..."
              placeholderTextColor={colors.textTertiary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={[styles.searchInput, s.text]}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Text style={[s.textMuted, s.weight700]}>✕</Text>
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
              icon={<IconifyIcon name="lucide:plus" size={15} color={colors.onPrimary} />}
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
            icon="lucide:box"
            illustration="inventory"
            actionLabel="+ Add Product"
            onAction={openAddModal}
          />
        ) : (
          <View style={styles.list}>
            {filteredProducts.map((product) => {
              const isLowStock = product.stockQuantity <= product.reorderLevel;
              const isExpanded = expandedProductId === product.id;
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
                        s.fillInput, s.line,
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
                          <Text style={[styles.productThumbPlaceholderText, s.textFaint]}>+ Photo</Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    <View style={[s.fill, s.ml10]}>
                      <Text style={[styles.productName, s.text]} numberOfLines={2}>{product.name}</Text>
                      <Text style={[styles.productMeta, s.textMuted]}>
                        ₹{product.sellingPrice.toFixed(2)} • {product.category || 'General'}
                        {product.itemType === 'manufactured' && ' • Assembly'}
                        {product.itemType === 'raw_material' && ' • Raw'}
                      </Text>
                    </View>

                    <Badge
                      label={`${product.stockQuantity} ${product.unit || 'PCS'}`}
                      variant={product.stockQuantity === 0 ? 'danger' : isLowStock ? 'warning' : 'neutral'}
                    />
                  </View>

                  {isExpanded && (
                    <View style={[s.fillRaised, s.rounded, s.p8, s.mb10, s.gap6]}>
                      <Text style={[styles.productMeta, s.textMuted]}>
                        SKU: {product.sku}
                        {product.barcode ? ` • Barcode: ${product.barcode}` : ''}
                        {product.hsnCode ? ` • HSN: ${product.hsnCode}` : ''}
                      </Text>
                      <View style={styles.priceRow}>
                        <View>
                          <Text style={[styles.priceLabel, s.textMuted]}>Cost / Unit</Text>
                          <Text style={[styles.priceVal, s.text]}>₹{product.costPrice.toFixed(2)}</Text>
                        </View>
                        <View>
                          <Text style={[styles.priceLabel, s.textMuted]}>Retail Price</Text>
                          <Text style={[styles.priceVal, s.text]}>₹{product.sellingPrice.toFixed(2)}</Text>
                        </View>
                        {product.wholesalePrice !== undefined && product.wholesalePrice !== null ? (
                          <View>
                            <Text style={[styles.priceLabel, s.textMuted]}>Wholesale</Text>
                            <Text style={[styles.priceVal, s.textSuccess]}>₹{product.wholesalePrice.toFixed(2)}</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  )}

                  {/* Quick Card Actions */}
                  <View style={[styles.cardActions, s.lineTop]}>
                    <TouchableOpacity
                      style={styles.cardActionBtn}
                      onPress={() => {
                        setSelectedProduct(product);
                        setAdjustDelta('10');
                        setAdjustModalVisible(true);
                      }}
                    >
                      <IconifyIcon name="lucide:sliders-horizontal" size={14} color={colors.primary} />
                      <Text style={[styles.cardActionText, s.textPrimary]}>Adjust</Text>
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
                        <Text style={[styles.cardActionText, s.textSuccess]}>{t.inventory.produceBtn}</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={styles.cardActionBtn}
                      onPress={() => setExpandedProductId(isExpanded ? null : product.id)}
                    >
                      <IconifyIcon name={isExpanded ? 'lucide:chevron-up' : 'lucide:chevron-down'} size={14} color={colors.textSecondary} />
                      <Text style={[styles.cardActionText, s.textMuted]}>{isExpanded ? 'Less' : 'Details'}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.cardActionBtn}
                      onPress={() => openEditModal(product)}
                    >
                      <IconifyIcon name="lucide:edit-3" size={14} color={colors.textSecondary} />
                      <Text style={[styles.cardActionText, s.textMuted]}>Edit</Text>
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

      {/* Production Run Modal */}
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
        <Button
          title={t.inventory.produceBtn}
          variant="primary"
          style={s.mt12}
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
              s.fillInput, s.line,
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
                <Text style={[styles.modalImagePlaceholderText, s.text]}>
                  Tap to Add Product Photo
                </Text>
                <Text style={[styles.modalImageSubText, s.textMuted]}>
                  JPG or PNG from your camera or gallery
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
              <Text style={[styles.modalRemoveImageText, s.textDanger]}>Remove Photo</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <Input
          label="Product Name *"
          value={name}
          {...field('name', setName)}
          placeholder="e.g. Activa Seat Cover"
        />

        <View style={[s.horizontal, s.gap12]}>
          <View style={s.fill}>
            <Input
              label="Selling Price (₹) *"
              value={sellingPrice}
              onChangeText={setSellingPrice}
              keyboardType="numeric"
              placeholder="0.00"
            />
          </View>
          <View style={s.fill}>
            <Input
              label="Current Stock"
              value={stockQuantity}
              onChangeText={setStockQuantity}
              keyboardType="numeric"
              placeholder="0"
            />
          </View>
        </View>

        <View style={[s.horizontal, s.gap12]}>
          <View style={s.fill}>
            <SelectField
              label="Category"
              value={category}
              options={categoryOptions}
              onChangeText={setCategory}
              allowNew
            />
          </View>
          <View style={s.fill}>
            <Input
              label="Reorder Level"
              value={reorderLevel}
              onChangeText={setReorderLevel}
              keyboardType="numeric"
              placeholder="5"
            />
          </View>
        </View>

        {/* Unit of Measure Selector */}
        <Text style={[styles.formLabel, s.text]}>Unit of Measure</Text>
        <View style={[styles.slabRow, s.mb14]}>
          {UNIT_OPTIONS.map((u) => (
            <TouchableOpacity
              key={u}
              style={[
                styles.slabBtn,
                unit.toUpperCase() === u ? s.fillSelected : [s.fillInput, s.lineInput],
              ]}
              onPress={() => setUnit(u)}
            >
              <Text
                style={[s.size12, s.weight700, unit.toUpperCase() === u ? s.textSelected : s.text]}
              >
                {u}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Collapsible Section 1: Barcode, SKU & GST */}
        <TouchableOpacity
          style={s.sectionGroupToggle}
          onPress={() => setShowTaxDetails((v) => !v)}
          accessibilityRole="button"
        >
          <View style={[s.row, s.gap8]}>
            <IconifyIcon name="lucide:scan-barcode" size={16} color={colors.primary} />
            <Text style={s.sectionGroupTitle}>Barcode, SKU & GST Tax</Text>
          </View>
          <IconifyIcon name={showTaxDetails ? 'lucide:chevron-up' : 'lucide:chevron-down'} size={18} color={colors.textSecondary} />
        </TouchableOpacity>

        {showTaxDetails && (
          <View style={s.mb8}>
            <View style={[s.horizontal, s.gap12]}>
              <View style={s.fill}>
                <Input
                  label="SKU Code"
                  value={sku}
                  onChangeText={setSku}
                  placeholder="e.g. ACT-001"
                />
              </View>
              <View style={s.fill}>
                <Input
                  label="HSN Code"
                  value={hsnCode}
                  onChangeText={setHsnCode}
                  placeholder="e.g. 8708"
                />
              </View>
            </View>

            {/* Barcode Input with Embedded Camera Trigger */}
            <View style={s.mb14}>
              <Text style={[styles.formLabel, s.text]}>Barcode (EAN-13 / UPC / Code128)</Text>
              <View style={[styles.barcodeInputRow, s.fillInput, s.lineInput]}>
                <TextInput
                  placeholder="Scan or type barcode..."
                  placeholderTextColor={colors.textTertiary}
                  value={barcode}
                  onChangeText={setBarcode}
                  style={[styles.barcodeTextInput, s.text]}
                />
                <TouchableOpacity
                  style={[styles.barcodeScanBtn, s.fillPrimary]}
                  onPress={handleOpenBarcodeScanner}
                  activeOpacity={0.8}
                >
                  <IconifyIcon name="lucide:camera" size={16} color={colors.onPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={[styles.formLabel, s.text]}>GST Tax Slab</Text>
            <View style={[styles.slabRow, s.mb14]}>
              {TAX_SLABS.map((slab) => (
                <TouchableOpacity
                  key={slab}
                  style={[
                    styles.slabBtn,
                    taxSlab === slab ? s.fillSelected : [s.fillInput, s.lineInput],
                  ]}
                  onPress={() => setTaxSlab(slab)}
                >
                  <Text
                    style={[s.size12, s.weight700, taxSlab === slab ? s.textSelected : s.text]}
                  >
                    {slab}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Collapsible Section 2: Cost, Wholesale, Supplier & BOM */}
        <TouchableOpacity
          style={s.sectionGroupToggle}
          onPress={() => setShowAdvancedDetails((v) => !v)}
          accessibilityRole="button"
        >
          <View style={[s.row, s.gap8]}>
            <IconifyIcon name="lucide:layers" size={16} color={colors.primary} />
            <Text style={s.sectionGroupTitle}>Cost, Wholesale, Supplier & Recipe</Text>
          </View>
          <IconifyIcon name={showAdvancedDetails ? 'lucide:chevron-up' : 'lucide:chevron-down'} size={18} color={colors.textSecondary} />
        </TouchableOpacity>

        {showAdvancedDetails && (
          <View style={s.mb8}>
            <View style={[s.horizontal, s.gap12]}>
              <View style={s.fill}>
                <Input
                  label="Cost Price (₹)"
                  value={costPrice}
                  onChangeText={setCostPrice}
                  keyboardType="numeric"
                  placeholder="0.00"
                />
              </View>
              <View style={s.fill}>
                <Input
                  label="Wholesale (₹)"
                  value={wholesalePrice}
                  onChangeText={setWholesalePrice}
                  keyboardType="numeric"
                  placeholder="Optional"
                />
              </View>
            </View>

            <Input
              label="Wholesale Min Qty"
              value={wholesaleMinQty}
              onChangeText={setWholesaleMinQty}
              keyboardType="numeric"
              placeholder="10"
            />

            <SelectField
              label="Supplier"
              value={supplierId}
              options={[{ value: '', label: 'No supplier' }, ...suppliers.map((p) => ({ value: p.id, label: p.name, detail: p.phone }))]}
              onChangeText={setSupplierId}
            />

            {/* Item Classification Type */}
            <Text style={[styles.formLabel, s.text]}>Item Classification</Text>
            <View style={styles.typeRow}>
              {(['trading_good', 'manufactured', 'raw_material'] as ItemType[]).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[
                    styles.typeBtn,
                    itemType === t ? s.fillSelected : [s.fillInput, s.lineInput],
                  ]}
                  onPress={() => setItemType(t)}
                >
                  <Text style={[s.size12, s.weight700, itemType === t ? s.textSelected : s.text]}>
                    {t === 'trading_good' ? 'Trading Good' : t === 'manufactured' ? 'Manufactured' : 'Raw Material'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Bill of Materials (BOM) Recipe Builder */}
            {itemType === 'manufactured' && (
              <View style={[styles.bomContainer, s.fillSurface, s.line]}>
                <View style={[s.row, s.gap6, s.mb8]}>
                  <IconifyIcon name="lucide:sparkles" size={16} color={colors.primary} />
                  <Text style={[styles.bomTitle, s.text]}>Recipe / Bill of Materials (BOM)</Text>
                </View>
                <Text style={[styles.bomDesc, s.textMuted]}>
                  Add raw material or trading components deducted whenever 1 unit of this finished item is produced.
                </Text>

                {bom.length > 0 ? (
                  <View style={styles.bomList}>
                    {bom.map((b, idx) => {
                      const compProduct = products.find((p) => p.id === b.componentProductId);
                      return (
                        <View
                          key={b.componentProductId + idx}
                          style={[styles.bomItemRow, s.line, s.fillCard]}
                        >
                          <View style={s.fill}>
                            <Text style={[styles.bomItemName, s.text]}>
                              {compProduct?.name || 'Unknown Component'}
                            </Text>
                            <Text style={[styles.bomItemMeta, s.textMuted]}>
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
                  <Text style={[styles.bomEmptyText, s.textFaint]}>
                    No component items added yet. Select a raw material below.
                  </Text>
                )}

                {availableBomCandidates.length > 0 ? (
                  <View style={[styles.bomAddSection, s.divided]}>
                    <SelectField
                      label="Component"
                      value={selectedBomCandidateId}
                      options={availableBomCandidates.map((c) => ({
                        value: c.id,
                        label: c.name,
                        detail: `${c.stockQuantity} ${c.unit || 'PCS'} in stock`,
                      }))}
                      onChangeText={setSelectedBomCandidateId}
                    />

                    <View style={styles.bomAddInputsRow}>
                      <View style={s.fill}>
                        <Input
                          label="Qty Required"
                          value={bomQtyRequired}
                          {...field('bomQty', setBomQtyRequired)}
                          keyboardType="numeric"
                          placeholder="1"
                          containerStyle={s.mb0}
                        />
                      </View>
                      <Button
                        title="+ Add to Recipe"
                        variant="secondary"
                        size="sm"
                        style={[s.selfEnd, s.h48]}
                        onPress={handleAddBomItem}
                      />
                    </View>
                  </View>
                ) : (
                  <Text style={[styles.bomEmptyText, s.textWarning]}>
                    No raw materials or trading goods available to link. Add raw materials first.
                  </Text>
                )}
              </View>
            )}
          </View>
        )}

        <Button
          title={editingId ? 'Save Changes' : 'Create Product'}
          variant="primary"
          style={s.mt16}
          onPress={handleSaveProduct}
        />

        {editingId && (
          <Button
            title="Delete Product"
            icon={<IconifyIcon name="lucide:trash-2" size={14} color={colors.danger} />}
            variant="ghost"
            style={s.mt8}
            textStyle={s.textDanger}
            onPress={() => handleDeleteProduct(editingId, name)}
          />
        )}
      </Modal>

      {/* Document Scanner Fullscreen Review Modal */}
      {scanResult && (
        <RNModal
          visible={reviewModalVisible}
          animationType="slide"
          onRequestClose={() => setReviewModalVisible(false)}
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
        </RNModal>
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
