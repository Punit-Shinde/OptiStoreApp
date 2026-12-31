import { useEffect } from 'react';
import { View, ScrollView, Modal as RNModal } from 'react-native';
import { BarcodeCamera } from '../../components/BarcodeCamera';
import { EmptyState } from '../../components/ui/EmptyState';
import { HeroCard } from '../../components/ui/HeroCard';
import { getAbsoluteMediaPath } from '../../lib/mediaEngine';
import { useAppStore } from '../../lib/store';
import { inventoryStyles as styles } from '../../styles/screens/inventory';
import { useStyles } from '../../styles/useStyles';
import { ScanReviewScreen } from '../ScanReviewScreen';
import { StockTabs } from './components/StockTabs';
import { StockSummary } from './components/StockSummary';
import { StockActions } from './components/StockActions';
import { ProductCard } from './components/ProductCard';
import { AdjustStockModal } from './components/AdjustStockModal';
import { ProductionModal } from './components/ProductionModal';
import { ProductFormModal } from './components/ProductFormModal';
import { useStockList } from './hooks/useStockList';
import { useProductForm } from './hooks/useProductForm';
import { useStockChange } from './hooks/useStockChange';
import { useBillScan } from './hooks/useBillScan';
import { useSegmentSwipe } from './hooks/useSegmentSwipe';

interface InventoryScreenProps {
  /** Opened from a Home button */
  startWith?: 'add-product' | 'scan-bill';
  onStarted?: () => void;
}

/** Products, stock levels and supplier bill scanning */
export function InventoryScreen({ startWith, onStarted }: InventoryScreenProps) {
  const { reloadFromDatabase, t } = useAppStore();
  const { s } = useStyles();

  const stockList = useStockList();
  const productForm = useProductForm();
  const stockChange = useStockChange();
  const billScan = useBillScan();
  const segmentSwipe = useSegmentSwipe(stockList, productForm, stockChange, billScan);
  const { filteredProducts, searchQuery, expandedProductId } = stockList;
  const { openAddModal, cameraVisible, isScanningActive, handleBarcodeScanned, setCameraVisible } = productForm;
  const { scanResult, reviewModalVisible, setReviewModalVisible, setScanResult, handleTriggerScan } = billScan;
  const { panResponder } = segmentSwipe;

  useEffect(() => {
    if (!startWith) return;
    onStarted?.();
    if (startWith === 'add-product') openAddModal();
    else handleTriggerScan();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each request to open a form
  }, [startWith]);
  return (
    <View style={[styles.container, s.fillCanvas]} {...panResponder.panHandlers}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heroWrap}>
          <HeroCard picture="inventory" title={t.navigation.inventory} subtitle={t.hero.stock}>
            <StockTabs stockList={stockList} />
          </HeroCard>
        </View>

        {/* Metric Valuation Summary */}
        <StockSummary stockList={stockList} />

        {/* Action Header & Contextual Search */}
        <StockActions stockList={stockList} productForm={productForm} stockChange={stockChange} billScan={billScan} />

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
              const resolvedImageUri = product.imageUrl ? getAbsoluteMediaPath(product.imageUrl) : '';

              return (
                <ProductCard
                  key={product.id}
                  stockList={stockList}
                  productForm={productForm}
                  stockChange={stockChange}
                  product={product}
                  isLowStock={isLowStock}
                  isExpanded={isExpanded}
                  resolvedImageUri={resolvedImageUri}
                />
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Stock Adjustment Modal */}
      <AdjustStockModal stockChange={stockChange} />

      {/* Production Run Modal */}
      <ProductionModal stockChange={stockChange} />

      {/* Add / Edit Product Modal */}
      <ProductFormModal productForm={productForm} />

      {/* Document Scanner Fullscreen Review Modal */}
      {scanResult && (
        <RNModal visible={reviewModalVisible} animationType="slide" onRequestClose={() => setReviewModalVisible(false)}>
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
      <BarcodeCamera
        visible={cameraVisible}
        scanning={isScanningActive}
        onScanned={handleBarcodeScanned}
        onClose={() => setCameraVisible(false)}
      />
    </View>
  );
}
