import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Platform,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Product, type ItemType, type BOMItem } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { promptProductImageOptions } from '../lib/imagePickerHelper';

export const ProductsScreen: React.FC = () => {
  const { products, suppliers, addProduct, updateProduct, deleteProduct, colors, themeMode } = useAppStore();

  const isDarkMode = colors.statusBarStyle === 'light-content';

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');

  // Form Fields State
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('General');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [wholesaleMinQty, setWholesaleMinQty] = useState('10');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('10');
  const [unit, setUnit] = useState('pcs');
  const [itemType, setItemType] = useState<ItemType>('trading_good');
  const [supplierId, setSupplierId] = useState('');
  const [bom, setBom] = useState<BOMItem[]>([]);
  const [imageUrl, setImageUrl] = useState('');

  // Category filter pills
  const categories = ['All', 'Low Stock', 'Hot Sales Items', 'Recent Orders', 'Recommended'];

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.sku.toLowerCase().includes(searchQuery.toLowerCase());
    if (activeCategory === 'Low Stock') {
      return matchesSearch && p.stockQuantity <= p.reorderLevel;
    }
    return matchesSearch;
  });

  const rawMaterials = products.filter((p) => p.itemType === 'raw_material' || p.itemType === 'trading_good');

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
    setReorderLevel('10');
    setUnit('pcs');
    setItemType('trading_good');
    setSupplierId(suppliers[0]?.id || '');
    setBom([]);
    setImageUrl('');
    setModalVisible(true);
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
    setModalVisible(true);
  };

  const handleSave = () => {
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
      updateProduct(editingId, productPayload);
    } else {
      addProduct(productPayload);
    }

    setModalVisible(false);
  };

  const handleDelete = (id: string, prodName: string) => {
    setModalVisible(false);
    // iOS cannot show the confirmation while the edit sheet is still closing
    setTimeout(() => Alert.alert(
      'Delete Product',
      `Are you sure you want to delete ${prodName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteProduct(id);
          },
        },
      ]
    ), Platform.OS === 'ios' ? 400 : 0);
  };

  const addBOMComponent = (compProductId: string) => {
    if (bom.some((b) => b.componentProductId === compProductId)) return;
    setBom((prev) => [...prev, { componentProductId: compProductId, quantity: 1 }]);
  };

  const updateBOMQty = (compProductId: string, qtyStr: string) => {
    const qty = parseFloat(qtyStr) || 0;
    setBom((prev) =>
      prev.map((b) => (b.componentProductId === compProductId ? { ...b, quantity: qty } : b))
    );
  };

  const removeBOMComponent = (compProductId: string) => {
    setBom((prev) => prev.filter((b) => b.componentProductId !== compProductId));
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Product Catalog ({products.length})</Text>
          <Button title="+ Add Item" size="sm" onPress={openAddModal} />
        </View>

        {/* Search Bar */}
        <View style={[styles.searchBar, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
          <IconifyIcon name="bitcoin-icons:search-outline" size={18} color={colors.textTertiary} />
          <TextInput
            placeholder="Search Product Name or SKU..."
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={{ color: colors.textSecondary }}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Product Category Horizontal Filter Pills */}
        <Text style={[styles.categoryHeading, { color: colors.textSecondary }]}>Product Categories</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoriesRow}>
          {categories.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryPill,
                  {
                    backgroundColor: isActive ? colors.primary : colors.inputBg,
                    borderColor: isActive ? colors.primary : colors.inputBorder,
                  },
                ]}
                onPress={() => setActiveCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryText,
                    {
                      color: isActive ? (isDarkMode ? '#09090B' : '#FFFFFF') : colors.textSecondary,
                      fontWeight: isActive ? '700' : '500',
                    },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Products List */}
        {filteredProducts.length === 0 ? (
          <EmptyState
            title="No matching products found"
            description="Try searching with a different SKU or name, or add a new product."
            actionLabel="+ Add Product"
            onAction={openAddModal}
          />
        ) : (
          filteredProducts.map((p) => {
            const isLowStock = p.stockQuantity <= p.reorderLevel;

            return (
              <Card key={p.id} style={styles.productCard}>
                <View style={styles.cardHeader}>
                  <TouchableOpacity
                    style={[styles.thumbBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
                    onPress={() => {
                      promptProductImageOptions((newUri) => {
                        updateProduct(p.id, { imageUrl: newUri || '' });
                      }, !!p.imageUrl);
                    }}
                    activeOpacity={0.7}
                  >
                    {p.imageUrl ? (
                      <Image source={{ uri: p.imageUrl }} style={styles.thumbImg} />
                    ) : (
                      <IconifyIcon name="lucide:box" size={24} color={colors.textSecondary} />
                    )}
                  </TouchableOpacity>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.prodName, { color: colors.text }]}>{p.name}</Text>
                    <Text style={[styles.prodSku, { color: colors.textSecondary }]}>SKU: {p.sku}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                      {isLowStock ? (
                        <Badge label="HIGH RISK" variant="danger" style={{ marginRight: 6 }} />
                      ) : (
                        <Badge label="IN STOCK" variant="success" style={{ marginRight: 6 }} />
                      )}
                      <Badge
                        label={p.itemType === 'raw_material' ? 'Raw Mat' : p.itemType === 'manufactured' ? 'Manufactured' : 'Trading'}
                        variant="neutral"
                      />
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.priceVal, { color: colors.text }]}>₹{p.sellingPrice}</Text>
                    <Text style={[styles.stockText, { color: colors.textSecondary }]}>
                      {p.stockQuantity} {p.unit || 'pcs'}
                    </Text>
                  </View>
                </View>

                <View style={[styles.cardFooter, { borderTopColor: colors.divider }]}>
                  <Text style={[styles.costText, { color: colors.textTertiary }]}>Cost: ₹{p.costPrice}</Text>

                  <View style={styles.actionBtns}>
                    <TouchableOpacity onPress={() => openEditModal(p)} style={styles.btnIcon}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <IconifyIcon name="lucide:edit-3" size={14} color={colors.primary} />
                        <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13, marginLeft: 4 }}>Edit</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Add / Edit Product Modal */}
      <Modal
        visible={modalVisible}
        title={editingId ? 'Edit Product SKU' : 'Create New Product'}
        onClose={() => setModalVisible(false)}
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

        <Input label="Product Name" value={name} onChangeText={setName} placeholder="e.g. Sanpellegrino Aranciata 330ml" />
        <Input label="SKU / Barcode" value={sku} onChangeText={setSku} placeholder="SKU-12345678" />
        <Input label="Category" value={category} onChangeText={setCategory} placeholder="Beverages" />

        <Text style={[styles.formLabel, { color: colors.textSecondary }]}>Item Classification</Text>
        <View style={styles.typeRow}>
          {[
            { id: 'trading_good', label: 'Trading Good' },
            { id: 'manufactured', label: 'Manufactured (BOM)' },
            { id: 'raw_material', label: 'Raw Material' },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[
                styles.typeChip,
                { backgroundColor: itemType === t.id ? colors.primary : colors.inputBg },
              ]}
              onPress={() => setItemType(t.id as ItemType)}
            >
              <Text
                style={{
                  color: itemType === t.id ? (isDarkMode ? '#09090B' : '#FFFFFF') : colors.text,
                  fontSize: 11,
                  fontWeight: '600',
                }}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.rowInputs}>
          <Input
            label="Cost Price (₹)"
            value={costPrice}
            onChangeText={setCostPrice}
            keyboardType="numeric"
            containerStyle={{ flex: 1, marginRight: 6 }}
          />
          <Input
            label="Selling Price (₹)"
            value={sellingPrice}
            onChangeText={setSellingPrice}
            keyboardType="numeric"
            containerStyle={{ flex: 1, marginLeft: 6 }}
          />
        </View>

        <View style={styles.rowInputs}>
          <Input
            label="Wholesale Price (₹)"
            value={wholesalePrice}
            onChangeText={setWholesalePrice}
            keyboardType="numeric"
            placeholder="Optional"
            containerStyle={{ flex: 1, marginRight: 6 }}
          />
          <Input
            label="Wholesale Min Qty"
            value={wholesaleMinQty}
            onChangeText={setWholesaleMinQty}
            keyboardType="numeric"
            containerStyle={{ flex: 1, marginLeft: 6 }}
          />
        </View>

        <View style={styles.rowInputs}>
          <Input
            label="Initial Stock Qty"
            value={stockQuantity}
            onChangeText={setStockQuantity}
            keyboardType="numeric"
            containerStyle={{ flex: 1, marginRight: 6 }}
          />
          <Input
            label="Reorder Level"
            value={reorderLevel}
            onChangeText={setReorderLevel}
            keyboardType="numeric"
            containerStyle={{ flex: 1, marginLeft: 6 }}
          />
        </View>

        {itemType === 'manufactured' && (
          <Card style={styles.bomCard}>
            <Text style={[styles.bomTitle, { color: colors.text }]}>Bill of Materials (BOM Recipe)</Text>
            <Text style={[styles.bomMeta, { color: colors.textSecondary }]}>
              Select raw materials consumed to produce 1 unit of this item.
            </Text>

            {bom.map((b) => {
              const comp = products.find((p) => p.id === b.componentProductId);
              return (
                <View key={b.componentProductId} style={styles.bomItemRow}>
                  <Text style={{ flex: 1, color: colors.text, fontSize: 13 }}>{comp?.name || 'Raw Component'}</Text>
                  <Input
                    value={String(b.quantity)}
                    onChangeText={(v) => updateBOMQty(b.componentProductId, v)}
                    keyboardType="numeric"
                    containerStyle={{ width: 60, marginBottom: 0 }}
                  />
                  <TouchableOpacity onPress={() => removeBOMComponent(b.componentProductId)} style={{ marginLeft: 8 }}>
                    <Text style={{ color: colors.danger, fontWeight: '700' }}>✕</Text>
                  </TouchableOpacity>
                </View>
              );
            })}

            <Text style={[styles.formLabel, { color: colors.textSecondary, marginTop: 10 }]}>Add Raw Material Component:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {rawMaterials.map((r) => (
                <TouchableOpacity
                  key={r.id}
                  style={[styles.rawChip, { backgroundColor: colors.inputBg }]}
                  onPress={() => addBOMComponent(r.id)}
                >
                  <Text style={{ color: colors.text, fontSize: 12 }}>+ {r.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Card>
        )}

        <Button title={editingId ? 'Save Changes' : 'Create Product'} onPress={handleSave} style={{ marginTop: 16 }} />

        {editingId && (
          <Button
            title="Delete Product"
            icon={<IconifyIcon name="lucide:trash-2" size={14} color={colors.danger} />}
            variant="ghost"
            style={{ marginTop: 8 }}
            textStyle={{ color: colors.danger }}
            onPress={() => handleDelete(editingId, name)}
          />
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 80,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  searchBar: {
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    marginLeft: 8,
  },
  categoryHeading: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  categoriesRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  categoryText: {
    fontSize: 13,
  },
  productCard: {
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  thumbBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
    resizeMode: 'cover',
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
  prodName: {
    fontSize: 15,
    fontWeight: '700',
  },
  prodSku: {
    fontSize: 12,
    marginTop: 1,
  },
  priceVal: {
    fontSize: 16,
    fontWeight: '800',
  },
  stockText: {
    fontSize: 12,
    marginTop: 2,
  },
  costText: {
    fontSize: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F5',
  },
  actionBtns: {
    flexDirection: 'row',
  },
  btnIcon: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  typeRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  typeChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    marginRight: 4,
  },
  rowInputs: {
    flexDirection: 'row',
  },
  bomCard: {
    marginTop: 10,
    padding: 12,
  },
  bomTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  bomMeta: {
    fontSize: 12,
    marginBottom: 8,
  },
  bomItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  rawChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    marginRight: 6,
  },
});
