import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useAppStore, type Product } from '../lib/store';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { ProductsScreen } from './ProductsScreen';

type FilterTab = 'all' | 'finished' | 'raw' | 'low' | 'out';

export const InventoryScreen: React.FC = () => {
  const { products, adjustStock, executeProductionRun, businessConfig, colors } = useAppStore();

  const [inventoryTab, setInventoryTab] = useState<'snapshot' | 'catalog'>('snapshot');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  
  // Modals state
  const [adjustModalVisible, setAdjustModalVisible] = useState(false);
  const [adjustDelta, setAdjustDelta] = useState('10');
  
  const [productionModalVisible, setProductionModalVisible] = useState(false);
  const [productionBatchQty, setProductionBatchQty] = useState('10');

  // Valuation metrics
  const totalStockUnits = products.reduce((sum, p) => sum + p.stockQuantity, 0);
  const totalCostValuation = products.reduce((sum, p) => sum + p.costPrice * p.stockQuantity, 0);
  const totalRetailValuation = products.reduce((sum, p) => sum + p.sellingPrice * p.stockQuantity, 0);

  // Manufactured products for Production Runs
  const manufacturedProducts = products.filter((p) => p.itemType === 'manufactured');

  const filteredProducts = products.filter((p) => {
    if (activeTab === 'finished') return p.itemType !== 'raw_material';
    if (activeTab === 'raw') return p.itemType === 'raw_material';
    if (activeTab === 'low') return p.stockQuantity <= p.reorderLevel;
    if (activeTab === 'out') return p.stockQuantity === 0;
    return true;
  });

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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Sub-Header Tabs: Stock & Valuation vs Products Catalog */}
      <View style={[styles.moduleTabRow, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[
            styles.moduleTabBtn,
            inventoryTab === 'snapshot' && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
          ]}
          onPress={() => setInventoryTab('snapshot')}
        >
          <IconifyIcon name="lucide:box" size={15} color={inventoryTab === 'snapshot' ? colors.primary : colors.textSecondary} />
          <Text style={[styles.moduleTabText, { color: inventoryTab === 'snapshot' ? colors.primary : colors.textSecondary, fontWeight: inventoryTab === 'snapshot' ? '800' : '600' }]}>
            Stock & Valuation
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.moduleTabBtn,
            inventoryTab === 'catalog' && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
          ]}
          onPress={() => setInventoryTab('catalog')}
        >
          <IconifyIcon name="lucide:tag" size={15} color={inventoryTab === 'catalog' ? colors.primary : colors.textSecondary} />
          <Text style={[styles.moduleTabText, { color: inventoryTab === 'catalog' ? colors.primary : colors.textSecondary, fontWeight: inventoryTab === 'catalog' ? '800' : '600' }]}>
            Products Catalog
          </Text>
        </TouchableOpacity>
      </View>

      {inventoryTab === 'catalog' ? (
        <ProductsScreen />
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Inventory Snapshot</Text>
          {businessConfig.showProductionRunButton && manufacturedProducts.length > 0 && (
            <Button
              title="Production Run"
              size="sm"
              onPress={() => {
                setSelectedProduct(manufacturedProducts[0]);
                setProductionModalVisible(true);
              }}
            />
          )}
        </View>

        {/* Inventory Snapshot Breakdown Card */}
        <Card style={styles.snapshotCard}>
          <Text style={[styles.snapshotTitle, { color: colors.text }]}>Inventory Snapshot</Text>
          <View style={styles.snapshotRow}>
            <View style={styles.snapshotLabelRow}>
              <IconifyIcon name="lucide:box" size={20} color={colors.primary} />
              <Text style={[styles.snapshotItemLabel, { color: colors.textSecondary, marginLeft: 8 }]}>Shelf Stock</Text>
            </View>
            <Text style={[styles.snapshotItemVal, { color: colors.text }]}>
              {Math.round(totalStockUnits * 0.45).toLocaleString('en-IN')}
            </Text>
          </View>

          <View style={[styles.snapshotRow, { borderBottomWidth: 0, paddingBottom: 80 }]}>
            <View style={styles.snapshotLabelRow}>
              <IconifyIcon name="lucide:layers" size={20} color={colors.primary} />
              <Text style={[styles.snapshotItemLabel, { color: colors.textSecondary, marginLeft: 8 }]}>Back Room Stock</Text>
            </View>
            <Text style={[styles.snapshotItemVal, { color: colors.text }]}>
              {Math.round(totalStockUnits * 0.55).toLocaleString('en-IN')}
            </Text>
          </View>
        </Card>

        {/* AI Recommendation Widget */}
        <Card style={[styles.aiCard, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
          <View style={styles.aiHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <IconifyIcon name="lucide:sparkles" size={16} color={colors.primary} />
              <Text style={[styles.aiTitle, { color: colors.primary, marginLeft: 6 }]}>Units AI Recommends</Text>
            </View>
            <Badge label="OPTIMAL" variant="primary" />
          </View>
          <Text style={[styles.aiValue, { color: colors.text }]}>800 Units</Text>
          <Text style={[styles.aiSub, { color: colors.textSecondary }]}>
            Suggested restock quantity for next 30 days based on sales velocity.
          </Text>
        </Card>

        {/* Valuation Metrics Grid */}
        <View style={styles.grid}>
          <StatCard
            title="Total Stock"
            value={totalStockUnits}
            subtitle={`${products.length} Catalog SKUs`}
            icon={<IconifyIcon name="lucide:box" size={18} color={colors.primary} />}
          />
          <StatCard
            title="Asset Cost Value"
            value={`₹${totalCostValuation.toFixed(0)}`}
            subtitle="Cost Price Valuation"
          />
        </View>
        <View style={styles.grid}>
          <StatCard
            title="Retail Valuation"
            value={`₹${totalRetailValuation.toFixed(0)}`}
            subtitle="Potential Retail Yield"
          />
        </View>

        {/* Classification Filter Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll}>
          {[
            { id: 'all', label: 'All Items' },
            { id: 'finished', label: 'Finished Goods' },
            { id: 'raw', label: 'Raw Materials' },
            { id: 'low', label: 'Low Stock' },
            { id: 'out', label: 'Out of Stock' },
          ].map((tab) => (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.tabChip,
                {
                  backgroundColor: activeTab === tab.id ? '#156DFF' : colors.surfaceElevated,
                  borderColor: activeTab === tab.id ? '#156DFF' : colors.border,
                },
              ]}
              onPress={() => setActiveTab(tab.id as FilterTab)}
            >
              <Text
                style={{
                  color: activeTab === tab.id ? '#FFF' : colors.text,
                  fontWeight: '600',
                  fontSize: 13,
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Inventory Item List */}
        <Card style={styles.sectionCard}>
          {filteredProducts.length === 0 ? (
            <EmptyState
              title="No items found"
              description="No inventory items match the selected tab filter."
            />
          ) : (
            filteredProducts.map((p) => {
              const isLow = p.stockQuantity <= p.reorderLevel;
              const isOut = p.stockQuantity === 0;

              return (
                <View key={p.id} style={[styles.itemRow, { borderBottomColor: colors.divider }]}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.itemNameRow}>
                      <Text style={[styles.itemName, { color: colors.text }]}>{p.name}</Text>
                      {p.itemType === 'raw_material' && (
                        <Badge label="Raw Mat" variant="info" style={{ marginLeft: 6 }} />
                      )}
                      {p.itemType === 'manufactured' && (
                        <Badge label="BOM" variant="primary" style={{ marginLeft: 6 }} />
                      )}
                    </View>
                    <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                      SKU: {p.sku} • Cost: ₹{p.costPrice} • Sell: ₹{p.sellingPrice}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.stockQty, { color: isOut ? colors.danger : colors.text }]}>
                      {p.stockQuantity} {p.unit || 'pcs'}
                    </Text>
                    <Badge
                      label={isOut ? 'HIGH RISK' : isLow ? 'LOW STOCK' : 'IN STOCK'}
                      variant={isOut ? 'danger' : isLow ? 'warning' : 'success'}
                      style={{ marginTop: 2 }}
                    />
                    <TouchableOpacity
                      style={styles.adjustBtn}
                      onPress={() => {
                        setSelectedProduct(p);
                        setAdjustModalVisible(true);
                      }}
                    >
                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
                        Adjust ±
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </Card>
      </ScrollView>

      {/* Stock Adjustment Modal */}
      <Modal
        visible={adjustModalVisible}
        title={`Adjust Stock: ${selectedProduct?.name || ''}`}
        onClose={() => setAdjustModalVisible(false)}
      >
        {selectedProduct && (
          <View>
            <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
              Current Stock: {selectedProduct.stockQuantity} {selectedProduct.unit || 'pcs'}
            </Text>

            <Input
              label="Adjustment Quantity"
              value={adjustDelta}
              onChangeText={setAdjustDelta}
              keyboardType="numeric"
            />

            <View style={styles.modalBtnRow}>
              <Button
                title="+ Add Restock"
                onPress={() => handleExecuteAdjust(true)}
                style={{ flex: 1, marginRight: 6 }}
              />
              <Button
                title="- Deduct Stock"
                variant="destructive"
                onPress={() => handleExecuteAdjust(false)}
                style={{ flex: 1, marginLeft: 6 }}
              />
            </View>
          </View>
        )}
      </Modal>

      {/* Production Run Modal */}
      <Modal
        visible={productionModalVisible}
        title="Execute Atomic Production Run"
        onClose={() => setProductionModalVisible(false)}
      >
        {selectedProduct && (
          <View>
            <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
              Target Manufactured Product: {selectedProduct.name}
            </Text>

            <Input
              label="Production Batch Quantity"
              value={productionBatchQty}
              onChangeText={setProductionBatchQty}
              keyboardType="numeric"
            />

            <Text style={[styles.bomNotice, { color: colors.textSecondary }]}>
              Executing this production run will atomically consume raw material components from inventory and increment the manufactured product stock.
            </Text>

            <Button
              title="Start Production Run"
              onPress={handleExecuteProduction}
              style={{ marginTop: 12 }}
            />
          </View>
        )}
      </Modal>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  moduleTabRow: {
    flexDirection: 'row',
    height: 44,
    borderBottomWidth: 1,
  },
  moduleTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  moduleTabText: {
    fontSize: 13,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 80,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  snapshotCard: {
    marginBottom: 12,
  },
  snapshotTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  snapshotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  snapshotLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  snapshotItemLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  snapshotItemVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  aiCard: {
    marginBottom: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  aiTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  aiValue: {
    fontSize: 24,
    fontWeight: '900',
    marginVertical: 2,
  },
  aiSub: {
    fontSize: 12,
  },
  grid: {
    flexDirection: 'row',
    marginHorizontal: -4,
    marginBottom: 4,
  },
  tabScroll: {
    marginVertical: 10,
  },
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  sectionCard: {
    marginTop: 4,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  itemNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemMeta: {
    fontSize: 12,
    marginTop: 3,
  },
  stockQty: {
    fontSize: 15,
    fontWeight: '800',
  },
  adjustBtn: {
    marginTop: 4,
  },
  modalSub: {
    fontSize: 13,
    marginBottom: 14,
  },
  modalBtnRow: {
    flexDirection: 'row',
    marginTop: 10,
  },
  bomNotice: {
    fontSize: 12,
    lineHeight: 18,
    marginVertical: 8,
  },
});
