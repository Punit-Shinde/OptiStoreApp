import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  SafeAreaView,
  TextInput,
  Platform,
  StatusBar,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Product } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getAbsoluteMediaPath } from '../lib/mediaEngine';
import type { ScanResult, ParsedBillItem } from '../lib/scannerEngine';
import { getDatabase, getCurrentFinancialYear } from '../lib/db';
import * as Crypto from 'expo-crypto';

export interface ScanReviewScreenProps {
  scanResult: ScanResult;
  onClose: () => void;
  onSaved: () => void;
}

export const ScanReviewScreen: React.FC<ScanReviewScreenProps> = ({
  scanResult,
  onClose,
  onSaved,
}) => {
  const { colors, products, suppliers, reloadFromDatabase } = useAppStore();

  const isAutoParsed = scanResult.mode === 'AUTO_PARSED';
  const relativeImagePath = isAutoParsed ? scanResult.data.relativeImagePath : scanResult.relativeImagePath;
  const absoluteImageUri = getAbsoluteMediaPath(relativeImagePath);

  // Zoom Preview Modal
  const [zoomModalVisible, setZoomModalVisible] = useState(false);

  // Mode A: High-Confidence State
  const [gstin, setGstin] = useState(isAutoParsed ? scanResult.data.gstin || '' : '');
  const [invoiceDate, setInvoiceDate] = useState(isAutoParsed ? scanResult.data.invoiceDate || '' : '');
  const [invoiceNumber, setInvoiceNumber] = useState(isAutoParsed ? scanResult.data.invoiceNumber || '' : '');
  const [selectedSupplierId, setSelectedSupplierId] = useState(
    // Never guess between suppliers, as the due would go to the wrong one
    suppliers.length === 1 ? suppliers[0].id : ''
  );
  const [reviewItems, setReviewItems] = useState<ParsedBillItem[]>(
    isAutoParsed ? scanResult.data.items : []
  );

  // Mode B: Kaccha Slip Fallback State
  const [fallbackTab, setFallbackTab] = useState<'voucher' | 'itemized'>('voucher');
  const [voucherAmount, setVoucherAmount] = useState('');
  const [voucherMemoNo, setVoucherMemoNo] = useState('');
  const [voucherPaymentStatus, setVoucherPaymentStatus] = useState<'UNPAID' | 'PAID_CASH'>('UNPAID');

  // Itemized Fast Entry State (Mode B)
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || '');
  const [itemizedQty, setItemizedQty] = useState('10');
  const [itemizedRate, setItemizedRate] = useState('100');

  const isDarkMode = colors.statusBarStyle === 'light-content';
  const primaryActiveText = isDarkMode ? '#09090B' : '#FFFFFF';

  // Auto match SKU candidates on initial load
  useEffect(() => {
    if (isAutoParsed && scanResult.data.items.length > 0) {
      const updated = scanResult.data.items.map((item) => {
        const cleanDesc = item.description.toLowerCase().trim();
        const matched = products.find(
          (p) =>
            p.name.toLowerCase() === cleanDesc ||
            p.name.toLowerCase().includes(cleanDesc) ||
            cleanDesc.includes(p.name.toLowerCase())
        );
        return {
          ...item,
          matchedItemId: matched ? matched.id : undefined,
        };
      });
      setReviewItems(updated);
    }
  }, [isAutoParsed, products]);

  // Mode A calculations
  const itemsTotalPaise = reviewItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const detectedTotalPaise = isAutoParsed ? scanResult.data.detectedTotal || 0 : 0;
  const hasTotalMismatch = detectedTotalPaise > 0 && Math.abs(itemsTotalPaise - detectedTotalPaise) > 100;

  // Format currency helpers
  const formatRupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  const hasSupplier = () => {
    if (selectedSupplierId) return true;
    Alert.alert(
      'Supplier Needed',
      suppliers.length ? 'Choose which supplier this bill is from.' : 'Add a supplier in Khata first, so this due has a name.'
    );
    return false;
  };

  const renderSupplierPicker = () => (
    <View style={{ marginBottom: 10 }}>
      <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginBottom: 6 }]}>Supplier *</Text>
      {!suppliers.length && <Text style={{ fontSize: 12.5, color: colors.warning }}>Add a supplier in Khata first.</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {suppliers.map((s) => {
          const isSelected = s.id === selectedSupplierId;
          return (
            <TouchableOpacity
              key={s.id}
              style={[styles.skuSelectChip, { borderColor: colors.border }, isSelected && { backgroundColor: colors.primary }]}
              onPress={() => setSelectedSupplierId(s.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: isSelected ? primaryActiveText : colors.text }}>{s.name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  // Mode A: Confirm and Save Inward Stock
  const handleConfirmInwardStock = async () => {
    if (reviewItems.length === 0) {
      Alert.alert('No Items', 'Please add at least one line item before saving inward stock.');
      return;
    }
    if (!hasSupplier()) return;

    try {
      const db = await getDatabase();
      const now = Date.now();
      const txId = Crypto.randomUUID();
      const fy = getCurrentFinancialYear();
      let billNumber = invoiceNumber.trim() || `PUR-${txId.slice(0, 8)}`;
      const sameNumber = await db.getFirstAsync<{ contact_id: string; transaction_type: string }>(
        'SELECT contact_id, transaction_type FROM transactions WHERE invoice_number = ?',
        [billNumber]
      );
      if (sameNumber?.transaction_type === 'PURCHASE' && sameNumber.contact_id === selectedSupplierId) {
        Alert.alert('Already Saved', `Bill ${billNumber} from this supplier was saved before.`);
        return;
      }
      // Two suppliers can use the same bill number
      if (sameNumber) billNumber += ` (${txId.slice(0, 4)})`;

      await db.withTransactionAsync(async () => {
        // 1. Insert master PURCHASE transaction
        await db.runAsync(
          `INSERT INTO transactions (
            id, invoice_number, financial_year, contact_id, transaction_type,
            total_amount, tax_amount, net_payable, payment_mode,
            cash_paid, upi_paid, khata_added, upi_reference,
            print_status, status, receipt_image_path, is_deleted,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, 'PURCHASE', ?, 0, ?, 'CREDIT', 0, 0, ?, null, 'COMPLETED', 'COMPLETED', ?, 0, ?, ?)`,
          [
            txId,
            billNumber,
            fy,
            selectedSupplierId,
            itemsTotalPaise,
            itemsTotalPaise,
            itemsTotalPaise,
            relativeImagePath,
            now,
            now,
          ]
        );

        // 2. Insert items and update catalog current_stock
        for (const item of reviewItems) {
          let targetItemId = item.matchedItemId;
          if (!targetItemId) {
            targetItemId = Crypto.randomUUID();
            await db.runAsync(
              `INSERT INTO items (
                id, name, sku, item_type, unit, cost_price, selling_price,
                cgst_rate, sgst_rate, igst_rate, current_stock, reorder_level,
                image_path, is_active, is_deleted, created_at, updated_at
              ) VALUES (?, ?, ?, 'trading_good', 'pcs', ?, ?, 900, 900, 1800, ?, 5, null, 1, 0, ?, ?)`,
              [
                targetItemId,
                item.description,
                `SKU-${targetItemId.slice(0, 8).toUpperCase()}`,
                item.rate,
                Math.round(item.rate * 1.3),
                item.qty,
                now,
                now,
              ]
            );
          } else {
            await db.runAsync(
              'UPDATE items SET current_stock = current_stock + ?, cost_price = ?, updated_at = ? WHERE id = ?',
              [item.qty, item.rate, now, targetItemId]
            );
          }

          // Insert line item snapshot
          await db.runAsync(
            `INSERT INTO transaction_items (
              id, transaction_id, item_id, item_name_snapshot, hsn_code_snapshot,
              unit_cost_snapshot, unit_sold_snapshot, cgst_rate_snapshot,
              sgst_rate_snapshot, igst_rate_snapshot, quantity,
              taxable_amount, tax_total, line_total
            ) VALUES (?, ?, ?, ?, '0000', ?, ?, 900, 900, 1800, ?, ?, 0, ?)`,
            [
              Crypto.randomUUID(),
              txId,
              targetItemId,
              item.description,
              item.rate,
              item.rate,
              item.qty,
              item.lineTotal,
              item.lineTotal,
            ]
          );
        }

        // 3. Ledger entry (PAYABLE liability for vendor)
        if (selectedSupplierId) {
          await db.runAsync(
            `INSERT INTO ledger_entries (
              id, contact_id, transaction_id, account_category, entry_type,
              amount, receipt_image_path, notes, is_deleted, created_at
            ) VALUES (?, ?, ?, 'PAYABLE', 'CREDIT', ?, ?, ?, 0, ?)`,
            [
              Crypto.randomUUID(),
              selectedSupplierId,
              txId,
              itemsTotalPaise,
              relativeImagePath,
              `Inward bill: ${invoiceNumber || 'Vendor Slip'}`,
              now,
            ]
          );
        }
      });

      await reloadFromDatabase();
      Alert.alert('Inward Stock Saved ✅', 'Inventory quantities updated and vendor purchase logged.');
      onSaved();
    } catch (err: any) {
      console.error('[ScanReview] Save error:', err);
      Alert.alert('Save Failed', err?.message || 'Failed to commit inward stock.');
    }
  };

  // Mode B Option 1: Quick Kaccha Voucher (Financial Tracking only)
  const handleSaveQuickVoucher = async () => {
    const amtRupees = parseFloat(voucherAmount) || 0;
    if (amtRupees <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid voucher amount.');
      return;
    }
    if (voucherPaymentStatus === 'UNPAID' && !hasSupplier()) return;

    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amtRupees * 100);
      const now = Date.now();
      const ledgerId = Crypto.randomUUID();

      await db.withTransactionAsync(async () => {
        // If paid cash from till, mark EXPENSE and deduct from active shift
        // If unpaid, mark PAYABLE under supplier
        const isPaidCash = voucherPaymentStatus === 'PAID_CASH';
        const accountCategory = isPaidCash ? 'EXPENSE' : 'PAYABLE';
        // Unpaid means we owe the supplier more
        const entryType = isPaidCash ? 'DEBIT' : 'CREDIT';

        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, contact_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at, payment_mode
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          [
            ledgerId,
            // A slip paid on the spot does not change what we owe
            isPaidCash ? null : selectedSupplierId,
            null,
            accountCategory,
            entryType,
            amtPaise,
            relativeImagePath,
            `Kaccha Slip Memo #${voucherMemoNo || 'N/A'}${isPaidCash ? ' (Paid from Till Cash)' : ' (Unpaid/Due)'}`,
            now,
            isPaidCash ? 'CASH' : 'CREDIT',
          ]
        );

        if (isPaidCash) {
          const activeShift = await db.getFirstAsync<{ id: string; expected_cash: number }>(
            "SELECT id, expected_cash FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1"
          );
          if (activeShift) {
            await db.runAsync('UPDATE cash_shifts SET expected_cash = MAX(0, expected_cash - ?) WHERE id = ?', [
              amtPaise,
              activeShift.id,
            ]);
          }
        }
      });

      await reloadFromDatabase();
      Alert.alert('Voucher Saved 🧾', `₹${amtRupees.toFixed(2)} recorded with handwritten slip attached.`);
      onSaved();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save voucher.');
    }
  };

  // Mode B Option 2: Fast Itemized Stock Entry
  const handleSaveFastItemStock = async () => {
    const qtyNum = parseInt(itemizedQty) || 0;
    const rateNum = parseFloat(itemizedRate) || 0;
    if (qtyNum <= 0) {
      Alert.alert('Invalid Quantity', 'Please enter a valid stock quantity.');
      return;
    }

    try {
      const db = await getDatabase();
      const now = Date.now();
      const ratePaise = Math.round(rateNum * 100);

      await db.runAsync(
        'UPDATE items SET current_stock = current_stock + ?, cost_price = ?, updated_at = ? WHERE id = ?',
        [qtyNum, ratePaise, now, selectedProductId]
      );

      await reloadFromDatabase();
      const targetProd = products.find((p) => p.id === selectedProductId);
      Alert.alert('Stock Updated 📦', `+${qtyNum} units added to ${targetProd?.name || 'Item'}.`);
      onSaved();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update stock.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Header */}
      <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.headerBtn} onPress={onClose}>
          <IconifyIcon name="lucide:x" size={20} color={colors.text} />
        </TouchableOpacity>

        <View style={{ alignItems: 'center' }}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {isAutoParsed ? 'Review Scanned Invoice' : 'Handwritten Slip Capture'}
          </Text>
          <Badge
            label={isAutoParsed ? 'AUTO-PARSED (HIGH CONFIDENCE)' : 'PINNED-VOUCHER FALLBACK'}
            variant={isAutoParsed ? 'success' : 'warning'}
            style={{ marginTop: 2 }}
          />
        </View>

        <TouchableOpacity style={styles.headerBtn} onPress={() => setZoomModalVisible(true)}>
          <IconifyIcon name="lucide:maximize-2" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Mode A: High-Confidence Auto-Parsed Invoice */}
      {isAutoParsed ? (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Scanned Document Preview Strip */}
          <TouchableOpacity
            style={[styles.previewStrip, { backgroundColor: colors.surface, borderColor: colors.border }]}
            activeOpacity={0.8}
            onPress={() => setZoomModalVisible(true)}
          >
            <Image source={{ uri: absoluteImageUri }} style={styles.thumbnailImage} resizeMode="cover" />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.previewNotice, { color: colors.text }]}>Scanned Document Crop (WebP)</Text>
              <Text style={[styles.previewSub, { color: colors.textSecondary }]}>Tap to inspect full-size image</Text>
            </View>
            <IconifyIcon name="lucide:zoom-in" size={18} color={colors.primary} />
          </TouchableOpacity>

          {/* Supplier & Invoice Metadata Block */}
          <Card style={styles.metaCard}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Vendor & Document Details</Text>
            {renderSupplierPicker()}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Input
                  label="Vendor GSTIN"
                  value={gstin}
                  onChangeText={setGstin}
                  placeholder="27AAAAA0000A1Z5"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label="Invoice Number"
                  value={invoiceNumber}
                  onChangeText={setInvoiceNumber}
                  placeholder="INV-9821"
                />
              </View>
            </View>

            <Input
              label="Invoice Date"
              value={invoiceDate}
              onChangeText={setInvoiceDate}
              placeholder="DD/MM/YYYY"
            />
          </Card>

          {/* Item Review Table */}
          <Card style={styles.tableCard}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Line Items ({reviewItems.length})</Text>
              <Text style={[styles.tableTotalVal, { color: colors.text }]}>{formatRupees(itemsTotalPaise)}</Text>
            </View>

            {reviewItems.map((item, index) => {
              const matchedProd = products.find((p) => p.id === item.matchedItemId);
              return (
                <View key={index} style={[styles.itemReviewRow, { borderBottomColor: colors.divider }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemName, { color: colors.text }]}>{item.description}</Text>
                    <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
                      Qty: {item.qty} • Rate: {formatRupees(item.rate)}
                    </Text>

                    {/* Matched SKU Badge */}
                    <View style={styles.skuMatchRow}>
                      <IconifyIcon
                        name={matchedProd ? 'lucide:check-circle' : 'lucide:help-circle'}
                        size={14}
                        color={matchedProd ? colors.success : colors.warning}
                      />
                      <Text
                        style={[
                          styles.skuMatchText,
                          { color: matchedProd ? colors.success : colors.warning },
                        ]}
                      >
                        {matchedProd ? `Matched SKU: ${matchedProd.sku}` : 'Unmatched (Will create new SKU)'}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.itemLineTotal, { color: colors.text }]}>{formatRupees(item.lineTotal)}</Text>
                </View>
              );
            })}
          </Card>

          {/* Mismatch Warning & Confirm Action */}
          {hasTotalMismatch && (
            <View style={[styles.warningBox, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}>
              <IconifyIcon name="lucide:alert-triangle" size={18} color={colors.danger} />
              <Text style={[styles.warningText, { color: colors.danger }]}>
                Sum of items ({formatRupees(itemsTotalPaise)}) does not equal OCR grand total (
                {formatRupees(detectedTotalPaise)}). Please verify before committing.
              </Text>
            </View>
          )}

          <Button
            title={`Confirm & Save Inward Stock • ${formatRupees(itemsTotalPaise)}`}
            variant="primary"
            size="lg"
            style={{ marginTop: 16 }}
            onPress={handleConfirmInwardStock}
          />
        </ScrollView>
      ) : (
        /* Mode B: Low-Confidence Fallback (Handwritten Slip) */
        <View style={styles.fallbackContainer}>
          {/* Pinned-Voucher Viewer (Top 40%) */}
          <View style={styles.pinnedViewer}>
            <Image source={{ uri: absoluteImageUri }} style={styles.pinnedImage} resizeMode="contain" />
            <TouchableOpacity style={styles.pinchHint} onPress={() => setZoomModalVisible(true)}>
              <IconifyIcon name="lucide:maximize" size={14} color="#FFF" />
              <Text style={styles.pinchHintText}>Tap for Full Zoom</Text>
            </TouchableOpacity>
          </View>

          {/* Fast Entry Forms (Bottom 60%) */}
          <View style={[styles.bottomFormArea, { backgroundColor: colors.surface }]}>
            <View style={[styles.subSegmentRow, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
              <TouchableOpacity
                style={[
                  styles.subSegmentBtn,
                  fallbackTab === 'voucher' && { backgroundColor: colors.primary },
                ]}
                activeOpacity={0.8}
                onPress={() => setFallbackTab('voucher')}
              >
                <Text
                  style={[
                    styles.subSegmentText,
                    { color: fallbackTab === 'voucher' ? primaryActiveText : colors.text },
                  ]}
                >
                  Quick Voucher (Finance)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.subSegmentBtn,
                  fallbackTab === 'itemized' && { backgroundColor: colors.primary },
                ]}
                activeOpacity={0.8}
                onPress={() => setFallbackTab('itemized')}
              >
                <Text
                  style={[
                    styles.subSegmentText,
                    { color: fallbackTab === 'itemized' ? primaryActiveText : colors.text },
                  ]}
                >
                  Fast Item Stock Increment
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 14 }} showsVerticalScrollIndicator={false}>
              {fallbackTab === 'voucher' ? (
                /* Fast Option 1: Quick Voucher */
                <View style={{ gap: 10 }}>
                  <Input
                    label="Voucher Total Amount (₹) *"
                    value={voucherAmount}
                    onChangeText={setVoucherAmount}
                    keyboardType="numeric"
                    placeholder="1500.00"
                  />
                  <Input
                    label="Kaccha Slip / Memo #"
                    value={voucherMemoNo}
                    onChangeText={setVoucherMemoNo}
                    placeholder="e.g. Memo-42"
                  />

                  {/* Payment Status Selector */}
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Payment Status</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                    <TouchableOpacity
                      style={[
                        styles.payChoiceBtn,
                        voucherPaymentStatus === 'UNPAID' && { backgroundColor: colors.primary },
                        { borderColor: colors.border },
                      ]}
                      onPress={() => setVoucherPaymentStatus('UNPAID')}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: voucherPaymentStatus === 'UNPAID' ? (colors.statusBarStyle === 'light-content' ? '#09090B' : '#FFFFFF') : colors.text,
                        }}
                      >
                        Unpaid / Due (Payable)
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.payChoiceBtn,
                        voucherPaymentStatus === 'PAID_CASH' && { backgroundColor: colors.primary },
                        { borderColor: colors.border },
                      ]}
                      onPress={() => setVoucherPaymentStatus('PAID_CASH')}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: voucherPaymentStatus === 'PAID_CASH' ? (colors.statusBarStyle === 'light-content' ? '#09090B' : '#FFFFFF') : colors.text,
                        }}
                      >
                        Paid from Till Cash
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {voucherPaymentStatus === 'UNPAID' && renderSupplierPicker()}

                  <Button
                    title="Save Voucher in 10s"
                    variant="primary"
                    onPress={handleSaveQuickVoucher}
                  />
                </View>
              ) : (
                /* Fast Option 2: Itemized Stock Increment */
                <View style={{ gap: 10 }}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Select Catalog SKU to Increment</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                    {products.map((p) => (
                      <TouchableOpacity
                        key={p.id}
                        style={[
                          styles.skuSelectChip,
                          selectedProductId === p.id && { backgroundColor: colors.primary },
                          { borderColor: colors.border },
                        ]}
                        onPress={() => {
                          setSelectedProductId(p.id);
                          setItemizedRate(String(p.costPrice));
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: selectedProductId === p.id ? (colors.statusBarStyle === 'light-content' ? '#09090B' : '#FFFFFF') : colors.text }}>
                          {p.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <Input
                    label="Quantity to Add *"
                    value={itemizedQty}
                    onChangeText={setItemizedQty}
                    keyboardType="numeric"
                    placeholder="10"
                  />
                  <Input
                    label="Cost Rate (₹) *"
                    value={itemizedRate}
                    onChangeText={setItemizedRate}
                    keyboardType="numeric"
                    placeholder="100.00"
                  />

                  <Button
                    title="Add Stock Directly"
                    variant="primary"
                    onPress={handleSaveFastItemStock}
                  />
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      )}

      {/* Full-Screen Pinch-to-Zoom Modal */}
      <Modal visible={zoomModalVisible} title="Document Inspector" onClose={() => setZoomModalVisible(false)}>
        <View style={{ height: 440, backgroundColor: '#000', borderRadius: 12, overflow: 'hidden' }}>
          <Image source={{ uri: absoluteImageUri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 10 : 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  headerBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  previewStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  thumbnailImage: {
    width: 50,
    height: 65,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  previewNotice: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewSub: {
    fontSize: 11,
    marginTop: 2,
  },
  metaCard: {
    padding: 14,
    borderRadius: 14,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  tableCard: {
    padding: 14,
    borderRadius: 14,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  tableTotalVal: {
    fontSize: 16,
    fontWeight: '900',
  },
  itemReviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  itemSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  skuMatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  skuMatchText: {
    fontSize: 11,
    fontWeight: '700',
  },
  itemLineTotal: {
    fontSize: 14,
    fontWeight: '800',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
  },
  warningText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  fallbackContainer: {
    flex: 1,
  },
  pinnedViewer: {
    height: '40%',
    backgroundColor: '#0F172A',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinnedImage: {
    width: '95%',
    height: '95%',
  },
  pinchHint: {
    position: 'absolute',
    bottom: 8,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pinchHintText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  bottomFormArea: {
    height: '60%',
  },
  subSegmentRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  subSegmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  subSegmentText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  payChoiceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  skuSelectChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 8,
  },
});
