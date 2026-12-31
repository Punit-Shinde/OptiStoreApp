import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, TouchableOpacity, Image } from 'react-native';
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
import { LoadArea, startLoad, type LoadState } from '../components/ui/LoadArea';
import { Skeleton } from '../components/ui/Skeleton';
import { HeroCard } from '../components/ui/HeroCard';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { computed } from '../styles/global';
import { getDatabase, generateUUID } from '../lib/db';
import { compressAndStoreMedia, getAbsoluteMediaPath } from '../lib/mediaEngine';
import { promptProductImageOptions } from '../lib/imagePickerHelper';
import { chargesGst } from '../lib/taxEngine';
import { parseAmount } from '../lib/utils';
import { useStyles } from '../styles/useStyles';
import { accountingStyles as styles } from '../styles/screens/accounting';

type PeriodOption = 'today' | 'mtd' | 'ytd' | 'all';
type AccountingSection = 'pnl' | 'gst' | 'expenses';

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

const EXPENSE_CATEGORIES = ['Rent', 'Electricity & Water', 'Wages', 'Tea & Pooja', 'Repairs', 'Other'] as const;

export const AccountingScreen: React.FC = () => {
  const { featureFlags, businessProfile, colors, t } = useAppStore();
  const { s } = useStyles();

  // Period Horizon & Sub-View State
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodOption>('mtd');
  const [activeSection, setActiveSection] = useState<AccountingSection>('pnl');

  // Financial Metrics State (In Paise)
  const [grossRevenuePaise, setGrossRevenuePaise] = useState(0);
  const [cogsPaise, setCogsPaise] = useState(0);
  const [generalExpensesPaise, setGeneralExpensesPaise] = useState(0);
  const [salaryExpensesPaise, setSalaryExpensesPaise] = useState(0);
  const [itcPaise, setItcPaise] = useState(0);
  const [gstSummary, setGstSummary] = useState<HsnGstSummary[]>([]);
  const [expenseList, setExpenseList] = useState<ExpenseRow[]>([]);
  const [load, setLoad] = useState<LoadState>('loading');
  const isLoading = load !== 'ready';

  // Modals
  const [expenseModalVisible, setExpenseModalVisible] = useState(false);
  const [gstModalVisible, setGstModalVisible] = useState(false);
  const [viewingReceiptUri, setViewingReceiptUri] = useState<string | null>(null);

  // Form State
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<
    'Rent' | 'Electricity & Water' | 'Wages' | 'Tea & Pooja' | 'Repairs' | 'Other'
  >('Electricity & Water');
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
    setLoad(startLoad);
    try {
      const db = await getDatabase();
      const startTimestamp = getPeriodStartTimestamp(selectedPeriod);

      // 1. Gross Revenue (Taxable amount of completed sales)
      const revRow = await db.getFirstAsync<{ rev: number }>(
        `SELECT COALESCE(SUM(total_amount), 0) AS rev 
         FROM transactions 
         WHERE transaction_type IN ('SALE', 'RETURN') 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [startTimestamp],
      );
      setGrossRevenuePaise(revRow?.rev || 0);

      // 2. Cost of Goods Sold (COGS)
      const cogsRow = await db.getFirstAsync<{ cogs: number }>(
        `SELECT COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS cogs 
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.transaction_type IN ('SALE', 'RETURN') 
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0 
           AND t.created_at >= ?`,
        [startTimestamp],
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
        [startTimestamp],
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
        [startTimestamp],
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
         WHERE t.transaction_type IN ('SALE', 'RETURN')
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0
           AND t.created_at >= ?
         GROUP BY ti.hsn_code_snapshot
         ORDER BY taxable_amount DESC`,
        [startTimestamp],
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
        [startTimestamp],
      );
      setExpenseList(recentExpenses);
      setMonthly(await loadMonthlyAccounts(db));
      setLoad('ready');
    } catch (err) {
      console.error('[AccountingScreen] Failed to load financial data:', err);
      setLoad('failed');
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
  // GST paid on purchases can only be claimed by a store with a GSTIN
  const hasGst = chargesGst(businessProfile);
  const claimablePaise = hasGst ? itcPaise : 0;
  const netGstLiabilityPaise = totalOutputGstPaise - claimablePaise;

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
        title: 'Accounts',
        tradeName: businessProfile.tradeName,
        gstin: businessProfile.gstin,
        period,
        sections: [
          {
            heading: 'Profit and loss',
            rows: [
              ['Sales (without GST)', formatRupees(grossRevenuePaise)],
              ['Cost of items sold', formatRupees(cogsPaise)],
              ['Profit before expenses', formatRupees(grossProfitPaise)],
              ['Expenses', formatRupees(generalExpensesPaise)],
              ['Staff pay', formatRupees(salaryExpensesPaise)],
              [`Final profit (${netMargin}%)`, formatRupees(netProfitPaise)],
            ],
          },
          {
            heading: 'GST',
            rows: [
              ['CGST on sales', formatRupees(gstSummary.reduce((sum, h) => sum + h.cgst_total, 0))],
              ['SGST on sales', formatRupees(gstSummary.reduce((sum, h) => sum + h.sgst_total, 0))],
              ['IGST on sales', formatRupees(gstSummary.reduce((sum, h) => sum + h.igst_total, 0))],
              ['Total GST on sales', formatRupees(totalOutputGstPaise)],
              ['GST paid on purchases', formatRupees(claimablePaise)],
              [
                netGstLiabilityPaise >= 0 ? 'GST to pay' : 'Extra GST paid, use it next time',
                formatRupees(Math.abs(netGstLiabilityPaise)),
              ],
            ],
          },
          ...(gstSummary.length
            ? [
                {
                  heading: 'Sales by HSN',
                  rows: gstSummary.map((h): [string, string] => [
                    `HSN ${h.hsn_code}`,
                    `${formatRupees(h.taxable_amount)} + tax ${formatRupees(h.tax_total)}`,
                  ]),
                },
              ]
            : []),
        ],
      }),
    );
  };

  const handlePromptReceiptOptions = () => {
    promptProductImageOptions((uri) => setExpReceiptUri(uri), Boolean(expReceiptUri));
  };

  const { fail, field } = useFieldErrors(expenseModalVisible);

  const handleLogExpense = async () => {
    const amt = parseAmount(expAmount);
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
          "SELECT id, expected_cash FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1",
        );
        if (!activeShift) {
          Alert.alert('Cash Drawer Not Open', 'Open the cash drawer before you pay in cash, or choose Bank or UPI.');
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
      const payoutTag = expPaymentMode === 'CASH' ? '[Cash]' : `[${expPaymentMode}]`;
      const finalNotes = `${expCategory}: ${title} ${payoutTag}`;

      await db.withTransactionAsync(async () => {
        // 1. Insert into ledger_entries
        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, contact_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at, payment_mode
          ) VALUES (?, null, null, 'EXPENSE', 'DEBIT', ?, ?, ?, 0, ?, ?)`,
          [ledgerId, amtPaise, storedReceiptPath, finalNotes, now, expPaymentMode],
        );

        // 2. If paid from till cash, decrement active shift expected cash
        if (expPaymentMode === 'CASH' && activeShiftId) {
          await db.runAsync('UPDATE cash_shifts SET expected_cash = MAX(0, expected_cash - ?) WHERE id = ?', [
            amtPaise,
            activeShiftId,
          ]);
        }
      });

      setExpenseModalVisible(false);
      setExpTitle('');
      setExpAmount('');
      setExpReceiptUri(null);
      await loadFinancialData();
      Alert.alert('Expense Saved', `₹${amt.toFixed(2)} saved under ${expCategory}.`);
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save the expense.');
    } finally {
      setIsSavingExpense(false);
    }
  };

  const cogsShare =
    grossRevenuePaise > 0 ? Math.min(100, Math.max(0, Math.round((cogsPaise / grossRevenuePaise) * 100))) : 0;
  const expShare =
    grossRevenuePaise > 0
      ? Math.min(100 - cogsShare, Math.max(0, Math.round((totalOperatingExpensesPaise / grossRevenuePaise) * 100)))
      : 0;
  const profitShare = Math.max(0, 100 - cogsShare - expShare);
  const gstCompareMax = Math.max(1, totalOutputGstPaise, claimablePaise);

  return (
    <ScrollView
      style={[styles.container, s.fillCanvas]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <HeroCard
        picture="accounts"
        title={t.navigation.accounts}
        subtitle={t.hero.accounts}
        action={<Button title="+ Expense" variant="primary" size="sm" onPress={() => setExpenseModalVisible(true)} />}
      >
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

        <Tabs
          options={[
            { value: 'pnl', label: 'Profit', icon: 'lucide:trending-up' },
            { value: 'gst', label: 'GST', icon: 'lucide:receipt' },
            {
              value: 'expenses',
              label: 'Expenses',
              icon: 'lucide:file-text',
              badge: expenseList.length ? String(expenseList.length) : undefined,
            },
          ]}
          value={activeSection}
          onChange={setActiveSection}
        />
      </HeroCard>

      <LoadArea
        state={load}
        skeleton={<Skeleton cards={2} chart={activeSection !== 'expenses'} />}
        onRetry={loadFinancialData}
        style={s.gap14}
      >
        {activeSection === 'pnl' && (
          <>
            {/* 2. P&L EXECUTIVE SUMMARY - Icon-anchored + Visual Margin Bar */}
            <Card style={[styles.summaryCard, s.fillCard]}>
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardHeaderTitle, s.textMuted]}>PROFIT AND LOSS</Text>
                <Badge
                  label={
                    selectedPeriod === 'today'
                      ? 'Today'
                      : selectedPeriod === 'mtd'
                        ? 'This month'
                        : selectedPeriod === 'ytd'
                          ? 'This year'
                          : 'All time'
                  }
                  variant="neutral"
                />
              </View>
              <Text style={[styles.cardSubTitle, s.textFaint]}>From your paid bills and saved expenses</Text>

              {/* Proportional Revenue Split Bar */}
              {grossRevenuePaise > 0 && (
                <View style={[s.gap6, s.mb12]}>
                  <View style={s.stackedBar}>
                    <View style={[s.stackedSegment, s.fillControl, computed.widthPercent(cogsShare)]} />
                    <View style={[s.stackedSegment, s.fillWarning, computed.widthPercent(expShare)]} />
                    {netProfitPaise > 0 && (
                      <View style={[s.stackedSegment, s.fillSuccess, computed.widthPercent(profitShare)]} />
                    )}
                  </View>
                  <View style={[s.row, s.wrap, s.gap12]}>
                    <Text style={[s.size12, s.textMuted]}>Stock Cost: {cogsShare}%</Text>
                    <Text style={[s.size12, s.textWarning]}>Expenses: {expShare}%</Text>
                    <Text style={[s.size12, netProfitPaise >= 0 ? s.textSuccess : s.textDanger]}>
                      Left: {netMargin}%
                    </Text>
                  </View>
                </View>
              )}

              <View style={s.metricRowClean}>
                <View style={s.metricRowLeft}>
                  <View style={[s.iconCircleSm, s.softPrimary]}>
                    <IconifyIcon name="lucide:trending-up" size={15} color={colors.primary} />
                  </View>
                  <Text style={s.metricRowLabel}>{t.accounting.totalSales} (without GST)</Text>
                </View>
                <Text style={s.metricRowVal}>{formatRupees(grossRevenuePaise)}</Text>
              </View>

              <View style={s.metricRowClean}>
                <View style={s.metricRowLeft}>
                  <View style={s.iconCircleSm}>
                    <IconifyIcon name="lucide:box" size={15} color={colors.textSecondary} />
                  </View>
                  <Text style={s.metricRowLabel}>{t.accounting.purchaseCost}</Text>
                </View>
                <Text style={[s.metricRowVal, s.textMuted]}>-{formatRupees(cogsPaise)}</Text>
              </View>

              <View style={[styles.divider, s.fillBorder]} />

              <View style={s.metricRowClean}>
                <Text style={s.metricRowLabelStrong}>Profit before expenses ({grossMargin}%)</Text>
                <Text style={[s.metricRowVal, s.weight800]}>{formatRupees(grossProfitPaise)}</Text>
              </View>

              <View style={s.metricRowClean}>
                <View style={s.metricRowLeft}>
                  <View style={[s.iconCircleSm, s.softWarning]}>
                    <IconifyIcon name="lucide:receipt" size={15} color={colors.warning} />
                  </View>
                  <Text style={s.metricRowLabel}>{t.accounting.operatingExpenses}</Text>
                </View>
                <Text style={[s.metricRowVal, s.textMuted]}>-{formatRupees(generalExpensesPaise)}</Text>
              </View>

              <View style={s.metricRowClean}>
                <View style={s.metricRowLeft}>
                  <View style={s.iconCircleSm}>
                    <IconifyIcon name="lucide:users" size={15} color={colors.textSecondary} />
                  </View>
                  <Text style={s.metricRowLabel}>Staff pay</Text>
                </View>
                <Text style={[s.metricRowVal, s.textMuted]}>-{formatRupees(salaryExpensesPaise)}</Text>
              </View>

              <View style={[styles.divider, s.fillBorder, s.h1_5]} />

              <View style={s.metricRowClean}>
                <View>
                  <Text style={s.metricRowLabelStrong}>{t.accounting.netProfit}</Text>
                  <Text style={[s.size12, s.textFaint, s.mt1]}>{netMargin}% of sales</Text>
                </View>
                <View style={[s.alignEnd, s.gap4]}>
                  <Text style={[styles.metricVal, s.text, s.weight800, s.size19]}>{formatRupees(netProfitPaise)}</Text>
                  <Badge
                    label={netProfitPaise >= 0 ? 'In profit' : 'In loss'}
                    variant={netProfitPaise >= 0 ? 'success' : 'danger'}
                  />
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
                summary="Last 6 months, without GST. Costs are items sold, expenses and staff pay."
                emptyText="No sales or costs in the last 6 months."
              />
            )}
          </>
        )}

        {activeSection === 'gst' && (
          <>
            {/* 3. GST COMPLIANCE & INPUT TAX CREDIT (ITC) */}
            <Card style={[styles.sectionCard, s.fillCard]}>
              <View style={styles.sectionHeader}>
                <View style={s.fill}>
                  <Text style={[styles.sectionTitle, s.text]}>GST Summary</Text>
                  <Text style={[styles.sectionSub, s.textMuted]}>
                    {hasGst
                      ? 'GST you collected, less GST you paid on purchases'
                      : 'Your store has no GSTIN, so new bills charge no GST and GST you paid cannot be claimed.'}
                  </Text>
                </View>
                <Button title="See by HSN" variant="outline" size="sm" onPress={() => setGstModalVisible(true)} />
              </View>

              <View style={[s.gap10, s.mt6]}>
                <View style={s.gap4}>
                  <View style={s.metricRowClean}>
                    <Text style={s.metricRowLabel}>GST on sales</Text>
                    <Text style={s.metricRowVal}>{formatRupees(totalOutputGstPaise)}</Text>
                  </View>
                  <View style={s.progressTrack}>
                    <View
                      style={[
                        s.progressFill,
                        s.fillPrimary,
                        computed.widthPercent(Math.round((totalOutputGstPaise / gstCompareMax) * 100)),
                      ]}
                    />
                  </View>
                </View>

                <View style={s.gap4}>
                  <View style={s.metricRowClean}>
                    <Text style={s.metricRowLabel}>Less: GST paid on purchases</Text>
                    <Text style={[s.metricRowVal, s.textSuccess]}>-{formatRupees(claimablePaise)}</Text>
                  </View>
                  <View style={s.progressTrack}>
                    <View
                      style={[
                        s.progressFill,
                        s.fillSuccess,
                        computed.widthPercent(Math.round((claimablePaise / gstCompareMax) * 100)),
                      ]}
                    />
                  </View>
                </View>

                <View style={[styles.divider, s.fillBorder]} />

                <View style={s.metricRowClean}>
                  <Text style={s.metricRowLabelStrong}>
                    {netGstLiabilityPaise >= 0 ? t.accounting.gstPayable : 'Extra GST paid, use it next time'}
                  </Text>
                  <Text
                    style={[
                      styles.metricVal,
                      s.weight800,
                      s.size19,
                      netGstLiabilityPaise >= 0 ? s.text : s.textSuccess,
                    ]}
                  >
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
          </>
        )}

        {activeSection === 'expenses' && (
          /* 4. RECENT OPERATIONAL EXPENSES */
          <Card style={[styles.sectionCard, s.fillCard]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, s.text]}>Expenses</Text>
              <Badge label={`${expenseList.length} saved`} variant="neutral" />
            </View>

            {expenseList.length === 0 ? (
              <Text style={[styles.emptyText, s.textMuted]}>
                No expenses in this period. Tap &quot;+ Expense&quot; to add rent, electricity, tea or repairs.
              </Text>
            ) : (
              expenseList.map((exp) => (
                <View key={exp.id} style={[styles.expRow, s.lineBottom]}>
                  <View style={[s.iconCircleSm, s.mr10]}>
                    <IconifyIcon name="lucide:file-text" size={14} color={colors.textSecondary} />
                  </View>
                  <View style={[s.fill, s.gap2]}>
                    <Text style={[styles.expNotes, s.text]} numberOfLines={1}>
                      {exp.notes || 'Expense'}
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
                          <Text style={[styles.receiptTagText, s.textPrimary]}>Slip photo added</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                  <Text style={[styles.expAmount, s.text]}>-{formatRupees(exp.amount)}</Text>
                </View>
              ))
            )}
          </Card>
        )}
      </LoadArea>

      {/* Log Expense Modal */}
      <Modal visible={expenseModalVisible} title="Add Expense" onClose={() => setExpenseModalVisible(false)}>
        <View>
          <Input
            label="What was it for? *"
            value={expTitle}
            onChangeText={setExpTitle}
            placeholder="Example: Mahavitaran Electricity Bill"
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
              { value: 'CASH', label: 'Cash drawer' },
              { value: 'UPI', label: 'Store UPI' },
              { value: 'BANK', label: 'Bank' },
            ]}
            onChangeText={(m) => setExpPaymentMode(m as typeof expPaymentMode)}
          />

          {/* Receipt Image Picker */}
          <Text style={[styles.formLabel, s.text]}>Photo of the bill or slip</Text>
          <TouchableOpacity
            style={[styles.receiptPickerBox, s.fillElevated, s.line]}
            onPress={handlePromptReceiptOptions}
          >
            {expReceiptUri ? (
              <View style={styles.receiptPreviewContainer}>
                <Image source={{ uri: expReceiptUri }} style={styles.receiptThumb} />
                <View style={s.fill}>
                  <Text style={[styles.receiptAttachTitle, s.text]}>Photo added</Text>
                  <Text style={[styles.receiptAttachSub, s.textMuted]}>Tap to change it</Text>
                </View>
                <IconifyIcon name="lucide:check-circle" size={18} color={colors.success} />
              </View>
            ) : (
              <View style={styles.receiptPromptContainer}>
                <IconifyIcon name="lucide:camera" size={20} color={colors.textSecondary} />
                <Text style={[styles.receiptPromptText, s.textMuted]}>Add a photo (optional)</Text>
              </View>
            )}
          </TouchableOpacity>

          <Button
            title={isSavingExpense ? 'Saving...' : 'Save Expense'}
            variant="primary"
            style={[s.mt18, s.mb12]}
            disabled={isSavingExpense}
            onPress={handleLogExpense}
          />
        </View>
      </Modal>

      {/* GST HSN Breakdown Modal (GSTR-1 Table 12 Compliance) */}
      <Modal visible={gstModalVisible} title="GST by HSN (GSTR-1 Table 12)" onClose={() => setGstModalVisible(false)}>
        <View>
          {gstSummary.length === 0 ? (
            <Text style={[s.textCentre, s.p20, s.textMuted]}>No sales with GST in this period.</Text>
          ) : (
            gstSummary.map((hsn) => (
              <View key={hsn.hsn_code} style={[styles.hsnCard, s.fillElevated, s.line, s.border1]}>
                <View style={styles.hsnTopRow}>
                  <Text style={[styles.hsnCode, s.text]}>HSN: {hsn.hsn_code}</Text>
                  <Text style={[styles.hsnTaxable, s.textMuted]}>
                    Amount without GST: {formatRupees(hsn.taxable_amount)}
                  </Text>
                </View>
                <View style={styles.hsnTaxRow}>
                  <Text style={[styles.hsnTaxItem, s.textMuted]}>CGST: {formatRupees(hsn.cgst_total)}</Text>
                  <Text style={[styles.hsnTaxItem, s.textMuted]}>SGST: {formatRupees(hsn.sgst_total)}</Text>
                  {hsn.igst_total > 0 && (
                    <Text style={[styles.hsnTaxItem, s.textMuted]}>IGST: {formatRupees(hsn.igst_total)}</Text>
                  )}
                </View>
                <View style={[styles.hsnTotalRow, s.lineTop]}>
                  <Text style={[s.weight800, s.size12, s.text]}>Total GST:</Text>
                  <Text style={[s.weight800, s.size13, s.text, s.mono]}>{formatRupees(hsn.tax_total)}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </Modal>

      {/* Receipt Image Full Preview Modal */}
      <Modal visible={Boolean(viewingReceiptUri)} title="Expense photo" onClose={() => setViewingReceiptUri(null)}>
        {!!viewingReceiptUri && (
          <View style={[s.alignCenter, s.p8]}>
            <Image source={{ uri: viewingReceiptUri }} style={[s.fullWidth, s.h360, s.rounded]} resizeMode="contain" />
            <Button title="Close" variant="outline" style={s.mt16} onPress={() => setViewingReceiptUri(null)} />
          </View>
        )}
      </Modal>

      <Button
        title="Share with CA or Partner"
        icon={<IconifyIcon name="lucide:arrow-up-right" size={16} color={colors.text} />}
        variant="outline"
        disabled={isLoading}
        onPress={handleShareSummary}
      />
    </ScrollView>
  );
};
