import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useAppStore, type Product, type ItemType, type BOMItem } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';

export const ProductsScreen: React.FC = () => {
  const { products, suppliers, addProduct, updateProduct, deleteProduct, colors } = useAppStore();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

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

  // BOM picker state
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
    };

    if (editingId) {
      updateProduct(editingId, productPayload);
    } else {
      addProduct(productPayload);
    }

    setModalVisible(false);
  };

  const handleDelete = (id: string, prodName: string) => {
    Alert.alert(
      'Delete Product',
      `Are you sure you want to delete ${prodName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteProduct(id),
        },
      ]
    );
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
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Products Catalog ({products.length})</Text>
          <Button title="+ Add Product" size="sm" onPress={openAddModal} />
        </View>

        {/* Product Cards List */}
        {products.length === 0 ? (
          <EmptyState
            title="Product catalog is empty"
            description="Start building your catalog by adding your first SKU."
            actionLabel="+ Add Product"
            onAction={openAddModal}
          />
        ) : (
          products.map((p) => (
            <Card key={p.id} style={styles.productCard}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.prodName, { color: colors.text }]}>{p.name}</Text>
                  <Text style={[styles.prodSku, { color: colors.textSecondary }]}>SKU: {p.sku}</Text>
                </View>
                <Badge
                  label={p.itemType === 'raw_material' ? 'Raw Mat' : p.itemType === 'manufactured' ? 'Manufactured' : 'Trading Good'}
                  variant={p.itemType === 'raw_material' ? 'info' : p.itemType === 'manufactured' ? 'primary' : 'neutral'}
                />
              </View>

              <View style={[styles.priceGrid, { backgroundColor: colors.surfaceElevated }]}>
                <View>
                  <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Cost Price</Text>
                  <Text style={[styles.priceVal, { color: colors.text }]}>₹{p.costPrice}</Text>
                </View>
                <View>
                  <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Retail Price</Text>
                  <Text style={[styles.priceVal, { color: colors.primary }]}>₹{p.sellingPrice}</Text>
                </View>
                {p.wholesalePrice ? (
                  <View>
                    <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Wholesale Rate</Text>
                    <Text style={[styles.priceVal, { color: colors.success }]}>₹{p.wholesalePrice}</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.cardFooter}>
                <Text style={[styles.stockText, { color: colors.textSecondary }]}>
                  Stock: <Text style={{ color: colors.text, fontWeight: '700' }}>{p.stockQuantity} {p.unit || 'pcs'}</Text>
                </Text>

                <View style={styles.actionBtns}>
                  <TouchableOpacity onPress={() => openEditModal(p)} style={styles.btnIcon}>
                    <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(p.id, p.name)} style={[styles.btnIcon, { marginLeft: 12 }]}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13 }}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Add / Edit Product Modal */}
      <Modal
        visible={modalVisible}
        title={editingId ? 'Edit Product SKU' : 'Create New Product'}
        onClose={() => setModalVisible(false)}
      >
        <Input label="Product Name" value={name} onChangeText={setName} placeholder="e.g. Activa Seat Cover" />
        <Input label="SKU / Barcode" value={sku} onChangeText={setSku} placeholder="ACT-001" />
        <Input label="Category" value={category} onChangeText={setCategory} placeholder="Seat Covers" />

        {/* Item Type Picker */}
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
              <Text style={{ color: itemType === t.id ? '#FFF' : colors.text, fontSize: 11, fontWeight: '600' }}>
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

        {/* Visual BOM Recipe Builder for Manufactured Items */}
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
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  productCard: {
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  prodName: {
    fontSize: 16,
    fontWeight: '700',
  },
  prodSku: {
    fontSize: 12,
    marginTop: 2,
  },
  priceGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 10,
    borderRadius: 12,
    marginVertical: 8,
  },
  priceLabel: {
    fontSize: 11,
  },
  priceVal: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  stockText: {
    fontSize: 13,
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
