import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { eyebrow } from '../lib/theme';
import { buildSummary, shareText } from '../lib/shareSummary';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getDatabase, generateUUID } from '../lib/db';
import { compressAndStoreMedia, getAbsoluteMediaPath } from '../lib/mediaEngine';
import { promptProductImageOptions } from '../lib/imagePickerHelper';

type PeriodOption = 'today' | 'mtd' | 'ytd' | 'all';

interface HsnGstSummary {
  hsn_code: string;
  taxable_amount: number;
  cgst_total: number;
  sgst_total: number;
  igst_total: number;
  tax_total: number;
}

interface ExpenseRow {
  id: string;
  amount: number; // in paise
  notes: string | null;
  receipt_image_path: string | null;
  created_at: number;
}

export const AccountingScreen: React.FC = () => {
  const { featureFlags, businessProfile, colors, themeMode, t, language } = useAppStore();
  const isDarkMode = colors.statusBarStyle === 'light-content';

  // Period Horizon State
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodOption>('mtd');

  // Financial Metrics State (In Paise)
  const [grossRevenuePaise, setGrossRevenuePaise] = useState(0);
  const [cogsPaise, setCogsPaise] = useState(0);
  const [generalExpensesPaise, setGeneralExpensesPaise] = useState(0);
  const [salaryExpensesPaise, setSalaryExpensesPaise] = useState(0);
  const [itcPaise, setItcPaise] = useState(0);
  const [gstSummary, setGstSummary] = useState<HsnGstSummary[]>([]);
  const [expenseList, setExpenseList] = useState<ExpenseRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Modals
  const [expenseModalVisible, setExpenseModalVisible] = useState(false);
  const [gstModalVisible, setGstModalVisible] = useState(false);
  const [viewingReceiptUri, setViewingReceiptUri] = useState<string | null>(null);

  // Form State
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<'Rent' | 'Utilities' | 'Wages' | 'Tea/Pooja' | 'Maintenance' | 'Miscellaneous'>('Utilities');
  const [expPaymentMode, setExpPaymentMode] = useState<'CASH' | 'UPI' | 'BANK'>('CASH');
  const [expReceiptUri, setExpReceiptUri] = useState<string | null>(null);
  const [isSavingExpense, setIsSavingExpense] = useState(false);

  // Period Start Timestamp Calculation
  const getPeriodStartTimestamp = (period: PeriodOption): number => {
    const now = new Date();
    if (period === 'today') {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    }
    if (period === 'mtd') {
      return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    }
    if (period === 'ytd') {
      // Indian Financial Year begins April 1
      const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      return new Date(fyStartYear, 3, 1).getTime();
    }
    return 0; // 'all'
  };

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;
  const fyLabel = `FY ${String(fyStartYear).slice(-2)}-${String(fyStartYear + 1).slice(-2)}`;

  const loadFinancialData = useCallback(async () => {
    setIsLoading(true);
    try {
      const db = await getDatabase();
      const startTimestamp = getPeriodStartTimestamp(selectedPeriod);

      // 1. Gross Revenue (Taxable amount of completed sales)
      const revRow = await db.getFirstAsync<{ rev: number }>(
        `SELECT COALESCE(SUM(total_amount), 0) AS rev 
         FROM transactions 
         WHERE transaction_type = 'SALE' 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [startTimestamp]
      );
      setGrossRevenuePaise(revRow?.rev || 0);

      // 2. Cost of Goods Sold (COGS)
      const cogsRow = await db.getFirstAsync<{ cogs: number }>(
        `SELECT COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS cogs 
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.transaction_type = 'SALE' 
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0 
           AND t.created_at >= ?`,
        [startTimestamp]
      );
      setCogsPaise(cogsRow?.cogs || 0);

      // 3. Operating Expenses (General Overhead + Staff Wages/Advances)
      const expRow = await db.getFirstAsync<{ general_exp: number; salary_exp: number }>(
        `SELECT 
           COALESCE(SUM(CASE WHEN account_category = 'EXPENSE' THEN amount ELSE 0 END), 0) AS general_exp,
           COALESCE(SUM(CASE WHEN account_category = 'SALARY' THEN amount ELSE 0 END), 0) AS salary_exp
         FROM ledger_entries 
         WHERE account_category IN ('EXPENSE', 'SALARY') 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [startTimestamp]
      );
      setGeneralExpensesPaise(expRow?.general_exp || 0);
      setSalaryExpensesPaise(expRow?.salary_exp || 0);

      // 4. Input Tax Credit (ITC) from settled purchases
      const itcRow = await db.getFirstAsync<{ itc: number }>(
        `SELECT COALESCE(SUM(tax_amount), 0) AS itc 
         FROM transactions 
         WHERE transaction_type = 'PURCHASE' 
           AND status = 'COMPLETED' 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [startTimestamp]
      );
      setItcPaise(itcRow?.itc || 0);

      // 5. GST Summary grouped by HSN code (Outward Sales)
      const hsnRows = await db.getAllAsync<{
        hsn_code: string;
        taxable_amount: number;
        cgst_total: number;
        sgst_total: number;
        igst_total: number;
        tax_total: number;
      }>(
        `SELECT 
           COALESCE(ti.hsn_code_snapshot, '0000') AS hsn_code,
           COALESCE(SUM(ti.taxable_amount), 0) AS taxable_amount,
           COALESCE(SUM(ROUND((ti.taxable_amount * ti.cgst_rate_snapshot) / 10000)), 0) AS cgst_total,
           COALESCE(SUM(ROUND((ti.taxable_amount * ti.sgst_rate_snapshot) / 10000)), 0) AS sgst_total,
           COALESCE(SUM(ROUND((ti.taxable_amount * ti.igst_rate_snapshot) / 10000)), 0) AS igst_total,
           COALESCE(SUM(ti.tax_total), 0) AS tax_total
         FROM transaction_items ti
         JOIN transactions t ON ti.transaction_id = t.id
         WHERE t.transaction_type = 'SALE'
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0
           AND t.created_at >= ?
         GROUP BY ti.hsn_code_snapshot
         ORDER BY taxable_amount DESC`,
        [startTimestamp]
      );
      setGstSummary(hsnRows);

      // 6. Recent Overhead Expenses
      const recentExpenses = await db.getAllAsync<ExpenseRow>(
        `SELECT id, amount, notes, receipt_image_path, created_at 
         FROM ledger_entries 
         WHERE account_category IN ('EXPENSE', 'SALARY') 
           AND is_deleted = 0 
           AND created_at >= ?
         ORDER BY created_at DESC LIMIT 15`,
        [startTimestamp]
      );
      setExpenseList(recentExpenses);
    } catch (err) {
      console.error('[AccountingScreen] Failed to load financial data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedPeriod]);

  useEffect(() => {
    loadFinancialData();
  }, [loadFinancialData]);

  // Derived P&L Metrics
  const grossProfitPaise = grossRevenuePaise - cogsPaise;
  const totalOperatingExpensesPaise = generalExpensesPaise + salaryExpensesPaise;
  const netProfitPaise = grossProfitPaise - totalOperatingExpensesPaise;
  const grossMargin = grossRevenuePaise > 0 ? ((grossProfitPaise / grossRevenuePaise) * 100).toFixed(1) : '0.0';
  const netMargin = grossRevenuePaise > 0 ? ((netProfitPaise / grossRevenuePaise) * 100).toFixed(1) : '0.0';

  // Derived GST Metrics
  const totalOutputGstPaise = gstSummary.reduce((sum, h) => sum + h.tax_total, 0);
  const netGstLiabilityPaise = totalOutputGstPaise - itcPaise;

  const formatRupees = (paise: number) =>
    `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleShareSummary = () => {
    const now = new Date();
    const period = {
      today: 'Today',
      mtd: now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      ytd: `${fyLabel} to date`,
      all: 'All time',
    }[selectedPeriod];
    shareText(
      buildSummary({
        title: 'Accounts Summary',
        tradeName: businessProfile.tradeName,
        gstin: businessProfile.gstin,
        period,
        sections: [
          {
            heading: 'Profit & Loss',
            rows: [
              ['Sales (excl. GST)', formatRupees(grossRevenuePaise)],
              ['Purchase cost', formatRupees(cogsPaise)],
              ['Gross profit', formatRupees(grossProfitPaise)],
              ['Operating expenses', formatRupees(generalExpensesPaise)],
              ['Staff wages', formatRupees(salaryExpensesPaise)],
              [`Net profit (${netMargin}%)`, formatRupees(netProfitPaise)],
            ],
          },
          {
            heading: 'GST',
            rows: [
              ['CGST on sales', formatRupees(gstSummary.reduce((sum, h) => sum + h.cgst_total, 0))],
              ['SGST on sales', formatRupees(gstSummary.reduce((sum, h) => sum + h.sgst_total, 0))],
              ['IGST on sales', formatRupees(gstSummary.reduce((sum, h) => sum + h.igst_total, 0))],
              ['Total output tax', formatRupees(totalOutputGstPaise)],
              ['Input tax credit', formatRupees(itcPaise)],
              [netGstLiabilityPaise >= 0 ? 'Net GST to pay' : 'Credit carried forward', formatRupees(Math.abs(netGstLiabilityPaise))],
            ],
          },
          ...(gstSummary.length
            ? [{
                heading: 'HSN-wise sales',
                rows: gstSummary.map((h): [string, string] => [
                  `HSN ${h.hsn_code}`,
                  `${formatRupees(h.taxable_amount)} + tax ${formatRupees(h.tax_total)}`,
                ]),
              }]
            : []),
        ],
      })
    );
  };

  const handlePromptReceiptOptions = () => {
    promptProductImageOptions(
      (uri) => setExpReceiptUri(uri),
      Boolean(expReceiptUri)
    );
  };

  const handleLogExpense = async () => {
    const amt = parseFloat(expAmount) || 0;
    if (amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid expense amount.');
      return;
    }

    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amt * 100);
      const now = Date.now();
      let activeShiftId: string | null = null;

      // Cash Register Guard for Till Payouts
      if (expPaymentMode === 'CASH' && featureFlags.enableCashRegister) {
        const activeShift = await db.getFirstAsync<{ id: string; expected_cash: number }>(
          "SELECT id, expected_cash FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1"
        );
        if (!activeShift) {
          Alert.alert(
            'No Cash Drawer Open',
            'You cannot disburse a physical cash expense without an open cash register shift. Please open a shift with float first or select Bank/UPI.'
          );
          return;
        }
        activeShiftId = activeShift.id;
      }

      setIsSavingExpense(true);

      // Compress and sandbox receipt photo if attached
      let storedReceiptPath: string | null = null;
      if (expReceiptUri) {
        storedReceiptPath = await compressAndStoreMedia(expReceiptUri, 'RECEIPT');
      }

      const ledgerId = generateUUID();
      const title = expTitle.trim() || expCategory;
      const payoutTag = expPaymentMode === 'CASH' ? '[Cash Till Payout]' : `[${expPaymentMode}]`;
      const finalNotes = `${expCategory}: ${title} ${payoutTag}`;

      await db.withTransactionAsync(async () => {
        // 1. Insert into ledger_entries
        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, contact_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at, payment_mode
          ) VALUES (?, null, null, 'EXPENSE', 'DEBIT', ?, ?, ?, 0, ?, ?)`,
          [ledgerId, amtPaise, storedReceiptPath, finalNotes, now, expPaymentMode]
        );

        // 2. If paid from till cash, decrement active shift expected cash
        if (expPaymentMode === 'CASH' && activeShiftId) {
          await db.runAsync(
            'UPDATE cash_shifts SET expected_cash = MAX(0, expected_cash - ?) WHERE id = ?',
            [amtPaise, activeShiftId]
          );
        }
      });

      setExpenseModalVisible(false);
      setExpTitle('');
      setExpAmount('');
      setExpReceiptUri(null);
      await loadFinancialData();
      Alert.alert('Expense Recorded', `₹${amt.toFixed(2)} logged under ${expCategory}.`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save expense');
    } finally {
      setIsSavingExpense(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Bar */}
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconifyIcon name="lucide:calculator" size={24} color={colors.text} />
          <Text style={[styles.title, { color: colors.text }]}>Accounting & P&L</Text>
        </View>
        <Button
          title="+ Log Expense"
          variant="primary"
          size="sm"
          onPress={() => setExpenseModalVisible(true)}
        />
      </View>

      {/* 1. Period Horizon Segmented Filter */}
      <View style={[styles.periodBar, { backgroundColor: colors.card }]}>
        {(
          [
            { id: 'today', label: 'Today' },
            { id: 'mtd', label: 'This Month' },
            { id: 'ytd', label: fyLabel },
            { id: 'all', label: 'All Time' },
          ] as const
        ).map((tab) => {
          const isActive = selectedPeriod === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.periodTab,
                isActive && {
                  backgroundColor: colors.primary,
                },
              ]}
              activeOpacity={0.7}
              onPress={() => setSelectedPeriod(tab.id)}
            >
              <Text
                style={[
                  styles.periodTabText,
                  {
                    color: isActive
                      ? isDarkMode ? '#09090B' : '#FAFAFA'
                      : colors.textSecondary,
                    fontWeight: isActive ? '800' : '600',
                  },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {isLoading && (
        <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 8 }} />
      )}

      {/* 2. 📊 P&L EXECUTIVE SUMMARY - High Contrast Monochromatic Card */}
      <Card
        style={[
          styles.summaryCard,
          {
            backgroundColor: colors.card,
          },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardHeaderTitle, { color: colors.textSecondary }]}>
            PROFIT & LOSS STATEMENT
          </Text>
          <Badge
            label={
              selectedPeriod === 'today'
                ? 'Today'
                : selectedPeriod === 'mtd'
                ? 'Month-to-Date'
                : selectedPeriod === 'ytd'
                ? 'Year-to-Date'
                : 'Lifetime'
            }
            variant="neutral"
          />
        </View>
        <Text style={[styles.cardSubTitle, { color: colors.textTertiary }]}>
          Calculated from your completed sales and expenses
        </Text>

        {/* Gross Sales */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{t.accounting?.totalSales || (language === 'hinglish' ? 'Kul Bikri (Sales)' : 'Total Sales')} (excl. GST):</Text>
          <Text style={[styles.metricVal, { color: colors.text }]}>{formatRupees(grossRevenuePaise)}</Text>
        </View>

        {/* COGS */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Less: {t.accounting?.purchaseCost || (language === 'hinglish' ? 'Kharid Lagat (COGS)' : 'Purchase Cost')}:</Text>
          <Text style={[styles.metricVal, { color: colors.textSecondary }]}>-{formatRupees(cogsPaise)}</Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Gross Operating Profit */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, { fontWeight: '800', color: colors.text }]}>
            Gross Operating Profit:
          </Text>
          <Text style={[styles.metricVal, { color: colors.text, fontWeight: '800' }]}>
            {formatRupees(grossProfitPaise)}{' '}
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>
              ({grossMargin}%)
            </Text>
          </Text>
        </View>

        {/* General Expenses */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
            Less: {language === 'hinglish' ? 'Dukaan ke Kharche' : (t.accounting?.operatingExpenses || 'Operating Expenses')}:
          </Text>
          <Text style={[styles.metricVal, { color: colors.textSecondary }]}>
            -{formatRupees(generalExpensesPaise)}
          </Text>
        </View>

        {/* Staff Wages & Payroll */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
            Less: Staff Wages & Payroll:
          </Text>
          <Text style={[styles.metricVal, { color: colors.textSecondary }]}>
            -{formatRupees(salaryExpensesPaise)}
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border, height: 1.5 }]} />

        {/* Net Bottom-Line Profit */}
        <View style={styles.metricRow}>
          <View>
            <Text style={[styles.metricLabel, { fontWeight: '900', fontSize: 14, color: colors.text }]}>
              {language === 'hinglish' ? 'Asli Munafa (In-Hand Profit)' : (t.accounting?.netProfit || 'Net Profit')}:
            </Text>
            <Text style={{ fontSize: 11, color: colors.textTertiary, marginTop: 1 }}>
              Net Margin: {netMargin}%
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Text
              style={[
                styles.metricVal,
                {
                  color: colors.text,
                  fontWeight: '900',
                  fontSize: 19,
                },
              ]}
            >
              {formatRupees(netProfitPaise)}
            </Text>
            <View
              style={[
                styles.netPill,
                netProfitPaise >= 0
                  ? { backgroundColor: isDarkMode ? '#14291E' : '#ECFDF5', borderColor: '#10B981' }
                  : { backgroundColor: isDarkMode ? '#2D1418' : '#FEF2F2', borderColor: '#EF4444' },
              ]}
            >
              <Text
                style={[
                  styles.netPillText,
                  { color: netProfitPaise >= 0 ? '#10B981' : '#EF4444' },
                ]}
              >
                {netProfitPaise >= 0 ? '✓ Net Profitable' : '⚠️ Net Deficit'}
              </Text>
            </View>
          </View>
        </View>
      </Card>

      {/* 3. 📑 GST COMPLIANCE & INPUT TAX CREDIT (ITC) */}
      <Card style={[styles.sectionCard, { backgroundColor: colors.card }]}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Statutory GST Liability</Text>
            <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
              Output GST: {formatRupees(totalOutputGstPaise)} | ITC: {formatRupees(itcPaise)}
            </Text>
          </View>
          <Button
            title="HSN Breakdown"
            variant="outline"
            size="sm"
            onPress={() => setGstModalVisible(true)}
          />
        </View>

        <View style={[styles.gstMetricBox, { backgroundColor: colors.surfaceElevated }]}>
          <View style={styles.gstCol}>
            <Text style={[styles.gstColLabel, { color: colors.textSecondary }]}>OUTPUT TAX (SALES)</Text>
            <Text style={[styles.gstColVal, { color: colors.text }]}>{formatRupees(totalOutputGstPaise)}</Text>
          </View>

          <View style={[styles.gstColDivider, { backgroundColor: colors.border }]} />

          <View style={styles.gstCol}>
            <Text style={[styles.gstColLabel, { color: colors.textSecondary }]}>LESS: INPUT CREDIT (ITC)</Text>
            <Text style={[styles.gstColVal, { color: colors.textSecondary }]}>-{formatRupees(itcPaise)}</Text>
          </View>

          <View style={[styles.gstColDivider, { backgroundColor: colors.border }]} />

          <View style={styles.gstCol}>
            <Text style={[styles.gstColLabel, { color: colors.textSecondary }]}>
              {netGstLiabilityPaise >= 0 ? (language === 'hinglish' ? 'Sarkar ko Bharna GST' : (t.accounting?.gstPayable || 'Net GST to Pay')) : 'ITC CARRY-FORWARD'}
            </Text>
            <Text style={[styles.gstColVal, { color: colors.text }]}>
              {formatRupees(Math.abs(netGstLiabilityPaise))}
            </Text>
          </View>
        </View>
      </Card>

      {/* 4. 🧾 RECENT OPERATIONAL EXPENSES */}
      <Card style={[styles.sectionCard, { backgroundColor: colors.card }]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Logged Operating Expenses</Text>
          <Badge label={`${expenseList.length} records`} variant="neutral" />
        </View>

        {expenseList.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No operational expenses logged for this period. Tap "+ Log Expense" to record rent, utilities, tea, or maintenance.
          </Text>
        ) : (
          expenseList.map((exp) => (
            <View key={exp.id} style={[styles.expRow, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.expNotes, { color: colors.text }]} numberOfLines={1}>
                  {exp.notes || 'Operating Expense'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={[styles.expDate, { color: colors.textTertiary }]}>
                    {new Date(exp.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                  {exp.receipt_image_path && (
                    <TouchableOpacity
                      onPress={() => setViewingReceiptUri(getAbsoluteMediaPath(exp.receipt_image_path!))}
                      style={styles.receiptTag}
                    >
                      <IconifyIcon name="lucide:image" size={11} color={colors.primary} />
                      <Text style={[styles.receiptTagText, { color: colors.primary }]}>Slip Attached</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              <Text style={[styles.expAmount, { color: colors.text }]}>-{formatRupees(exp.amount)}</Text>
            </View>
          ))
        )}
      </Card>

      {/* Log Expense Modal */}
      <Modal
        visible={expenseModalVisible}
        title="Record Operating Expense"
        onClose={() => setExpenseModalVisible(false)}
      >
        <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false}>
          <Input
            label="Expense Title / Payee *"
            value={expTitle}
            onChangeText={setExpTitle}
            placeholder="e.g. Mahavitaran Electricity Bill"
          />
          <Input
            label="Amount (₹) *"
            value={expAmount}
            onChangeText={setExpAmount}
            keyboardType="numeric"
            placeholder="1500.00"
          />

          {/* Expense Category Selection */}
          <Text style={[styles.formLabel, { color: colors.text }]}>Category</Text>
          <View style={styles.categoryPills}>
            {(['Rent', 'Utilities', 'Wages', 'Tea/Pooja', 'Maintenance', 'Miscellaneous'] as const).map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.catChip,
                  expCategory === cat && { backgroundColor: colors.primary },
                  { borderColor: colors.border },
                ]}
                onPress={() => setExpCategory(cat)}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: expCategory === cat ? (isDarkMode ? '#09090B' : '#FAFAFA') : colors.text,
                  }}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Payment Mode Selection */}
          <Text style={[styles.formLabel, { color: colors.text }]}>Disbursed Via</Text>
          <View style={styles.categoryPills}>
            {(['CASH', 'UPI', 'BANK'] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                style={[
                  styles.catChip,
                  expPaymentMode === mode && { backgroundColor: colors.primary },
                  { borderColor: colors.border },
                ]}
                onPress={() => setExpPaymentMode(mode)}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: expPaymentMode === mode ? (isDarkMode ? '#09090B' : '#FAFAFA') : colors.text,
                  }}
                >
                  {mode === 'CASH' ? 'Cash Till Drawer' : mode === 'UPI' ? 'Store UPI' : 'Bank Transfer'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Receipt Image Picker */}
          <Text style={[styles.formLabel, { color: colors.text }]}>Receipt / Kaccha Slip Attachment</Text>
          <TouchableOpacity
            style={[
              styles.receiptPickerBox,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
            onPress={handlePromptReceiptOptions}
          >
            {expReceiptUri ? (
              <View style={styles.receiptPreviewContainer}>
                <Image source={{ uri: expReceiptUri }} style={styles.receiptThumb} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.receiptAttachTitle, { color: colors.text }]}>Receipt Photo Attached</Text>
                  <Text style={[styles.receiptAttachSub, { color: colors.textSecondary }]}>Tap to retake or change</Text>
                </View>
                <IconifyIcon name="lucide:check-circle" size={18} color="#10B981" />
              </View>
            ) : (
              <View style={styles.receiptPromptContainer}>
                <IconifyIcon name="lucide:camera" size={20} color={colors.textSecondary} />
                <Text style={[styles.receiptPromptText, { color: colors.textSecondary }]}>
                  Attach Bill / Receipt Photo (Optional)
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <Button
            title={isSavingExpense ? 'Saving Expense...' : 'Save Operating Expense'}
            variant="primary"
            style={{ marginTop: 18, marginBottom: 12 }}
            disabled={isSavingExpense}
            onPress={handleLogExpense}
          />
        </ScrollView>
      </Modal>

      {/* GST HSN Breakdown Modal (GSTR-1 Table 12 Compliance) */}
      <Modal
        visible={gstModalVisible}
        title="HSN-wise GST Breakdown (GSTR-1 Table 12)"
        onClose={() => setGstModalVisible(false)}
      >
        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
          {gstSummary.length === 0 ? (
            <Text style={{ textAlign: 'center', padding: 20, color: colors.textSecondary }}>
              No settled outward sales with GST data found for this period.
            </Text>
          ) : (
            gstSummary.map((hsn) => (
              <View
                key={hsn.hsn_code}
                style={[
                  styles.hsnCard,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 },
                ]}
              >
                <View style={styles.hsnTopRow}>
                  <Text style={[styles.hsnCode, { color: colors.text }]}>HSN: {hsn.hsn_code}</Text>
                  <Text style={[styles.hsnTaxable, { color: colors.textSecondary }]}>
                    Taxable: {formatRupees(hsn.taxable_amount)}
                  </Text>
                </View>
                <View style={styles.hsnTaxRow}>
                  <Text style={[styles.hsnTaxItem, { color: colors.textSecondary }]}>
                    CGST: {formatRupees(hsn.cgst_total)}
                  </Text>
                  <Text style={[styles.hsnTaxItem, { color: colors.textSecondary }]}>
                    SGST: {formatRupees(hsn.sgst_total)}
                  </Text>
                  {hsn.igst_total > 0 && (
                    <Text style={[styles.hsnTaxItem, { color: colors.textSecondary }]}>
                      IGST: {formatRupees(hsn.igst_total)}
                    </Text>
                  )}
                </View>
                <View style={[styles.hsnTotalRow, { borderTopColor: colors.border }]}>
                  <Text style={{ fontWeight: '800', fontSize: 12, color: colors.text }}>Total Tax:</Text>
                  <Text style={{ fontWeight: '900', fontSize: 13, color: colors.text, fontFamily: 'monospace' }}>
                    {formatRupees(hsn.tax_total)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </Modal>

      {/* Receipt Image Full Preview Modal */}
      <Modal
        visible={Boolean(viewingReceiptUri)}
        title="Expense Receipt Voucher"
        onClose={() => setViewingReceiptUri(null)}
      >
        {viewingReceiptUri && (
          <View style={{ alignItems: 'center', padding: 8 }}>
            <Image
              source={{ uri: viewingReceiptUri }}
              style={{ width: '100%', height: 360, borderRadius: 12 }}
              resizeMode="contain"
            />
            <Button
              title="Close Preview"
              variant="outline"
              style={{ marginTop: 16 }}
              onPress={() => setViewingReceiptUri(null)}
            />
          </View>
        )}
      </Modal>

      <Button
        title="Share Summary with CA / Partner"
        icon={<IconifyIcon name="lucide:arrow-up-right" size={16} color={colors.text} />}
        variant="outline"
        disabled={isLoading}
        onPress={handleShareSummary}
      />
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
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  periodBar: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  periodTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodTabText: {
    fontSize: 11.5,
  },
  summaryCard: {
    padding: 16,
    borderRadius: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHeaderTitle: {
    ...eyebrow,
  },
  cardSubTitle: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 12,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  metricLabel: {
    fontSize: 13,
  },
  metricVal: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  divider: {
    height: 1,
    marginVertical: 8,
  },
  netPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  netPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  sectionCard: {
    padding: 14,
    borderRadius: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  sectionSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  gstMetricBox: {
    flexDirection: 'row',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  gstCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  gstColDivider: {
    width: 1,
    height: '100%',
  },
  gstColLabel: {
    ...eyebrow,
    textAlign: 'center',
  },
  gstColVal: {
    fontSize: 12.5,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  emptyText: {
    fontSize: 12.5,
    textAlign: 'center',
    paddingVertical: 14,
  },
  expRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  expNotes: {
    fontSize: 13,
    fontWeight: '700',
  },
  expDate: {
    fontSize: 11,
  },
  receiptTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  receiptTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  expAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  categoryPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  catChip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  receiptPickerBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  receiptPromptContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  receiptPromptText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  receiptPreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  receiptThumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  receiptAttachTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  receiptAttachSub: {
    fontSize: 11,
    marginTop: 1,
  },
  hsnCard: {
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
  },
  hsnTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  hsnCode: {
    fontSize: 13,
    fontWeight: '800',
  },
  hsnTaxable: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  hsnTaxRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  hsnTaxItem: {
    fontSize: 11.5,
    fontFamily: 'monospace',
  },
  hsnTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 6,
  },
});
