import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getDatabase, generateUUID, type CashShiftRow } from '../lib/db';
import { purgeOrphanMediaFiles } from '../lib/mediaEngine';
import { executeSafeCloudBackup } from '../lib/backupEngine';

interface CashMovement {
  id: string;
  type: 'in' | 'out';
  amountPaise: number;
  category: string;
  notes: string;
  timestamp: number;
}

export const CashRegisterScreen: React.FC = () => {
  const { colors, themeMode } = useAppStore();
  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA' || themeMode === 'dark';
  const primaryContrast = isDarkMode ? '#09090B' : '#FFFFFF';

  const [activeShift, setActiveShift] = useState<CashShiftRow | null>(null);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [cashSalesPaise, setCashSalesPaise] = useState(0);

  // Modals
  const [openShiftModalVisible, setOpenShiftModalVisible] = useState(false);
  const [openingFloatInput, setOpeningFloatInput] = useState('2000');

  const [cashInModalVisible, setCashInModalVisible] = useState(false);
  const [cashInAmount, setCashInAmount] = useState('');
  const [cashInNotes, setCashInNotes] = useState('');

  const [cashOutModalVisible, setCashOutModalVisible] = useState(false);
  const [cashOutAmount, setCashOutAmount] = useState('');
  const [cashOutCategory, setCashOutCategory] = useState<'EXPENSE' | 'CASH_FLOAT'>('EXPENSE');
  const [cashOutNotes, setCashOutNotes] = useState('');

  const [reconcileModalVisible, setReconcileModalVisible] = useState(false);
  const [physicalCountInput, setPhysicalCountInput] = useState('');

  // Load active shift & movements from SQLite
  const loadActiveShift = useCallback(async () => {
    try {
      const db = await getDatabase();
      const shift = await db.getFirstAsync<CashShiftRow>(
        "SELECT * FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1"
      );

      if (!shift) {
        setActiveShift(null);
        setMovements([]);
        setCashSalesPaise(0);
        return;
      }

      setActiveShift(shift);

      // 1. Fetch cash sales made during this shift
      const salesRow = await db.getFirstAsync<{ total_cash_sales: number }>(
        `SELECT COALESCE(SUM(cash_paid), 0) AS total_cash_sales 
         FROM transactions 
         WHERE status = 'COMPLETED' AND is_deleted = 0 AND created_at >= ?`,
        [shift.opened_at]
      );
      const salesTotal = salesRow?.total_cash_sales || 0;
      setCashSalesPaise(salesTotal);

      // 2. Fetch cash entries from ledger_entries created during this shift
      const ledgerRows = await db.getAllAsync<{
        id: string;
        account_category: string;
        entry_type: string;
        amount: number;
        notes: string | null;
        created_at: number;
      }>(
        `SELECT id, account_category, entry_type, amount, notes, created_at 
         FROM ledger_entries 
         WHERE created_at >= ? AND is_deleted = 0 
           AND (
             account_category IN ('EXPENSE', 'CASH_FLOAT', 'SALARY')
             OR (account_category IN ('RECEIVABLE', 'PAYABLE') AND (notes LIKE '%CASH%' OR notes LIKE '%Cash%'))
           )
         ORDER BY created_at DESC`,
        [shift.opened_at]
      );

      const mapped: CashMovement[] = ledgerRows.map((r) => ({
        id: r.id,
        type:
          r.account_category === 'RECEIVABLE'
            ? 'in'
            : r.account_category === 'PAYABLE' || r.account_category === 'EXPENSE' || r.account_category === 'SALARY'
            ? 'out'
            : r.entry_type === 'CREDIT'
            ? 'in'
            : 'out',
        amountPaise: r.amount,
        category:
          r.account_category === 'EXPENSE'
            ? 'Petty Expense'
            : r.account_category === 'SALARY'
            ? 'Salary Advance'
            : r.account_category === 'RECEIVABLE'
            ? 'Khata Repayment'
            : r.account_category === 'PAYABLE'
            ? 'Vendor Settlement'
            : 'Owner Drawing / Float',
        notes: r.notes || '',
        timestamp: r.created_at,
      }));

      setMovements(mapped);
    } catch (err) {
      console.error('[CashRegister] Failed to load shift:', err);
    }
  }, []);

  useEffect(() => {
    loadActiveShift();
  }, [loadActiveShift]);

  // Calculations
  const openingPaise = activeShift?.opening_float || 0;
  const totalInPaise = movements.filter((m) => m.type === 'in').reduce((s, m) => s + m.amountPaise, 0);
  const totalOutPaise = movements.filter((m) => m.type === 'out').reduce((s, m) => s + m.amountPaise, 0);
  const expectedCashPaise = openingPaise + cashSalesPaise + totalInPaise - totalOutPaise;

  // Open Shift
  const handleOpenShift = async () => {
    const floatRupees = parseFloat(openingFloatInput) || 0;
    if (floatRupees < 0) {
      Alert.alert('Invalid Float', 'Opening float amount must be 0 or greater.');
      return;
    }
    try {
      const db = await getDatabase();
      const newShiftId = generateUUID();
      const floatPaise = Math.round(floatRupees * 100);
      const now = Date.now();

      await db.runAsync(
        `INSERT INTO cash_shifts (id, opened_at, opening_float, expected_cash, status) 
         VALUES (?, ?, ?, ?, 'OPEN')`,
        [newShiftId, now, floatPaise, floatPaise]
      );

      setOpenShiftModalVisible(false);
      await loadActiveShift();
      Alert.alert('Shift Opened', `Cash register shift active with ₹${floatRupees.toFixed(2)} opening float.`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to open shift');
    }
  };

  // Cash In (Float Addition)
  const handleAddCashIn = async () => {
    const amt = parseFloat(cashInAmount) || 0;
    if (amt <= 0) {
      Alert.alert('Invalid Amount', 'Enter a positive cash amount.');
      return;
    }
    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amt * 100);
      const now = Date.now();
      const ledgerId = generateUUID();

      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type,
          amount, notes, is_deleted, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [ledgerId, null, null, 'CASH_FLOAT', 'CREDIT', amtPaise, cashInNotes || 'Petty cash float added', now]
      );

      setCashInModalVisible(false);
      setCashInAmount('');
      setCashInNotes('');
      await loadActiveShift();
      Alert.alert('Cash In Logged', `+₹${amt.toFixed(2)} added to drawer.`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to record cash inflow.');
    }
  };

  // Cash Out (Petty Expense or Owner Draw)
  const handleAddCashOut = async () => {
    const amt = parseFloat(cashOutAmount) || 0;
    if (amt <= 0) {
      Alert.alert('Invalid Amount', 'Enter a positive cash amount.');
      return;
    }
    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amt * 100);
      const now = Date.now();
      const ledgerId = generateUUID();

      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type,
          amount, notes, is_deleted, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          ledgerId,
          null,
          null,
          cashOutCategory,
          'DEBIT',
          amtPaise,
          cashOutNotes || (cashOutCategory === 'EXPENSE' ? 'Store expense payout' : 'Owner cash withdrawal'),
          now,
        ]
      );

      setCashOutModalVisible(false);
      setCashOutAmount('');
      setCashOutNotes('');
      await loadActiveShift();
      Alert.alert('Cash Out Logged', `-₹${amt.toFixed(2)} recorded.`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to record cash outflow.');
    }
  };

  // Reconcile & Close Shift
  const handleReconcileShift = async () => {
    if (!activeShift) return;
    const actualRupees = parseFloat(physicalCountInput);
    if (isNaN(actualRupees) || actualRupees < 0) {
      Alert.alert('Invalid Count', 'Please enter a valid physical cash count.');
      return;
    }
    try {
      const db = await getDatabase();
      const actualPaise = Math.round(actualRupees * 100);
      const variancePaise = actualPaise - expectedCashPaise;
      const now = Date.now();

      await db.runAsync(
        `UPDATE cash_shifts 
         SET closed_at = ?, actual_cash = ?, variance = ?, expected_cash = ?, status = 'RECONCILED' 
         WHERE id = ?`,
        [now, actualPaise, variancePaise, expectedCashPaise, activeShift.id]
      );

      // Phase 5: Clean up unreferenced media files from disk upon shift reconciliation
      await purgeOrphanMediaFiles(db);

      setReconcileModalVisible(false);
      setPhysicalCountInput('');
      await loadActiveShift();

      const diffRupees = variancePaise / 100;
      const reconciliationMsg =
        diffRupees === 0
          ? `Exact balance match: ₹${actualRupees.toLocaleString('en-IN')}`
          : `Physical: ₹${actualRupees.toFixed(2)} | Expected: ₹${(expectedCashPaise / 100).toFixed(2)} | Variance: ${
              diffRupees > 0 ? '+' : ''
            }₹${diffRupees.toFixed(2)}`;

      Alert.alert(
        'Shift Reconciled ✅',
        `${reconciliationMsg}\n\nDrawer reconciled. Run automated cloud backup now?`,
        [
          { text: 'Skip', style: 'cancel' },
          {
            text: 'Yes, Backup',
            onPress: async () => {
              try {
                const backupResult = await executeSafeCloudBackup(db);
                Alert.alert(
                  'Cloud Backup Complete ✅',
                  `Uploaded ${backupResult.fileName} (${Math.round(backupResult.sizeBytes / 1024)} KB) to Google Drive.`
                );
              } catch (backupErr: any) {
                Alert.alert('Backup Error', backupErr?.message || 'Could not complete Google Drive backup.');
              }
            },
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to reconcile shift.');
    }
  };

  const formatRupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Module Title Header */}
      <View style={styles.moduleHeader}>
        <View style={styles.titleRow}>
          <IconifyIcon name="lucide:wallet" size={24} color="#14B8A6" />
          <Text style={[styles.moduleTitle, { color: colors.text }]}>Cash Register & Drawer</Text>
        </View>
        <Badge
          label={activeShift ? 'Drawer Active' : 'No Open Shift'}
          variant={activeShift ? 'success' : 'neutral'}
        />
      </View>

      {!activeShift ? (
        <Card style={styles.noShiftCard}>
          <IconifyIcon name="lucide:lock" size={36} color={colors.primary} />
          <Text style={[styles.noShiftTitle, { color: colors.text }]}>No Open Cash Register Shift</Text>
          <Text style={[styles.noShiftSub, { color: colors.textSecondary }]}>
            Open a counter session with an opening float to begin logging cash sales and petty expenses.
          </Text>
          <Button
            title="Start New Shift"
            variant="primary"
            style={{ marginTop: 16 }}
            onPress={() => setOpenShiftModalVisible(true)}
          />
        </Card>
      ) : (
        <>
          {/* CURRENT CASH POSITION CARD */}
          <Card style={[styles.cashCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 }]}>
            <Text style={[styles.cashCardTitle, { color: colors.text }]}>CURRENT CASH IN DRAWER</Text>
            <View style={styles.cashRow}>
              <Text style={[styles.cashLabel, { color: colors.textSecondary }]}>├─ Opening Float:</Text>
              <Text style={[styles.cashVal, { color: colors.text }]}>{formatRupees(openingPaise)}</Text>
            </View>
            <View style={styles.cashRow}>
              <Text style={[styles.cashLabel, { color: colors.textSecondary }]}>├─ Cash Sales (POS):</Text>
              <Text style={[styles.cashVal, { color: colors.success }]}>+{formatRupees(cashSalesPaise)}</Text>
            </View>
            <View style={styles.cashRow}>
              <Text style={[styles.cashLabel, { color: colors.textSecondary }]}>├─ Float Additions (Cash In):</Text>
              <Text style={[styles.cashVal, { color: colors.success }]}>+{formatRupees(totalInPaise)}</Text>
            </View>
            <View style={styles.cashRow}>
              <Text style={[styles.cashLabel, { color: colors.textSecondary }]}>├─ Payouts & Expenses (Cash Out):</Text>
              <Text style={[styles.cashVal, { color: colors.danger }]}>-{formatRupees(totalOutPaise)}</Text>
            </View>
            <View style={[styles.cashDivider, { backgroundColor: colors.divider }]} />
            <View style={styles.cashRow}>
              <Text style={[styles.cashLabel, { color: colors.text, fontWeight: '800', fontSize: 15 }]}>└─ Expected Cash:</Text>
              <Text style={[styles.cashVal, { color: colors.text, fontWeight: '900', fontSize: 18 }]}>
                {formatRupees(expectedCashPaise)}
              </Text>
            </View>
          </Card>

          {/* QUICK ACTION BUTTONS */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.success }]}
              activeOpacity={0.8}
              onPress={() => setCashInModalVisible(true)}
            >
              <IconifyIcon name="lucide:arrow-down-circle" size={20} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Cash In (Float)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.danger }]}
              activeOpacity={0.8}
              onPress={() => setCashOutModalVisible(true)}
            >
              <IconifyIcon name="lucide:arrow-up-circle" size={20} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Cash Out (Expense)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary }]}
              activeOpacity={0.8}
              onPress={() => setReconcileModalVisible(true)}
            >
              <IconifyIcon name="lucide:check-square" size={20} color={primaryContrast} />
              <Text style={[styles.actionBtnText, { color: primaryContrast }]}>Reconcile Shift</Text>
            </TouchableOpacity>
          </View>

          {/* CASH MOVEMENTS LOG */}
          <Card style={styles.txnsCard}>
            <View style={styles.txnsHeader}>
              <Text style={[styles.txnsTitle, { color: colors.text }]}>Today's Cash Ledger</Text>
              <Badge label={`${movements.length} logged`} variant="neutral" />
            </View>

            {movements.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No petty cash movements logged yet for this shift.
              </Text>
            ) : (
              movements.map((txn) => (
                <View key={txn.id} style={[styles.txnRow, { borderBottomColor: colors.divider }]}>
                  <View style={[styles.typeIconWrap, { backgroundColor: txn.type === 'in' ? '#D1FAE5' : '#FFE4E6' }]}>
                    <IconifyIcon
                      name={txn.type === 'in' ? 'lucide:arrow-down-left' : 'lucide:arrow-up-right'}
                      size={18}
                      color={txn.type === 'in' ? '#059669' : '#E11D48'}
                    />
                  </View>

                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[styles.txnCategory, { color: colors.text }]}>{txn.category}</Text>
                    <Text style={[styles.txnDesc, { color: colors.textSecondary }]}>{txn.notes}</Text>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={[
                        styles.txnAmount,
                        { color: txn.type === 'in' ? '#10B981' : '#EF4444' },
                      ]}
                    >
                      {txn.type === 'in' ? '+' : '-'}
                      {formatRupees(txn.amountPaise)}
                    </Text>
                    <Text style={[styles.txnTime, { color: colors.textTertiary }]}>
                      {new Date(txn.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </Card>
        </>
      )}

      {/* Start Shift Modal */}
      <Modal
        visible={openShiftModalVisible}
        title="Open Daily Cash Shift"
        onClose={() => setOpenShiftModalVisible(false)}
      >
        <Input
          label="Opening Float Amount (₹)"
          value={openingFloatInput}
          onChangeText={setOpeningFloatInput}
          keyboardType="numeric"
          placeholder="2000"
        />
        <Button
          title="Confirm & Open Drawer"
          variant="primary"
          style={{ marginTop: 12 }}
          onPress={handleOpenShift}
        />
      </Modal>

      {/* Cash In Modal */}
      <Modal
        visible={cashInModalVisible}
        title="Add Cash to Drawer"
        onClose={() => setCashInModalVisible(false)}
      >
        <Input
          label="Amount to Add (₹) *"
          value={cashInAmount}
          onChangeText={setCashInAmount}
          keyboardType="numeric"
          placeholder="500.00"
        />
        <Input
          label="Reason / Notes"
          value={cashInNotes}
          onChangeText={setCashInNotes}
          placeholder="e.g. Added change float"
        />
        <Button
          title="Add Cash In"
          variant="primary"
          style={{ marginTop: 12 }}
          onPress={handleAddCashIn}
        />
      </Modal>

      {/* Cash Out Modal */}
      <Modal
        visible={cashOutModalVisible}
        title="Record Cash Outflow"
        onClose={() => setCashOutModalVisible(false)}
      >
        <Input
          label="Amount (₹) *"
          value={cashOutAmount}
          onChangeText={setCashOutAmount}
          keyboardType="numeric"
          placeholder="200.00"
        />

        <Text style={[styles.formLabel, { color: colors.text }]}>Category</Text>
        <View style={styles.categoryPills}>
          <TouchableOpacity
            style={[
              styles.catChip,
              cashOutCategory === 'EXPENSE' && { backgroundColor: colors.primary },
              { borderColor: colors.border },
            ]}
            onPress={() => setCashOutCategory('EXPENSE')}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: cashOutCategory === 'EXPENSE' ? (colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF') : colors.text }}>
              Store Expense (Tea/Fuel/Supplies)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.catChip,
              cashOutCategory === 'CASH_FLOAT' && { backgroundColor: colors.primary },
              { borderColor: colors.border },
            ]}
            onPress={() => setCashOutCategory('CASH_FLOAT')}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: cashOutCategory === 'CASH_FLOAT' ? (colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF') : colors.text }}>
              Owner Drawing / Bank Deposit
            </Text>
          </TouchableOpacity>
        </View>

        <Input
          label="Notes / Description"
          value={cashOutNotes}
          onChangeText={setCashOutNotes}
          placeholder="e.g. Afternoon tea snacks"
        />
        <Button
          title="Record Outflow"
          variant="primary"
          style={{ marginTop: 12 }}
          onPress={handleAddCashOut}
        />
      </Modal>

      {/* Reconcile Modal */}
      <Modal
        visible={reconcileModalVisible}
        title="Reconcile & Close Shift"
        onClose={() => setReconcileModalVisible(false)}
      >
        <Text style={[styles.reconcileSub, { color: colors.textSecondary }]}>
          Expected in till: <Text style={{ fontWeight: '800', color: colors.text }}>{formatRupees(expectedCashPaise)}</Text>
        </Text>
        <Input
          label="Physical Cash Count (₹) *"
          value={physicalCountInput}
          onChangeText={setPhysicalCountInput}
          keyboardType="numeric"
          placeholder="Enter counted notes & coins"
        />
        <Button
          title="Close & Reconcile Shift"
          variant="primary"
          style={{ marginTop: 12 }}
          onPress={handleReconcileShift}
        />
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  moduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moduleTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  noShiftCard: {
    padding: 24,
    alignItems: 'center',
    borderRadius: 16,
  },
  noShiftTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 12,
  },
  noShiftSub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  cashCard: {
    padding: 16,
    borderRadius: 16,
  },
  cashCardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  cashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 3,
  },
  cashLabel: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    fontFamily: 'monospace',
  },
  cashVal: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  cashDivider: {
    height: 1,
    marginVertical: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  txnsCard: {
    padding: 14,
    borderRadius: 14,
  },
  txnsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  txnsTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 16,
  },
  txnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  typeIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txnCategory: {
    fontSize: 13,
    fontWeight: '700',
  },
  txnDesc: {
    fontSize: 11,
    marginTop: 1,
  },
  txnAmount: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  txnTime: {
    fontSize: 10.5,
    marginTop: 2,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  categoryPills: {
    gap: 6,
    marginBottom: 12,
  },
  catChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  reconcileSub: {
    fontSize: 13,
    marginBottom: 12,
  },
});
