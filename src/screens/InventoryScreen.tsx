import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  PanResponder,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Product, type ItemType, type BOMItem } from '../lib/store';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { scanAndParseDocument, type ScanResult } from '../lib/scannerEngine';
import { ScanReviewScreen } from './ScanReviewScreen';
import { promptProductImageOptions } from '../lib/imagePickerHelper';

export type InventorySegment = 'all' | 'low' | 'raw' | 'assemblies';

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
    colors,
    reloadFromDatabase,
  } = useAppStore();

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

  // Add / Edit Product Modal state
  const [productModalVisible, setProductModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('General');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [wholesaleMinQty, setWholesaleMinQty] = useState('10');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [unit, setUnit] = useState('pcs');
  const [itemType, setItemType] = useState<ItemType>('trading_good');
  const [supplierId, setSupplierId] = useState('');
  const [bom, setBom] = useState<BOMItem[]>([]);
  const [imageUrl, setImageUrl] = useState('');

  // Valuation metrics
  const totalStockUnits = products.reduce((sum, p) => sum + p.stockQuantity, 0);
  const totalCostValuation = products.reduce((sum, p) => sum + p.costPrice * p.stockQuantity, 0);
  const totalRetailValuation = products.reduce((sum, p) => sum + p.sellingPrice * p.stockQuantity, 0);
  const lowStockCount = products.filter((p) => p.stockQuantity <= p.reorderLevel).length;

  const manufacturedProducts = products.filter((p) => p.itemType === 'manufactured');
  const rawMaterials = products.filter((p) => p.itemType === 'raw_material' || p.itemType === 'trading_good');

  // Filter products by active segment and search query
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()));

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
    setCategory('General');
    setCostPrice('');
    setSellingPrice('');
    setWholesalePrice('');
    setWholesaleMinQty('10');
    setStockQuantity('0');
    setReorderLevel('5');
    setUnit('pcs');
    setItemType('trading_good');
    setSupplierId(suppliers[0]?.id || '');
    setBom([]);
    setImageUrl('');
    setProductModalVisible(true);
  };

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setSku(p.sku);
    setCategory(p.category || 'General');
    setCostPrice(String(p.costPrice));
    setSellingPrice(String(p.sellingPrice));
    setWholesalePrice(p.wholesalePrice ? String(p.wholesalePrice) : '');
    setWholesaleMinQty(p.wholesaleMinQty ? String(p.wholesaleMinQty) : '10');
    setStockQuantity(String(p.stockQuantity));
    setReorderLevel(String(p.reorderLevel));
    setUnit(p.unit || 'pcs');
    setItemType(p.itemType || 'trading_good');
    setSupplierId(p.supplierId || '');
    setBom(p.bom || []);
    setImageUrl(p.imageUrl || '');
    setProductModalVisible(true);
  };

  const handleSaveProduct = async () => {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Product name is required.');
      return;
    }

    const supplierObj = suppliers.find((s) => s.id === supplierId);

    const productPayload = {
      name,
      sku: sku || `SKU-${Date.now()}`,
      category,
      costPrice: parseFloat(costPrice) || 0,
      sellingPrice: parseFloat(sellingPrice) || 0,
      wholesalePrice: wholesalePrice ? parseFloat(wholesalePrice) : undefined,
      wholesaleMinQty: wholesaleMinQty ? parseInt(wholesaleMinQty) : 1,
      stockQuantity: parseInt(stockQuantity) || 0,
      reorderLevel: parseInt(reorderLevel) || 5,
      unit,
      itemType,
      supplierId,
      supplierName: supplierObj ? supplierObj.name : 'Default Vendor',
      bom: itemType === 'manufactured' ? bom : [],
      imageUrl: imageUrl || undefined,
    };

    if (editingId) {
      await updateProduct(editingId, productPayload);
    } else {
      await addProduct(productPayload);
    }

    setProductModalVisible(false);
  };

  const handleDeleteProduct = (id: string, prodName: string) => {
    Alert.alert(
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
    );
  };

  const handleExecuteAdjust = async (isAdd: boolean) => {
    if (!selectedProduct) return;
    const qty = parseInt(adjustDelta) || 0;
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
    const batchQty = parseInt(productionBatchQty) || 0;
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
    const segs: InventorySegment[] = ['all', 'low', 'raw'];
    if (businessConfig.allowManufacturedItems || manufacturedProducts.length > 0) {
      segs.push('assemblies');
    }
    return segs;
  }, [businessConfig.allowManufacturedItems, manufacturedProducts.length]);

  // Swipe Left / Right Gesture Handler to navigate between Inventory subpages
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          // Disable swipe while any modal is open
          if (
            productModalVisible ||
            adjustModalVisible ||
            productionModalVisible ||
            reviewModalVisible
          ) {
            return false;
          }

          // Trigger swipe only when horizontal gesture is clearly dominant (preserves vertical list scrolling)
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

          // 👉 SWIPE LEFT (finger drags left: dx < 0) -> Next Subpage Tab
          if (gestureState.dx < 0) {
            if (currentIndex >= 0 && currentIndex < availableSegments.length - 1) {
              setActiveSegment(availableSegments[currentIndex + 1]);
            }
          }
          // 👈 SWIPE RIGHT (finger drags right: dx > 0) -> Previous Subpage Tab
          else if (gestureState.dx > 0) {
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
    ]
  );

  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA';
  const primaryActiveText = isDarkMode ? '#09090B' : '#FFFFFF';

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
              All Products ({products.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeSegment === 'low' && { backgroundColor: '#EF4444' },
            ]}
            onPress={() => setActiveSegment('low')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {lowStockCount > 0 && <IconifyIcon name="lucide:alert-triangle" size={13} color={activeSegment === 'low' ? '#FFFFFF' : '#EF4444'} />}
              <Text style={[styles.segmentText, { color: activeSegment === 'low' ? '#FFFFFF' : colors.text }]}>
                Low Stock ({lowStockCount})
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeSegment === 'raw' && { backgroundColor: colors.primary },
            ]}
            onPress={() => setActiveSegment('raw')}
          >
            <Text style={[styles.segmentText, { color: activeSegment === 'raw' ? primaryActiveText : colors.text }]}>
              Raw Materials ({products.filter((p) => p.itemType === 'raw_material').length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeSegment === 'assemblies' && { backgroundColor: colors.primary },
            ]}
            onPress={() => setActiveSegment('assemblies')}
          >
            <Text style={[styles.segmentText, { color: activeSegment === 'assemblies' ? primaryActiveText : colors.text }]}>
              Assemblies ({manufacturedProducts.length})
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Metric Valuation Summary */}
        <View style={styles.metricsRow}>
          <StatCard
            title="Total Stock"
            value={`${totalStockUnits} pcs`}
            subtitle={`${products.length} SKUs`}
            icon={<IconifyIcon name="lucide:box" size={18} color={colors.primary} />}
          />
          <StatCard
            title="Cost Valuation"
            value={`₹${Math.round(totalCostValuation).toLocaleString('en-IN')}`}
            subtitle="Inventory Cost"
            icon={<IconifyIcon name="lucide:indian-rupee" size={18} color={colors.primary} />}
          />
        </View>

        {/* Action Header & Contextual Search */}
        <View style={styles.actionHeader}>
          <View style={[styles.searchBar, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <IconifyIcon name="lucide:search" size={17} color={colors.textTertiary} />
            <TextInput
              placeholder="Search product name, SKU, or category..."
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
              return (
                <Card key={product.id} style={styles.productCard}>
                  <View style={styles.productHeader}>
                    {/* Clickable Product Thumbnail */}
                    <TouchableOpacity
                      style={[
                        styles.productThumbWrap,
                        { backgroundColor: colors.inputBg, borderColor: colors.border },
                      ]}
                      onPress={() => {
                        promptProductImageOptions((newUri) => {
                          updateProduct(product.id, { imageUrl: newUri || '' });
                        }, !!product.imageUrl);
                      }}
                      activeOpacity={0.7}
                    >
                      {product.imageUrl ? (
                        <Image source={{ uri: product.imageUrl }} style={styles.productThumbImg} />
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
                        SKU: {product.sku} • {product.category || 'General'}
                        {product.itemType === 'manufactured' && ' • BOM Assembly'}
                        {product.itemType === 'raw_material' && ' • Raw Material'}
                      </Text>
                    </View>

                    <Badge
                      label={`${product.stockQuantity} ${product.unit || 'pcs'}`}
                      variant={product.stockQuantity === 0 ? 'danger' : isLowStock ? 'warning' : 'neutral'}
                    />
                  </View>

                  <View style={styles.priceRow}>
                    <View>
                      <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Cost / Unit</Text>
                      <Text style={[styles.priceVal, { color: colors.text }]}>₹{product.costPrice}</Text>
                    </View>
                    <View>
                      <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Retail Price</Text>
                      <Text style={[styles.priceVal, { color: colors.primary }]}>₹{product.sellingPrice}</Text>
                    </View>
                    {product.wholesalePrice ? (
                      <View>
                        <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Wholesale</Text>
                        <Text style={[styles.priceVal, { color: colors.success }]}>₹{product.wholesalePrice}</Text>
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
                        <Text style={[styles.cardActionText, { color: colors.success }]}>Produce</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={styles.cardActionBtn}
                      onPress={() => openEditModal(product)}
                    >
                      <IconifyIcon name="lucide:edit-3" size={14} color={colors.textSecondary} />
                      <Text style={[styles.cardActionText, { color: colors.textSecondary }]}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.cardActionBtn}
                      onPress={() => handleDeleteProduct(product.id, product.name)}
                    >
                      <IconifyIcon name="lucide:trash-2" size={14} color={colors.danger} />
                      <Text style={[styles.cardActionText, { color: colors.danger }]}>Delete</Text>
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
          Current Stock: {selectedProduct?.stockQuantity} {selectedProduct?.unit || 'pcs'}
        </Text>
        <Input
          label="Adjustment Quantity"
          value={adjustDelta}
          onChangeText={setAdjustDelta}
          keyboardType="numeric"
          placeholder="10"
        />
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
        title={`Produce Batch: ${selectedProduct?.name || ''}`}
        onClose={() => setProductionModalVisible(false)}
      >
        <Text style={[styles.modalDesc, { color: colors.textSecondary }]}>
          Deducts component BOM raw materials and produces finished goods.
        </Text>
        <Input
          label="Batch Quantity to Produce"
          value={productionBatchQty}
          onChangeText={setProductionBatchQty}
          keyboardType="numeric"
          placeholder="10"
        />
        <Button
          title="Execute Production Run"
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
        {/* Product Photo Selector */}
        <View style={styles.modalImageSection}>
          <TouchableOpacity
            style={[
              styles.modalImagePicker,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
            ]}
            onPress={() => {
              promptProductImageOptions((newUri) => {
                setImageUrl(newUri || '');
              }, !!imageUrl);
            }}
            activeOpacity={0.7}
          >
            {imageUrl ? (
              <Image source={{ uri: imageUrl }} style={styles.modalImagePreview} />
            ) : (
              <View style={styles.modalImagePlaceholder}>
                <IconifyIcon name="lucide:camera" size={24} color={colors.primary} />
                <Text style={[styles.modalImagePlaceholderText, { color: colors.text }]}>
                  Tap to Add Product Photo
                </Text>
                <Text style={[styles.modalImageSubText, { color: colors.textSecondary }]}>
                  Camera or Photo Gallery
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
        <Input
          label="SKU Code"
          value={sku}
          onChangeText={setSku}
          placeholder="e.g. ACT-001"
        />
        <Input
          label="Category"
          value={category}
          onChangeText={setCategory}
          placeholder="e.g. Seat Covers"
        />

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
});
