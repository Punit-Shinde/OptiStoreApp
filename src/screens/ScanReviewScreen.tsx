import React, { useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/ui/Text';
import { useFieldErrors } from '../lib/useFieldErrors';
import { Notice } from '../components/ui/Notice';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { SelectField } from '../components/ui/SelectField';
import { DateField } from '../components/ui/DateField';
import { Tabs } from '../components/ui/Tabs';
import { parseDate, timeOnDate } from '../lib/dates';
import { localDateString, parseAmount } from '../lib/utils';
import { Modal } from '../components/ui/Modal';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getAbsoluteMediaPath } from '../lib/mediaEngine';
import type { ScanResult, ParsedBillItem } from '../lib/scannerEngine';
import { getDatabase, getCurrentFinancialYear } from '../lib/db';
import * as Crypto from 'expo-crypto';
import { FIXED, HIT_SLOP } from '../styles/global';
import { scanReviewStyles as styles } from '../styles/screens/scanReview';
import { useStyles } from '../styles/useStyles';
import { typed, useFields } from '../stores/useFields';

export interface ScanReviewScreenProps {
  scanResult: ScanResult;
  onClose: () => void;
  onSaved: () => void;
}

export const ScanReviewScreen: React.FC<ScanReviewScreenProps> = ({ scanResult, onClose, onSaved }) => {
  const { colors, products, suppliers, reloadFromDatabase } = useAppStore(
    'colors',
    'products',
    'suppliers',
    'reloadFromDatabase',
  );
  const { s } = useStyles();

  const isAutoParsed = scanResult.mode === 'AUTO_PARSED';
  const relativeImagePath = isAutoParsed ? scanResult.data.relativeImagePath : scanResult.relativeImagePath;
  const absoluteImageUri = getAbsoluteMediaPath(relativeImagePath);

  const [
    {
      zoomModalVisible,
      gstin,
      invoiceDate,
      invoiceNumber,
      selectedSupplierId,
      reviewItems,
      fallbackTab,
      voucherAmount,
      voucherMemoNo,
      voucherPaymentStatus,
      selectedProductId,
      itemizedQty,
      itemizedRate,
    },
    {
      zoomModalVisible: setZoomModalVisible,
      gstin: setGstin,
      invoiceDate: setInvoiceDate,
      invoiceNumber: setInvoiceNumber,
      selectedSupplierId: setSelectedSupplierId,
      reviewItems: setReviewItems,
      fallbackTab: setFallbackTab,
      voucherAmount: setVoucherAmount,
      voucherMemoNo: setVoucherMemoNo,
      voucherPaymentStatus: setVoucherPaymentStatus,
      selectedProductId: setSelectedProductId,
      itemizedQty: setItemizedQty,
      itemizedRate: setItemizedRate,
    },
  ] = useFields(() => ({
    // Zoom Preview Modal
    zoomModalVisible: false,
    // Mode A: High-Confidence State
    gstin: isAutoParsed ? scanResult.data.gstin || '' : '',
    invoiceDate: (() => {
      const read = isAutoParsed ? parseDate(scanResult.data.invoiceDate || '') : '';
      // A date in the future was misread, so the user has to enter it
      return read && read <= localDateString() ? read : '';
    })(),
    invoiceNumber: isAutoParsed ? scanResult.data.invoiceNumber || '' : '',
    // Never guess between suppliers, as the due would go to the wrong one
    selectedSupplierId: suppliers.length === 1 ? suppliers[0].id : '',
    reviewItems: typed<ParsedBillItem[]>(isAutoParsed ? scanResult.data.items : []),
    // Mode B: Kaccha Slip Fallback State
    fallbackTab: typed<'voucher' | 'itemized'>('voucher'),
    voucherAmount: '',
    voucherMemoNo: '',
    voucherPaymentStatus: typed<'UNPAID' | 'PAID_CASH'>('UNPAID'),
    // Itemized Fast Entry State (Mode B)
    selectedProductId: '',
    itemizedQty: '',
    itemizedRate: '',
  }));
  const { fail, field } = useFieldErrors();

  // Auto match SKU candidates on initial load
  useEffect(() => {
    if (isAutoParsed && scanResult.data.items.length > 0) {
      const updated = scanResult.data.items.map((item) => {
        const cleanDesc = item.description.toLowerCase().trim();
        const matched = products.find(
          (p) =>
            p.name.toLowerCase() === cleanDesc ||
            p.name.toLowerCase().includes(cleanDesc) ||
            cleanDesc.includes(p.name.toLowerCase()),
        );
        return {
          ...item,
          matchedItemId: matched ? matched.id : undefined,
        };
      });
      setReviewItems(updated);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the scan does not change while it is being checked
  }, [isAutoParsed, products]);

  // Mode A calculations
  const itemsTotalPaise = reviewItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const detectedTotalPaise = isAutoParsed ? scanResult.data.detectedTotal || 0 : 0;
  const hasTotalMismatch = detectedTotalPaise > 0 && Math.abs(itemsTotalPaise - detectedTotalPaise) > 100;

  // Format currency helpers
  const formatRupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  const hasSupplier = () => {
    if (selectedSupplierId) return true;
    fail(
      'supplier',
      suppliers.length
        ? 'Choose which supplier this bill is from.'
        : 'Add a supplier in Khata first, so this due has a name.',
    );
    return false;
  };

  const renderSupplierPicker = () => (
    <SelectField
      label="Supplier *"
      value={selectedSupplierId}
      options={suppliers.map((p) => ({ value: p.id, label: p.name, detail: p.phone }))}
      {...field('supplier', setSelectedSupplierId)}
      emptyText="Add a supplier in Khata first."
    />
  );

  // Mode A: Confirm and Save Inward Stock
  const handleConfirmInwardStock = async () => {
    if (reviewItems.length === 0) {
      Alert.alert('No Items', 'Add at least one item before you save.');
      return;
    }
    if (!hasSupplier()) return;
    if (!invoiceDate) return fail('date', 'Enter the date on the bill.');

    try {
      const db = await getDatabase();
      const now = Date.now();
      // The bill counts in the month and financial year printed on it, not the day it was scanned
      const billTime = timeOnDate(invoiceDate);
      const txId = Crypto.randomUUID();
      const fy = getCurrentFinancialYear(new Date(billTime));
      let billNumber = invoiceNumber.trim() || `PUR-${txId.slice(0, 8)}`;
      const sameNumber = await db.getFirstAsync<{ contact_id: string; transaction_type: string }>(
        'SELECT contact_id, transaction_type FROM transactions WHERE invoice_number = ?',
        [billNumber],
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
            billTime,
            now,
          ],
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
              ],
            );
          } else {
            await db.runAsync(
              'UPDATE items SET current_stock = current_stock + ?, cost_price = ?, updated_at = ? WHERE id = ?',
              [item.qty, item.rate, now, targetItemId],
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
            ],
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
              billTime,
            ],
          );
        }
      });

      await reloadFromDatabase();
      Alert.alert('Stock Added', 'Your stock is updated and the supplier bill is saved.');
      onSaved();
    } catch (err: any) {
      console.error('[ScanReview] Save error:', err);
      Alert.alert('Not Saved', err?.message || 'Could not save this stock.');
    }
  };

  // Mode B Option 1: Quick Kaccha Voucher (Financial Tracking only)
  const handleSaveQuickVoucher = async () => {
    const amtRupees = parseAmount(voucherAmount);
    if (amtRupees <= 0) {
      return fail('voucher', 'Enter an amount above 0.');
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
            `Kaccha Slip Memo #${voucherMemoNo || 'N/A'}${isPaidCash ? ' (Paid from cash drawer)' : ' (Unpaid/Due)'}`,
            now,
            isPaidCash ? 'CASH' : 'CREDIT',
          ],
        );

        if (isPaidCash) {
          const activeShift = await db.getFirstAsync<{ id: string; expected_cash: number }>(
            "SELECT id, expected_cash FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1",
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
      Alert.alert('Slip Saved', `₹${amtRupees.toFixed(2)} saved with the slip photo.`);
      onSaved();
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save the slip.');
    }
  };

  // Mode B Option 2: Fast Itemized Stock Entry
  const handleSaveFastItemStock = async () => {
    const qtyNum = parseAmount(itemizedQty);
    const rateNum = parseAmount(itemizedRate);
    if (!selectedProductId) return fail('product', 'Choose a product.');
    if (rateNum <= 0) return fail('rate', 'Enter the cost of one unit.');
    if (qtyNum <= 0) {
      return fail('qty', 'Enter more than 0.');
    }

    try {
      const db = await getDatabase();
      const now = Date.now();
      const ratePaise = Math.round(rateNum * 100);

      await db.runAsync(
        'UPDATE items SET current_stock = current_stock + ?, cost_price = ?, updated_at = ? WHERE id = ?',
        [qtyNum, ratePaise, now, selectedProductId],
      );

      await reloadFromDatabase();
      const targetProd = products.find((p) => p.id === selectedProductId);
      Alert.alert('Stock Added', `${qtyNum} added to ${targetProd?.name || 'Item'}.`);
      onSaved();
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not update the stock.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, s.fillCanvas]} edges={['top', 'bottom', 'left', 'right']}>
      {/* Top Header */}
      <View style={[styles.headerBar, s.fillSurface, s.lineBottom]}>
        <TouchableOpacity
          style={styles.headerBtn}
          hitSlop={HIT_SLOP}
          onPress={onClose}
          accessibilityLabel="Close"
          accessibilityRole="button"
        >
          <IconifyIcon name="lucide:x" size={20} color={colors.text} />
        </TouchableOpacity>

        <View style={s.alignCenter}>
          <Text style={[styles.headerTitle, s.text]}>
            {isAutoParsed ? 'Check the Supplier Bill' : 'Handwritten Slip'}
          </Text>
          <Badge
            label={isAutoParsed ? 'Read from photo' : 'Enter by hand'}
            variant={isAutoParsed ? 'success' : 'warning'}
            style={s.mt2}
          />
        </View>

        <TouchableOpacity
          style={styles.headerBtn}
          hitSlop={HIT_SLOP}
          onPress={() => setZoomModalVisible(true)}
          accessibilityLabel="View full bill"
          accessibilityRole="button"
        >
          <IconifyIcon name="lucide:maximize-2" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Mode A: High-Confidence Auto-Parsed Invoice */}
      {isAutoParsed ? (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Scanned Document Preview Strip */}
          <TouchableOpacity
            style={[styles.previewStrip, s.fillSurface, s.line]}
            activeOpacity={0.8}
            onPress={() => setZoomModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="View this bill photo"
          >
            <Image source={{ uri: absoluteImageUri }} style={styles.thumbnailImage} resizeMode="cover" />
            <View style={[s.fill, s.ml12]}>
              <Text style={[styles.previewNotice, s.text]}>Bill photo</Text>
              <Text style={[styles.previewSub, s.textMuted]}>Tap to see it full size</Text>
            </View>
            <IconifyIcon name="lucide:zoom-in" size={18} color={colors.primary} />
          </TouchableOpacity>

          {/* Supplier & Invoice Metadata Block */}
          <Card style={styles.metaCard}>
            <Text style={[styles.cardTitle, s.text]}>Supplier and Bill</Text>
            {renderSupplierPicker()}

            <View style={[s.horizontal, s.gap10]}>
              <View style={s.fill}>
                <Input label="Supplier GSTIN" value={gstin} onChangeText={setGstin} placeholder="27AAAAA0000A1Z5" />
              </View>
              <View style={s.fill}>
                <Input
                  label="Bill Number"
                  value={invoiceNumber}
                  onChangeText={setInvoiceNumber}
                  placeholder="INV-9821"
                />
              </View>
            </View>

            <DateField
              label="Bill Date *"
              value={invoiceDate}
              max={localDateString()}
              {...field('date', setInvoiceDate)}
            />
          </Card>

          {/* Item Review Table */}
          <Card style={styles.tableCard}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.cardTitle, s.text]}>Items ({reviewItems.length})</Text>
              <Text style={[styles.tableTotalVal, s.text]}>{formatRupees(itemsTotalPaise)}</Text>
            </View>

            {reviewItems.map((item, index) => {
              const matchedProd = products.find((p) => p.id === item.matchedItemId);
              return (
                <View key={index} style={[styles.itemReviewRow, s.lineBottom]}>
                  <View style={s.fill}>
                    <Text asIs style={[styles.itemName, s.text]}>
                      {item.description}
                    </Text>
                    <Text style={[styles.itemSub, s.textMuted]}>
                      Qty: {item.qty} • Rate: {formatRupees(item.rate)}
                    </Text>

                    {/* Matched SKU Badge */}
                    <View style={styles.skuMatchRow}>
                      <IconifyIcon
                        name={matchedProd ? 'lucide:check-circle' : 'lucide:help-circle'}
                        size={14}
                        color={matchedProd ? colors.success : colors.warning}
                      />
                      <Text style={[styles.skuMatchText, matchedProd ? s.textSuccess : s.textWarning]}>
                        {matchedProd ? `In your stock: ${matchedProd.name}` : 'New item, will be added to Stock'}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.itemLineTotal, s.text]}>{formatRupees(item.lineTotal)}</Text>
                </View>
              );
            })}
          </Card>

          {/* Mismatch Warning & Confirm Action */}
          {hasTotalMismatch && (
            <Notice
              tone="danger"
              text={`The items add up to ${formatRupees(itemsTotalPaise)}, but the bill total reads ${formatRupees(detectedTotalPaise)}. Check them before saving.`}
            />
          )}

          <Button
            title={`Save Stock • ${formatRupees(itemsTotalPaise)}`}
            variant="primary"
            size="lg"
            style={s.mt16}
            onPress={handleConfirmInwardStock}
          />
        </ScrollView>
      ) : (
        /* Mode B: Low-Confidence Fallback (Handwritten Slip) */
        <View style={styles.fallbackContainer}>
          {/* Pinned-Voucher Viewer (Top 40%) */}
          <View style={styles.pinnedViewer}>
            <Image source={{ uri: absoluteImageUri }} style={styles.pinnedImage} resizeMode="contain" />
            <TouchableOpacity
              style={styles.pinchHint}
              onPress={() => setZoomModalVisible(true)}
              accessibilityRole="button"
            >
              <IconifyIcon name="lucide:maximize" size={14} color={FIXED.white} />
              <Text style={styles.pinchHintText}>View Full Bill</Text>
            </TouchableOpacity>
          </View>

          {/* Fast Entry Forms (Bottom 60%) */}
          <View style={[styles.bottomFormArea, s.fillSurface]}>
            <Tabs
              bar
              options={[
                { value: 'voucher', label: 'Amount only' },
                { value: 'itemized', label: 'Add stock' },
              ]}
              value={fallbackTab}
              onChange={setFallbackTab}
            />

            <ScrollView contentContainerStyle={s.p14} showsVerticalScrollIndicator={false}>
              {fallbackTab === 'voucher' ? (
                /* Fast Option 1: Quick Voucher */
                <View style={s.gap10}>
                  <Input
                    label="Total on the Slip (₹) *"
                    value={voucherAmount}
                    {...field('voucher', setVoucherAmount)}
                    keyboardType="numeric"
                    placeholder="1500.00"
                  />
                  <Input
                    label="Slip Number"
                    value={voucherMemoNo}
                    onChangeText={setVoucherMemoNo}
                    placeholder="Example: Memo-42"
                  />

                  {/* Payment Status Selector */}
                  <Text style={[styles.fieldLabel, s.textMuted]}>Payment</Text>
                  <View style={[s.horizontal, s.gap8, s.mb8]}>
                    <TouchableOpacity
                      style={[styles.payChoiceBtn, voucherPaymentStatus === 'UNPAID' && s.fillSelected, s.line]}
                      onPress={() => setVoucherPaymentStatus('UNPAID')}
                      accessibilityRole="button"
                      accessibilityState={{ selected: voucherPaymentStatus === 'UNPAID' }}
                    >
                      <Text
                        style={[s.size12, s.weight700, voucherPaymentStatus === 'UNPAID' ? s.textSelected : s.text]}
                      >
                        Not paid yet
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.payChoiceBtn, voucherPaymentStatus === 'PAID_CASH' && s.fillSelected, s.line]}
                      onPress={() => setVoucherPaymentStatus('PAID_CASH')}
                      accessibilityRole="button"
                      accessibilityState={{ selected: voucherPaymentStatus === 'PAID_CASH' }}
                    >
                      <Text
                        style={[s.size12, s.weight700, voucherPaymentStatus === 'PAID_CASH' ? s.textSelected : s.text]}
                      >
                        Paid from cash drawer
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {voucherPaymentStatus === 'UNPAID' && renderSupplierPicker()}

                  <Button title="Save Slip" variant="primary" onPress={handleSaveQuickVoucher} />
                </View>
              ) : (
                /* Fast Option 2: Itemized Stock Increment */
                <View style={s.gap10}>
                  <SelectField
                    label="Product *"
                    value={selectedProductId}
                    options={products.map((p) => ({
                      value: p.id,
                      label: p.name,
                      detail: `${p.stockQuantity} in stock`,
                    }))}
                    {...field('product', (id) => {
                      setSelectedProductId(id);
                      setItemizedRate(String(products.find((p) => p.id === id)?.costPrice || ''));
                    })}
                    emptyText="Add a product in Stock first."
                  />

                  <Input
                    label="Quantity to Add *"
                    value={itemizedQty}
                    {...field('qty', setItemizedQty)}
                    keyboardType="numeric"
                    placeholder="10"
                  />
                  <Input
                    label="Cost of One (₹) *"
                    value={itemizedRate}
                    {...field('rate', setItemizedRate)}
                    keyboardType="numeric"
                    placeholder="100.00"
                  />

                  <Button title="Add Stock" variant="primary" onPress={handleSaveFastItemStock} />
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      )}

      {/* Full-Screen Pinch-to-Zoom Modal */}
      <Modal visible={zoomModalVisible} title="Bill Photo" onClose={() => setZoomModalVisible(false)}>
        <View style={[s.h440, s.fillCamera, s.rounded, s.clip]}>
          <Image source={{ uri: absoluteImageUri }} style={[s.fullWidth, s.fullHeight]} resizeMode="contain" />
        </View>
      </Modal>
    </SafeAreaView>
  );
};
