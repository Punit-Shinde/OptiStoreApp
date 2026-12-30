import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { Text, TextInput } from '../components/ui/Text';
import { useFieldErrors } from '../lib/useFieldErrors';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { HIT_SLOP } from '../styles/global';
import { getDatabase, generateUUID, type CashShiftRow } from '../lib/db';
import { purgeOrphanMediaFiles } from '../lib/mediaEngine';
import { executeSafeCloudBackup } from '../lib/backupEngine';
import { useStyles } from '../styles/useStyles';
import { cashRegisterStyles as styles } from '../styles/screens';

interface CashMovement {
  id: string;
  type: 'in' | 'out';
  amountPaise: number;
  category: string;
  notes: string;
  timestamp: number;
}

interface DenominationState {
  500: string;
  200: string;
  100: string;
  50: string;
  20: string;
  10: string;
  coins: string;
}

const initialDenominations: DenominationState = {
  500: '',
  200: '',
  100: '',
  50: '',
  20: '',
  10: '',
  coins: '',
};

export const CashRegisterScreen: React.FC = () => {
  const { colors, themeMode, t, language } = useAppStore();
  const { s } = useStyles();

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
  const [denomCounts, setDenomCounts] = useState<DenominationState>(initialDenominations);
  const [showAllMovements, setShowAllMovements] = useState(false);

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
         WHERE transaction_type = 'SALE' AND status IN ('COMPLETED', 'Paid', 'PENDING_UPI')
           AND is_deleted = 0 AND created_at >= ?`,
        [shift.opened_at]
      );
      const salesTotal = salesRow?.total_cash_sales || 0;
      setCashSalesPaise(salesTotal);

      // 2. Fetch cash entries strictly filtered for physical cash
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
           AND (account_category = 'CASH_FLOAT' OR payment_mode = 'CASH')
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

  // Live Denomination Auto-Summing & Variance Calculation
  const count500 = parseInt(denomCounts[500], 10) || 0;
  const count200 = parseInt(denomCounts[200], 10) || 0;
  const count100 = parseInt(denomCounts[100], 10) || 0;
  const count50 = parseInt(denomCounts[50], 10) || 0;
  const count20 = parseInt(denomCounts[20], 10) || 0;
  const count10 = parseInt(denomCounts[10], 10) || 0;
  const coinsRupees = parseFloat(denomCounts.coins) || 0;

  const totalCountedRupees =
    count500 * 500 +
    count200 * 200 +
    count100 * 100 +
    count50 * 50 +
    count20 * 20 +
    count10 * 10 +
    coinsRupees;

  const totalCountedPaise = Math.round(totalCountedRupees * 100);
  const liveVariancePaise = totalCountedPaise - expectedCashPaise;

  const { fail, field } = useFieldErrors(openShiftModalVisible, cashInModalVisible, cashOutModalVisible);

  // Open Shift
  const handleOpenShift = async () => {
    const floatRupees = parseFloat(openingFloatInput) || 0;
    if (floatRupees < 0) {
      return fail('float', 'Enter 0 or more.');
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
      return fail('cashIn', 'Enter an amount above 0.');
    }
    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amt * 100);
      const now = Date.now();
      const ledgerId = generateUUID();

      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type,
          amount, notes, is_deleted, created_at, payment_mode
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'CASH')`,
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
      return fail('cashOut', 'Enter an amount above 0.');
    }
    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amt * 100);
      const now = Date.now();
      const ledgerId = generateUUID();

      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type,
          amount, notes, is_deleted, created_at, payment_mode
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'CASH')`,
        [
          ledgerId,
          null,
          null,
          cashOutCategory,
          'DEBIT',
          amtPaise,
          cashOutNotes || (cashOutCategory === 'EXPENSE' ? 'Store cash expense payout' : 'Owner cash withdrawal [Till Draw]'),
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

    if (totalCountedRupees <= 0 && expectedCashPaise > 0) {
      Alert.alert(
        'Zero Physical Count',
        'Total counted physical cash is ₹0.00. Are you sure you want to reconcile with zero cash?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Yes, Reconcile',
            style: 'destructive',
            onPress: () => finalizeReconcile(totalCountedPaise, liveVariancePaise),
          },
        ]
      );
      return;
    }

    await finalizeReconcile(totalCountedPaise, liveVariancePaise);
  };

  const finalizeReconcile = async (actualPaise: number, variancePaise: number) => {
    if (!activeShift) return;
    try {
      const db = await getDatabase();
      const now = Date.now();

      await db.withTransactionAsync(async () => {
        // 1. Post Variance to ledger_entries if non-zero
        if (variancePaise < 0) {
          // Shortage: Record operational expense
          const shortageId = generateUUID();
          await db.runAsync(
            `INSERT INTO ledger_entries (
              id, contact_id, transaction_id, account_category, entry_type, 
              amount, notes, is_deleted, created_at
            ) VALUES (?, null, null, 'EXPENSE', 'DEBIT', ?, 'Cash Drawer Shortage Variance (Shift Audit)', 0, ?)`,
            [shortageId, Math.abs(variancePaise), now]
          );
        } else if (variancePaise > 0) {
          // Surplus: Record drawer cash surplus
          const surplusId = generateUUID();
          await db.runAsync(
            `INSERT INTO ledger_entries (
              id, contact_id, transaction_id, account_category, entry_type, 
              amount, notes, is_deleted, created_at
            ) VALUES (?, null, null, 'CASH_FLOAT', 'CREDIT', ?, 'Cash Drawer Surplus Variance (Shift Audit)', 0, ?)`,
            [surplusId, variancePaise, now]
          );
        }

        // 2. Close Shift in cash_shifts
        await db.runAsync(
          `UPDATE cash_shifts 
           SET closed_at = ?, actual_cash = ?, variance = ?, expected_cash = ?, status = 'RECONCILED' 
           WHERE id = ?`,
          [now, actualPaise, variancePaise, expectedCashPaise, activeShift.id]
        );
      });

      // 3. Clean up unreferenced media files from disk upon shift reconciliation
      await purgeOrphanMediaFiles(db);

      setReconcileModalVisible(false);
      setDenomCounts(initialDenominations);
      await loadActiveShift();

      const diffRupees = variancePaise / 100;
      const actualRupees = actualPaise / 100;
      const reconciliationMsg =
        diffRupees === 0
          ? `Exact balance match: ₹${actualRupees.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
          : `Counted: ₹${actualRupees.toFixed(2)} | Expected: ₹${(expectedCashPaise / 100).toFixed(2)} | Variance: ${
              diffRupees > 0 ? '+' : ''
            }₹${diffRupees.toFixed(2)} (${diffRupees < 0 ? 'Shortage posted to Expenses' : 'Surplus logged to Drawer Float'})`;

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
      style={[styles.container, s.fillCanvas]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Module Title Header */}
      <View style={styles.moduleHeader}>
        <View style={styles.titleRow}>
          <IconifyIcon name="lucide:wallet" size={24} color={colors.text} />
          <Text style={[styles.moduleTitle, s.text]}>Cash Register & Drawer</Text>
        </View>
        <Badge
          label={activeShift ? t.register.shiftActive : t.register.noShift}
          variant={activeShift ? 'success' : 'neutral'}
        />
      </View>

      {!activeShift ? (
        <Card style={[styles.noShiftCard, s.fillCard]}>
          <EmptyState
            icon="lucide:lock"
            illustration="register"
            title="No Open Cash Register Shift"
            description="Open a counter session with an opening float to log cash sales, petty expenses, and drawer payouts."
            actionLabel={t.register.openShiftBtn}
            onAction={() => setOpenShiftModalVisible(true)}
          />
        </Card>
      ) : (
        <>
          {/* CURRENT CASH POSITION CARD - Icon-anchored, clean rows */}
          <Card style={[styles.cashCard, s.fillCard]}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cashCardTitle, s.textMuted]}>CURRENT CASH IN DRAWER</Text>
              <Text style={[styles.cardHeaderTime, s.textFaint]}>
                Since {new Date(activeShift.opened_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>

            <View style={s.metricRowClean}>
              <View style={s.metricRowLeft}>
                <View style={s.iconCircleSm}>
                  <IconifyIcon name="lucide:wallet" size={15} color={colors.textSecondary} />
                </View>
                <Text style={s.metricRowLabel}>Opening Float</Text>
              </View>
              <Text style={s.metricRowVal}>{formatRupees(openingPaise)}</Text>
            </View>
            <View style={s.metricRowClean}>
              <View style={s.metricRowLeft}>
                <View style={[s.iconCircleSm, s.softSuccess]}>
                  <IconifyIcon name="lucide:shopping-bag" size={15} color={colors.success} />
                </View>
                <Text style={s.metricRowLabel}>Cash Sales (POS)</Text>
              </View>
              <Text style={[s.metricRowVal, s.textSuccess]}>+{formatRupees(cashSalesPaise)}</Text>
            </View>
            <View style={s.metricRowClean}>
              <View style={s.metricRowLeft}>
                <View style={[s.iconCircleSm, s.softSuccess]}>
                  <IconifyIcon name="lucide:arrow-down-left" size={15} color={colors.success} />
                </View>
                <Text style={s.metricRowLabel}>Float Additions (Cash In)</Text>
              </View>
              <Text style={[s.metricRowVal, s.textSuccess]}>+{formatRupees(totalInPaise)}</Text>
            </View>
            <View style={s.metricRowClean}>
              <View style={s.metricRowLeft}>
                <View style={[s.iconCircleSm, s.softDanger]}>
                  <IconifyIcon name="lucide:arrow-up-right" size={15} color={colors.danger} />
                </View>
                <Text style={s.metricRowLabel}>Payouts & Expenses (Out)</Text>
              </View>
              <Text style={[s.metricRowVal, s.textMuted]}>-{formatRupees(totalOutPaise)}</Text>
            </View>
            <View style={[styles.cashDivider, s.fillBorder]} />
            <View style={s.metricRowClean}>
              <Text style={s.metricRowLabelStrong}>{t.register.expectedCash}</Text>
              <Text style={[styles.cashVal, s.text, s.weight800, s.size20]}>
                {formatRupees(expectedCashPaise)}
              </Text>
            </View>
          </Card>

          {/* QUICK ACTION BUTTONS - Monochromatic Elevated Cards */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                s.fillCard,
              ]}
              activeOpacity={0.7}
              onPress={() => setCashInModalVisible(true)}
            >
              <View style={styles.actionBtnHeader}>
                <View style={[styles.actionDot, s.fillSuccess]} />
                <IconifyIcon name="lucide:arrow-down-circle" size={18} color={colors.text} />
              </View>
              <Text style={[styles.actionBtnText, s.text]}>Cash In</Text>
              <Text style={[styles.actionBtnSub, s.textMuted]}>+ Float</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionBtn,
                s.fillCard,
              ]}
              activeOpacity={0.7}
              onPress={() => setCashOutModalVisible(true)}
            >
              <View style={styles.actionBtnHeader}>
                <View style={[styles.actionDot, s.fillDanger]} />
                <IconifyIcon name="lucide:arrow-up-circle" size={18} color={colors.text} />
              </View>
              <Text style={[styles.actionBtnText, s.text]}>Cash Out</Text>
              <Text style={[styles.actionBtnSub, s.textMuted]}>- Expense / Draw</Text>
            </TouchableOpacity>
          </View>

          {/* Kept on its own row so it is not tapped by mistake while logging cash */}
          <TouchableOpacity
            style={[styles.closeShiftBtn, s.lineStrong]}
            activeOpacity={0.7}
            onPress={() => setReconcileModalVisible(true)}
          >
            <IconifyIcon name="lucide:check-square" size={18} color={colors.text} />
            <Text style={[styles.actionBtnText, s.text]}>{t.register.reconcileBtn}</Text>
          </TouchableOpacity>

          {/* CASH MOVEMENTS LOG (latest 5 by default) */}
          <Card style={[styles.txnsCard, s.fillCard]}>
            <View style={styles.txnsHeader}>
              <Text style={[styles.txnsTitle, s.text]}>Today&apos;s Cash Movements</Text>
              <Badge label={`${movements.length} logged`} variant="neutral" />
            </View>

            {movements.length === 0 ? (
              <Text style={[styles.emptyText, s.textMuted]}>
                No cash movements logged yet for this shift.
              </Text>
            ) : (
              <>
                {(showAllMovements ? movements : movements.slice(0, 5)).map((txn) => (
                  <View key={txn.id} style={[styles.txnRow, s.lineBottom]}>
                    <View
                      style={[
                        styles.typeIconWrap,
                        s.fillElevated,
                      ]}
                    >
                      <IconifyIcon
                        name={txn.type === 'in' ? 'lucide:arrow-down-left' : 'lucide:arrow-up-right'}
                        size={16}
                        color={txn.type === 'in' ? colors.success : colors.danger}
                      />
                    </View>

                    <View style={[s.fill, s.ml10]}>
                      <Text style={[styles.txnCategory, s.text]}>{txn.category}</Text>
                      <Text style={[styles.txnDesc, s.textMuted]} numberOfLines={1}>
                        {txn.notes}
                      </Text>
                    </View>

                    <View style={s.alignEnd}>
                      <Text
                        style={[
                          styles.txnAmount,
                          s.text,
                        ]}
                      >
                        {txn.type === 'in' ? '+' : '-'}
                        {formatRupees(txn.amountPaise)}
                      </Text>
                      <Text style={[styles.txnTime, s.textFaint]}>
                        {new Date(txn.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                  </View>
                ))}
                {movements.length > 5 && (
                  <TouchableOpacity
                    style={s.detailsToggle}
                    hitSlop={HIT_SLOP}
                    onPress={() => setShowAllMovements((v) => !v)}
                  >
                    <Text style={s.detailsToggleText}>
                      {showAllMovements ? 'Show latest 5' : `Show all ${movements.length} movements`}
                    </Text>
                    <IconifyIcon name={showAllMovements ? 'lucide:chevron-up' : 'lucide:chevron-down'} size={14} color={colors.primary} />
                  </TouchableOpacity>
                )}
              </>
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
          label="Opening Float Amount (₹) *"
          value={openingFloatInput}
          {...field('float', setOpeningFloatInput)}
          keyboardType="numeric"
          placeholder="2000"
        />
        <Button
          title="Confirm & Open Drawer"
          variant="primary"
          style={s.mt12}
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
          {...field('cashIn', setCashInAmount)}
          keyboardType="numeric"
          placeholder="500.00"
        />
        <Input
          label="Reason / Notes"
          value={cashInNotes}
          onChangeText={setCashInNotes}
          placeholder="e.g. Added change float from bank"
        />
        <Button
          title="Add Cash In"
          variant="primary"
          style={s.mt12}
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
          {...field('cashOut', setCashOutAmount)}
          keyboardType="numeric"
          placeholder="200.00"
        />

        <Text style={[styles.formLabel, s.text]}>Classification</Text>
        <View style={styles.categoryPills}>
          <TouchableOpacity
            style={[
              styles.catChip,
              cashOutCategory === 'EXPENSE' && s.fillSelected,
              s.line,
            ]}
            onPress={() => setCashOutCategory('EXPENSE')}
          >
            <Text
              style={[s.size12, s.weight700, cashOutCategory === 'EXPENSE' ? s.textSelected : s.text]}
            >
              Store Expense (Tea/Fuel/Supplies) → P&L Expense
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.catChip,
              cashOutCategory === 'CASH_FLOAT' && s.fillSelected,
              s.line,
            ]}
            onPress={() => setCashOutCategory('CASH_FLOAT')}
          >
            <Text
              style={[s.size12, s.weight700, cashOutCategory === 'CASH_FLOAT' ? s.textSelected : s.text]}
            >
              Owner Drawing / Bank Deposit → Balance Sheet Equity
            </Text>
          </TouchableOpacity>
        </View>

        <Input
          label="Notes / Description"
          value={cashOutNotes}
          onChangeText={setCashOutNotes}
          placeholder="e.g. Afternoon tea snacks or personal drawing"
        />
        <Button
          title="Record Outflow"
          variant="primary"
          style={s.mt12}
          onPress={handleAddCashOut}
        />
      </Modal>

      {/* Interactive Indian Currency Denomination Sheet Modal */}
      <Modal
        visible={reconcileModalVisible}
        title="Reconcile & Close Shift"
        onClose={() => setReconcileModalVisible(false)}
      >
        <View>
          {/* Expected vs Counted Summary Banner */}
          <View
            style={[
              styles.reconcileSummaryBox,
              s.fillElevated, s.line,
            ]}
          >
            <View style={styles.summaryCol}>
              <Text style={[styles.summaryLabel, s.textMuted]}>{t.register.expectedCash.toUpperCase()}</Text>
              <Text style={[styles.summaryVal, s.text]}>{formatRupees(expectedCashPaise)}</Text>
            </View>
            <View style={[styles.summaryCol, s.alignEnd]}>
              <Text style={[styles.summaryLabel, s.textMuted]}>{t.register.actualCounted.toUpperCase()}</Text>
              <Text style={[styles.summaryVal, s.text, s.weight800]}>
                ₹{totalCountedRupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          </View>

          {/* Variance Visualizer Badge */}
          <View
            style={[
              styles.varianceBadge,
              liveVariancePaise === 0
                ? s.noticeSuccess
                : liveVariancePaise < 0
                ? s.noticeDanger
                : s.noticeWarning,
            ]}
          >
            <IconifyIcon
              name={
                liveVariancePaise === 0
                  ? 'lucide:check-circle'
                  : liveVariancePaise < 0
                  ? 'lucide:alert-triangle'
                  : 'lucide:sparkles'
              }
              size={18}
              color={
                liveVariancePaise === 0
                  ? colors.success
                  : liveVariancePaise < 0
                  ? colors.danger
                  : colors.warning
              }
            />
            <Text
              style={[
                styles.varianceText,
                liveVariancePaise === 0 ? s.textSuccess : liveVariancePaise < 0 ? s.textDanger : s.textWarning,
              ]}
            >
              {liveVariancePaise === 0
                ? 'Drawer matches expected cash (Balanced)'
                : liveVariancePaise < 0
                ? t.register.differenceShort(`₹${(Math.abs(liveVariancePaise) / 100).toFixed(2)}`)
                : t.register.differenceSurplus(`₹${(liveVariancePaise / 100).toFixed(2)}`)}
            </Text>
          </View>

          {/* Denomination Rows Header */}
          <View style={[s.row, s.mt4, s.mb8]}>
            <Text style={[styles.denomSectionHeader, s.textMuted, s.fill, s.mt0, s.mb0]}>
              PHYSICAL NOTES & COINS COUNT
            </Text>
            {totalCountedPaise > 0 && (
              <TouchableOpacity hitSlop={HIT_SLOP} onPress={() => setDenomCounts(initialDenominations)}>
                <Text style={[s.size12, s.weight700, s.textPrimary]}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>

          {([500, 200, 100, 50, 20, 10] as const).map((denom) => {
            const count = parseInt(denomCounts[denom], 10) || 0;
            const subtotal = count * denom;
            return (
              <View key={denom} style={[styles.denomRow, s.lineBottom]}>
                <View
                  style={[
                    styles.denomPill,
                    s.fillElevated, s.line,
                  ]}
                >
                  <Text style={[styles.denomLabel, s.text]}>₹{denom}</Text>
                </View>
                <Text style={[styles.multiplySymbol, s.textMuted]}>×</Text>
                <TextInput
                  style={[
                    styles.denomInput,
                    s.fillElevated, s.line, s.text,
                  ]}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={colors.textTertiary}
                  value={denomCounts[denom]}
                  onChangeText={(txt) => {
                    const clean = txt.replace(/[^0-9]/g, '');
                    setDenomCounts((prev) => ({ ...prev, [denom]: clean }));
                  }}
                />
                <Text style={[styles.equalsSymbol, s.textMuted]}>=</Text>
                <Text style={[styles.denomSubtotal, s.text]}>
                  ₹{subtotal.toLocaleString('en-IN')}
                </Text>
              </View>
            );
          })}

          {/* Loose Coins Row */}
          <View style={[styles.denomRow, s.lineBottom]}>
            <View
              style={[
                styles.denomPill,
                s.fillElevated, s.line,
              ]}
            >
              <Text style={[styles.denomLabel, s.text]}>Coins (₹)</Text>
            </View>
            <Text style={[styles.multiplySymbol, s.textMuted]}>loose</Text>
            <TextInput
              style={[
                styles.denomInput,
                s.fillElevated, s.line, s.text,
              ]}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={colors.textTertiary}
              value={denomCounts.coins}
              onChangeText={(txt) => {
                const clean = txt.replace(/[^0-9.]/g, '');
                setDenomCounts((prev) => ({ ...prev, coins: clean }));
              }}
            />
            <Text style={[styles.equalsSymbol, s.textMuted]}>=</Text>
            <Text style={[styles.denomSubtotal, s.text]}>
              ₹{coinsRupees.toFixed(2)}
            </Text>
          </View>

          <Button
            title={t.register.reconcileBtn}
            variant="primary"
            style={[s.mt20, s.mb16]}
            onPress={handleReconcileShift}
          />
        </View>
      </Modal>
    </ScrollView>
  );
};
