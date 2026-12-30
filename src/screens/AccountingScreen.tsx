import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { Text } from '../components/ui/Text';
import { useFieldErrors } from '../lib/useFieldErrors';
import { Tabs } from '../components/ui/Tabs';
import { SeriesChart } from '../components/ui/Charts';
import { loadMonthlyAccounts, type MonthlyAccounts } from '../lib/salesSeries';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { buildSummary, shareText } from '../lib/shareSummary';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { SelectField } from '../components/ui/SelectField';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getDatabase, generateUUID } from '../lib/db';
import { compressAndStoreMedia, getAbsoluteMediaPath } from '../lib/mediaEngine';
import { promptProductImageOptions } from '../lib/imagePickerHelper';
import { useStyles } from '../styles/useStyles';
import { accountingStyles as styles } from '../styles/screens';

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

const EXPENSE_CATEGORIES = ['Rent', 'Utilities', 'Wages', 'Tea/Pooja', 'Maintenance', 'Miscellaneous'] as const;

export const AccountingScreen: React.FC = () => {
  const { featureFlags, businessProfile, colors, themeMode, t, language } = useAppStore();
  const { s } = useStyles();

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

  const [monthly, setMonthly] = useState<MonthlyAccounts | null>(null);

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
      setMonthly(await loadMonthlyAccounts(db));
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

  const { fail, field } = useFieldErrors(expenseModalVisible);

  const handleLogExpense = async () => {
    const amt = parseFloat(expAmount) || 0;
    if (amt <= 0) {
      return fail('amount', 'Enter an amount above 0.');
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
      style={[styles.container, s.fillCanvas]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Bar */}
      <View style={styles.headerRow}>
        <View style={[s.row, s.gap8]}>
          <IconifyIcon name="lucide:calculator" size={24} color={colors.text} />
          <Text style={[styles.title, s.text]}>Accounting & P&L</Text>
        </View>
        <Button
          title="+ Log Expense"
          variant="primary"
          size="sm"
          onPress={() => setExpenseModalVisible(true)}
        />
      </View>

      <Tabs
        options={[
          { value: 'today', label: 'Today' },
          { value: 'mtd', label: 'This Month' },
          { value: 'ytd', label: fyLabel },
          { value: 'all', label: 'All Time' },
        ]}
        value={selectedPeriod}
        onChange={setSelectedPeriod}
      />

      {isLoading && (
        <ActivityIndicator size="small" color={colors.primary} style={s.mv8} />
      )}

      {/* 2. 📊 P&L EXECUTIVE SUMMARY - High Contrast Monochromatic Card */}
      <Card
        style={[
          styles.summaryCard,
          s.fillCard,
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardHeaderTitle, s.textMuted]}>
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
        <Text style={[styles.cardSubTitle, s.textFaint]}>
          Calculated from your completed sales and expenses
        </Text>

        {/* Gross Sales */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, s.textMuted]}>{t.accounting?.totalSales || (language === 'hinglish' ? 'Kul Bikri (Sales)' : 'Total Sales')} (excl. GST):</Text>
          <Text style={[styles.metricVal, s.text]}>{formatRupees(grossRevenuePaise)}</Text>
        </View>

        {/* COGS */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, s.textMuted]}>Less: {t.accounting?.purchaseCost || (language === 'hinglish' ? 'Kharid Lagat' : 'Purchase Cost')}:</Text>
          <Text style={[styles.metricVal, s.textMuted]}>-{formatRupees(cogsPaise)}</Text>
        </View>

        <View style={[styles.divider, s.fillBorder]} />

        {/* Gross Operating Profit */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, s.weight800, s.text]}>
            Gross Operating Profit:
          </Text>
          <Text style={[styles.metricVal, s.text, s.weight800]}>
            {formatRupees(grossProfitPaise)}{' '}
            <Text style={[s.size11, s.weight700, s.textMuted]}>
              ({grossMargin}%)
            </Text>
          </Text>
        </View>

        {/* General Expenses */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, s.textMuted]}>
            Less: {language === 'hinglish' ? 'Dukaan ke Kharche' : (t.accounting?.operatingExpenses || 'Operating Expenses')}:
          </Text>
          <Text style={[styles.metricVal, s.textMuted]}>
            -{formatRupees(generalExpensesPaise)}
          </Text>
        </View>

        {/* Staff Wages & Payroll */}
        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, s.textMuted]}>
            Less: Staff Wages & Payroll:
          </Text>
          <Text style={[styles.metricVal, s.textMuted]}>
            -{formatRupees(salaryExpensesPaise)}
          </Text>
        </View>

        <View style={[styles.divider, s.fillBorder, s.h1_5]} />

        {/* Net Bottom-Line Profit */}
        <View style={styles.metricRow}>
          <View>
            <Text style={[styles.metricLabel, s.weight800, s.size14, s.text]}>
              {language === 'hinglish' ? 'Asli Munafa (In-Hand Profit)' : (t.accounting?.netProfit || 'Net Profit')}:
            </Text>
            <Text style={[s.size11, s.textFaint, s.mt1]}>
              Net Margin: {netMargin}%
            </Text>
          </View>
          <View style={[s.alignEnd, s.gap4]}>
            <Text
              style={[
                styles.metricVal,
                s.text, s.weight800, s.size19,
              ]}
            >
              {formatRupees(netProfitPaise)}
            </Text>
            <View
              style={[
                styles.netPill,
                netProfitPaise >= 0
                  ? s.noticeSuccess
                  : s.noticeDanger,
              ]}
            >
              <Text
                style={[
                  styles.netPillText,
                  netProfitPaise >= 0 ? s.textSuccess : s.textDanger,
                ]}
              >
                {netProfitPaise >= 0 ? '✓ Net Profitable' : '⚠️ Net Deficit'}
              </Text>
            </View>
          </View>
        </View>
      </Card>

      {monthly && (
        <SeriesChart
          title="Sales and costs by month"
          kind="column"
          labels={monthly.labels}
          titles={monthly.titles}
          series={[
            { name: 'Sales', color: colors.chart1, values: monthly.sales },
            { name: 'Costs', color: colors.chart2, values: monthly.costs },
          ]}
          summary="Last 6 months, excl. GST. Costs are stock sold, expenses and wages."
          emptyText="No sales or costs in the last 6 months."
        />
      )}

      {/* 3. 📑 GST COMPLIANCE & INPUT TAX CREDIT (ITC) */}
      <Card style={[styles.sectionCard, s.fillCard]}>
        <View style={styles.sectionHeader}>
          <View style={s.fill}>
            <Text style={[styles.sectionTitle, s.text]}>GST to Pay</Text>
            <Text style={[styles.sectionSub, s.textMuted]}>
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

        <View style={[styles.gstMetricBox, s.fillElevated]}>
          <View style={styles.gstCol}>
            <Text style={[styles.gstColLabel, s.textMuted]}>OUTPUT TAX (SALES)</Text>
            <Text style={[styles.gstColVal, s.text]}>{formatRupees(totalOutputGstPaise)}</Text>
          </View>

          <View style={[styles.gstColDivider, s.fillBorder]} />

          <View style={styles.gstCol}>
            <Text style={[styles.gstColLabel, s.textMuted]}>LESS: INPUT CREDIT (ITC)</Text>
            <Text style={[styles.gstColVal, s.textMuted]}>-{formatRupees(itcPaise)}</Text>
          </View>

          <View style={[styles.gstColDivider, s.fillBorder]} />

          <View style={styles.gstCol}>
            <Text style={[styles.gstColLabel, s.textMuted]}>
              {netGstLiabilityPaise >= 0 ? (language === 'hinglish' ? 'Sarkar ko Bharna GST' : (t.accounting?.gstPayable || 'Net GST to Pay')) : 'ITC CARRY-FORWARD'}
            </Text>
            <Text style={[styles.gstColVal, s.text]}>
              {formatRupees(Math.abs(netGstLiabilityPaise))}
            </Text>
          </View>
        </View>
      </Card>

      {monthly && (
        <SeriesChart
          title="GST by month"
          kind="column"
          labels={monthly.labels}
          titles={monthly.titles}
          series={[
            { name: 'Collected', color: colors.chart1, values: monthly.gstCollected },
            { name: 'Paid', color: colors.chart2, values: monthly.gstPaid },
          ]}
          summary="Last 6 months"
          emptyText="No GST in the last 6 months."
        />
      )}

      {/* 4. 🧾 RECENT OPERATIONAL EXPENSES */}
      <Card style={[styles.sectionCard, s.fillCard]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, s.text]}>Logged Operating Expenses</Text>
          <Badge label={`${expenseList.length} records`} variant="neutral" />
        </View>

        {expenseList.length === 0 ? (
          <Text style={[styles.emptyText, s.textMuted]}>
            No operational expenses logged for this period. Tap "+ Log Expense" to record rent, utilities, tea, or maintenance.
          </Text>
        ) : (
          expenseList.map((exp) => (
            <View key={exp.id} style={[styles.expRow, s.lineBottom]}>
              <View style={[s.fill, s.gap2]}>
                <Text style={[styles.expNotes, s.text]} numberOfLines={1}>
                  {exp.notes || 'Operating Expense'}
                </Text>
                <View style={[s.row, s.gap8]}>
                  <Text style={[styles.expDate, s.textFaint]}>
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
                      <Text style={[styles.receiptTagText, s.textPrimary]}>Slip Attached</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              <Text style={[styles.expAmount, s.text]}>-{formatRupees(exp.amount)}</Text>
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
        <ScrollView style={s.maxH480} showsVerticalScrollIndicator={false}>
          <Input
            label="Expense Title / Payee *"
            value={expTitle}
            onChangeText={setExpTitle}
            placeholder="e.g. Mahavitaran Electricity Bill"
          />
          <Input
            label="Amount (₹) *"
            value={expAmount}
            {...field('amount', setExpAmount)}
            keyboardType="numeric"
            placeholder="1500.00"
          />

          <SelectField
            label="Category"
            value={expCategory}
            options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))}
            onChangeText={(c) => setExpCategory(c as typeof expCategory)}
          />
          <SelectField
            label="Paid From"
            value={expPaymentMode}
            options={[
              { value: 'CASH', label: 'Cash Till Drawer' },
              { value: 'UPI', label: 'Store UPI' },
              { value: 'BANK', label: 'Bank Transfer' },
            ]}
            onChangeText={(m) => setExpPaymentMode(m as typeof expPaymentMode)}
          />

          {/* Receipt Image Picker */}
          <Text style={[styles.formLabel, s.text]}>Receipt / Kaccha Slip Attachment</Text>
          <TouchableOpacity
            style={[
              styles.receiptPickerBox,
              s.fillElevated, s.line,
            ]}
            onPress={handlePromptReceiptOptions}
          >
            {expReceiptUri ? (
              <View style={styles.receiptPreviewContainer}>
                <Image source={{ uri: expReceiptUri }} style={styles.receiptThumb} />
                <View style={s.fill}>
                  <Text style={[styles.receiptAttachTitle, s.text]}>Receipt Photo Attached</Text>
                  <Text style={[styles.receiptAttachSub, s.textMuted]}>Tap to retake or change</Text>
                </View>
                <IconifyIcon name="lucide:check-circle" size={18} color={colors.success} />
              </View>
            ) : (
              <View style={styles.receiptPromptContainer}>
                <IconifyIcon name="lucide:camera" size={20} color={colors.textSecondary} />
                <Text style={[styles.receiptPromptText, s.textMuted]}>
                  Attach Bill / Receipt Photo (Optional)
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <Button
            title={isSavingExpense ? 'Saving Expense...' : 'Save Operating Expense'}
            variant="primary"
            style={[s.mt18, s.mb12]}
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
        <ScrollView style={s.maxH420} showsVerticalScrollIndicator={false}>
          {gstSummary.length === 0 ? (
            <Text style={[s.textCentre, s.p20, s.textMuted]}>
              No settled outward sales with GST data found for this period.
            </Text>
          ) : (
            gstSummary.map((hsn) => (
              <View
                key={hsn.hsn_code}
                style={[
                  styles.hsnCard,
                  s.fillElevated, s.line, s.border1,
                ]}
              >
                <View style={styles.hsnTopRow}>
                  <Text style={[styles.hsnCode, s.text]}>HSN: {hsn.hsn_code}</Text>
                  <Text style={[styles.hsnTaxable, s.textMuted]}>
                    Taxable: {formatRupees(hsn.taxable_amount)}
                  </Text>
                </View>
                <View style={styles.hsnTaxRow}>
                  <Text style={[styles.hsnTaxItem, s.textMuted]}>
                    CGST: {formatRupees(hsn.cgst_total)}
                  </Text>
                  <Text style={[styles.hsnTaxItem, s.textMuted]}>
                    SGST: {formatRupees(hsn.sgst_total)}
                  </Text>
                  {hsn.igst_total > 0 && (
                    <Text style={[styles.hsnTaxItem, s.textMuted]}>
                      IGST: {formatRupees(hsn.igst_total)}
                    </Text>
                  )}
                </View>
                <View style={[styles.hsnTotalRow, s.lineTop]}>
                  <Text style={[s.weight800, s.size12, s.text]}>Total Tax:</Text>
                  <Text style={[s.weight800, s.size13, s.text, s.mono]}>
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
          <View style={[s.alignCenter, s.p8]}>
            <Image
              source={{ uri: viewingReceiptUri }}
              style={[s.fullWidth, s.h360, s.rounded]}
              resizeMode="contain"
            />
            <Button
              title="Close Preview"
              variant="outline"
              style={s.mt16}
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
