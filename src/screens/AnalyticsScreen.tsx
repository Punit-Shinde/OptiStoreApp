import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Text } from '../components/ui/Text';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { eyebrow } from '../styles/global';
import { buildSummary, shareText } from '../lib/shareSummary';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getDatabase } from '../lib/db';
import { useStyles } from '../styles/useStyles';

type TimeHorizon = '7D' | '30D' | '90D' | 'YTD';

interface TopProductRow {
  item_id: string;
  name: string;
  hsn: string;
  total_qty_sold: number;
  total_revenue_paise: number;
}

interface TenderDistribution {
  cashPaise: number;
  upiPaise: number;
  khataPaise: number;
  totalPaise: number;
  cashPct: number;
  upiPct: number;
  khataPct: number;
}

interface AnalyticsMetrics {
  revenuePaise: number;
  cogsPaise: number;
  grossProfitPaise: number;
  overheadPaise: number;
  netProfitPaise: number;
  netMarginPct: string;
  grossMarginPct: string;
  growthPct: string;
  isPositiveGrowth: boolean;
  transactionCount: number;
  aovPaise: number;
  totalUnitsSold: number;
  topMoverName: string;
}

export const AnalyticsScreen: React.FC = () => {
  const { colors, businessProfile } = useAppStore();
  const { s } = useStyles();

  const [timeRange, setTimeRange] = useState<TimeHorizon>('30D');
  const [isLoading, setIsLoading] = useState(false);

  const [metrics, setMetrics] = useState<AnalyticsMetrics>({
    revenuePaise: 0,
    cogsPaise: 0,
    grossProfitPaise: 0,
    overheadPaise: 0,
    netProfitPaise: 0,
    netMarginPct: '0.0',
    grossMarginPct: '0.0',
    growthPct: '0.0',
    isPositiveGrowth: true,
    transactionCount: 0,
    aovPaise: 0,
    totalUnitsSold: 0,
    topMoverName: 'N/A',
  });

  const [tenders, setTenders] = useState<TenderDistribution>({
    cashPaise: 0,
    upiPaise: 0,
    khataPaise: 0,
    totalPaise: 0,
    cashPct: 0,
    upiPct: 0,
    khataPct: 0,
  });

  const [topProducts, setTopProducts] = useState<TopProductRow[]>([]);

  // Indian Financial Year Label
  const fyLabel = useMemo(() => {
    const now = new Date();
    const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return `FY ${String(fyStart).slice(-2)}-${String(fyStart + 1).slice(-2)}`;
  }, []);

  // Timestamp Range Bounds
  const getHorizonBounds = useCallback((horizon: TimeHorizon) => {
    const now = Date.now();
    let startTimestamp = 0;

    if (horizon === '7D') {
      startTimestamp = now - 7 * 86400000;
    } else if (horizon === '30D') {
      startTimestamp = now - 30 * 86400000;
    } else if (horizon === '90D') {
      startTimestamp = now - 90 * 86400000;
    } else {
      // YTD: April 1 of current Indian Financial Year
      const d = new Date();
      const fyYear = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
      startTimestamp = new Date(fyYear, 3, 1).getTime();
    }

    const duration = now - startTimestamp;
    const priorStart = startTimestamp - duration;
    const priorEnd = startTimestamp;

    return { currentStart: startTimestamp, priorStart, priorEnd };
  }, []);

  // Fetch Real-time Analytics from SQLite
  const loadAnalyticsData = useCallback(async () => {
    setIsLoading(true);
    try {
      const db = await getDatabase();
      const { currentStart, priorStart, priorEnd } = getHorizonBounds(timeRange);

      // 1. Current Period Sales Revenue & Transaction Count
      const revRow = await db.getFirstAsync<{ rev: number; tx_count: number }>(
        `SELECT 
           COALESCE(SUM(total_amount), 0) AS rev, 
           COUNT(*) AS tx_count 
         FROM transactions 
         WHERE transaction_type = 'SALE' 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [currentStart]
      );
      const revenuePaise = revRow?.rev || 0;
      const txCount = revRow?.tx_count || 0;

      // 2. Prior Baseline Revenue for Growth Comparison
      const priorRevRow = await db.getFirstAsync<{ prior_rev: number }>(
        `SELECT COALESCE(SUM(total_amount), 0) AS prior_rev 
         FROM transactions 
         WHERE transaction_type = 'SALE' 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ? AND created_at < ?`,
        [priorStart, priorEnd]
      );
      const priorRevenuePaise = priorRevRow?.prior_rev || 0;

      // 3. COGS & Volume Sold
      const cogsRow = await db.getFirstAsync<{ cogs: number; total_units: number }>(
        `SELECT 
           COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS cogs,
           COALESCE(SUM(ti.quantity), 0) AS total_units
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.transaction_type = 'SALE' 
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0 
           AND t.created_at >= ?`,
        [currentStart]
      );
      const cogsPaise = cogsRow?.cogs || 0;
      const totalUnitsSold = cogsRow?.total_units || 0;

      // 4. Operating Overhead & Wages
      const expRow = await db.getFirstAsync<{ total_exp: number }>(
        `SELECT COALESCE(SUM(amount), 0) AS total_exp 
         FROM ledger_entries 
         WHERE account_category IN ('EXPENSE', 'SALARY') 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [currentStart]
      );
      const overheadPaise = expRow?.total_exp || 0;

      // 5. Derived Financial Indicators
      const grossProfitPaise = revenuePaise - cogsPaise;
      const netProfitPaise = grossProfitPaise - overheadPaise;
      const grossMarginPct = revenuePaise > 0 ? ((grossProfitPaise / revenuePaise) * 100).toFixed(1) : '0.0';
      const netMarginPct = revenuePaise > 0 ? ((netProfitPaise / revenuePaise) * 100).toFixed(1) : '0.0';
      const aovPaise = txCount > 0 ? Math.round(revenuePaise / txCount) : 0;

      let growthPct = '0.0';
      let isPositiveGrowth = true;
      if (priorRevenuePaise > 0) {
        const diff = ((revenuePaise - priorRevenuePaise) / priorRevenuePaise) * 100;
        growthPct = (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%';
        isPositiveGrowth = diff >= 0;
      } else if (revenuePaise > 0) {
        growthPct = '+100.0%';
        isPositiveGrowth = true;
      }

      // 6. Tender Channels Distribution (Cash, UPI, Khata)
      const tenderRow = await db.getFirstAsync<{
        total_cash: number;
        total_upi: number;
        total_khata: number;
        total_tendered: number;
      }>(
        `SELECT 
           COALESCE(SUM(cash_paid), 0) AS total_cash,
           COALESCE(SUM(upi_paid), 0) AS total_upi,
           COALESCE(SUM(khata_added), 0) AS total_khata,
           COALESCE(SUM(cash_paid + upi_paid + khata_added), 0) AS total_tendered
         FROM transactions 
         WHERE transaction_type = 'SALE' 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [currentStart]
      );

      const cashPaise = tenderRow?.total_cash || 0;
      const upiPaise = tenderRow?.total_upi || 0;
      const khataPaise = tenderRow?.total_khata || 0;
      const totalTendered = tenderRow?.total_tendered || 0;

      let cashPct = 0;
      let upiPct = 0;
      let khataPct = 0;
      if (totalTendered > 0) {
        cashPct = Math.round((cashPaise / totalTendered) * 100);
        upiPct = Math.round((upiPaise / totalTendered) * 100);
        khataPct = Math.max(0, 100 - cashPct - upiPct); // Exact 100% sum
      }

      setTenders({
        cashPaise,
        upiPaise,
        khataPaise,
        totalPaise: totalTendered,
        cashPct,
        upiPct,
        khataPct,
      });

      // 7. Top 5 Revenue Generating SKUs
      const topRows = await db.getAllAsync<TopProductRow>(
        `SELECT 
           ti.item_id,
           ti.item_name_snapshot AS name,
           ti.hsn_code_snapshot AS hsn,
           COALESCE(SUM(ti.quantity), 0) AS total_qty_sold,
           COALESCE(SUM(ti.line_total), 0) AS total_revenue_paise
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.transaction_type = 'SALE' 
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0 
           AND t.created_at >= ?
         GROUP BY ti.item_id
         ORDER BY total_revenue_paise DESC 
         LIMIT 5`,
        [currentStart]
      );
      setTopProducts(topRows);

      setMetrics({
        revenuePaise,
        cogsPaise,
        grossProfitPaise,
        overheadPaise,
        netProfitPaise,
        netMarginPct,
        grossMarginPct,
        growthPct,
        isPositiveGrowth,
        transactionCount: txCount,
        aovPaise,
        totalUnitsSold,
        topMoverName: topRows.length > 0 ? topRows[0].name : 'N/A',
      });
    } catch (err) {
      console.error('[AnalyticsScreen] Failed to load analytics:', err);
    } finally {
      setIsLoading(false);
    }
  }, [timeRange, getHorizonBounds]);

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  const pluralize = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

  const formatRupees = (paise: number) =>
    `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const formatRupeesShort = (paise: number) =>
    `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;

  const handleShareSummary = () =>
    shareText(
      buildSummary({
        title: 'Business Summary',
        tradeName: businessProfile.tradeName,
        period: { '7D': 'Last 7 days', '30D': 'Last 30 days', '90D': 'Last 90 days', YTD: `${fyLabel} to date` }[timeRange],
        sections: [
          {
            heading: 'Performance',
            rows: [
              ['Sales (excl. GST)', formatRupees(metrics.revenuePaise)],
              ['Bills', String(metrics.transactionCount)],
              ['Units sold', String(metrics.totalUnitsSold)],
              [`Net profit (${metrics.netMarginPct}%)`, formatRupees(metrics.netProfitPaise)],
            ],
          },
          {
            heading: 'Payments (incl. GST)',
            rows: [
              ['UPI', formatRupees(tenders.upiPaise)],
              ['Cash', formatRupees(tenders.cashPaise)],
              ['On udhar', formatRupees(tenders.khataPaise)],
            ],
          },
          ...(topProducts.length
            ? [{
                heading: 'Top products',
                rows: topProducts.map((p): [string, string] => [p.name, `${p.total_qty_sold} sold, ${formatRupees(p.total_revenue_paise)} incl. GST`]),
              }]
            : []),
        ],
      })
    );

  // Quick Action Dialog Handlers with Live SQLite Numbers
  const handleShowSalesAnalytics = () => {
    Alert.alert(
      'Sales Volume & Order Analytics',
      `• Total Settled Invoices: ${metrics.transactionCount}\n• Sales Revenue (excl. GST): ${formatRupees(
        metrics.revenuePaise
      )}\n• Average Order Value (excl. GST): ${formatRupees(
        metrics.aovPaise
      )}\n• Comparative Growth: ${metrics.growthPct}`
    );
  };

  const handleShowInventoryAnalytics = () => {
    Alert.alert(
      'Inventory Movement Analytics',
      `• Total Items Sold: ${pluralize(metrics.totalUnitsSold, 'unit')}\n• Fastest Mover SKU: ${metrics.topMoverName}\n• Total Product Lines Active: ${topProducts.length}\n• Aggregated COGS: ${formatRupees(
        metrics.cogsPaise
      )}`
    );
  };

  const handleShowProfitabilityBreakdown = () => {
    Alert.alert(
      'Profitability & Operating Ratios',
      `• Gross Operating Profit: ${formatRupees(
        metrics.grossProfitPaise
      )} (${metrics.grossMarginPct}%)\n• Operating Overhead & Wages: ${formatRupees(
        metrics.overheadPaise
      )}\n• Net Bottom-Line Profit: ${formatRupees(
        metrics.netProfitPaise
      )} (${metrics.netMarginPct}%)\n• Health: ${metrics.netProfitPaise >= 0 ? 'Profitable' : 'Deficit'}`
    );
  };

  const handleShowTenderAnalytics = () => {
    Alert.alert(
      'Payment Channels Distribution',
      `• Digital UPI: ${formatRupees(tenders.upiPaise)} (${tenders.upiPct}%)\n• Physical Cash: ${formatRupees(
        tenders.cashPaise
      )} (${tenders.cashPct}%)\n• Customer Khata Credit: ${formatRupees(
        tenders.khataPaise
      )} (${tenders.khataPct}%)\n• Total Settlement: ${formatRupees(tenders.totalPaise)}`
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Module Title Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Store Intelligence</Text>
          <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
            Based on your completed sales
          </Text>
        </View>

        {/* 1. Time Range Segmented Pills */}
        <View style={[styles.rangeRow, { backgroundColor: colors.card }]}>
          {(
            [
              { id: '7D', label: '7D' },
              { id: '30D', label: '30D' },
              { id: '90D', label: '90D' },
              { id: 'YTD', label: fyLabel },
            ] as const
          ).map((r) => {
            const isActive = timeRange === r.id;
            return (
              <TouchableOpacity
                key={r.id}
                style={[
                  styles.rangePill,
                  isActive && {
                    backgroundColor: colors.primary,
                  },
                ]}
                activeOpacity={0.7}
                onPress={() => setTimeRange(r.id)}
              >
                <Text
                  style={[
                    styles.rangePillText,
                    {
                      color: isActive ? colors.onPrimary : colors.textSecondary,
                      fontWeight: isActive ? '900' : '600',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {r.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {isLoading && (
        <ActivityIndicator size="small" color={colors.text} style={{ marginVertical: 4 }} />
      )}

      {/* 2. BUSINESS DASHBOARD CARD - High Contrast & Monochromatic */}
      <Card
        style={[
          styles.dashCard,
          {
            backgroundColor: colors.card,
          },
        ]}
      >
        <View style={styles.dashCardHeader}>
          <Text style={[styles.dashCardTitle, { color: colors.textSecondary }]}>
            BUSINESS PERFORMANCE ({timeRange})
          </Text>
          <Badge
            label={
              timeRange === '7D'
                ? 'Past 7 Days'
                : timeRange === '30D'
                ? 'Past 30 Days'
                : timeRange === '90D'
                ? 'Past Quarter'
                : fyLabel
            }
            variant="neutral"
          />
        </View>

        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>├─ Sales Revenue (excl. GST):</Text>
          <Text style={[styles.dashVal, { color: colors.text }]}>{formatRupees(metrics.revenuePaise)}</Text>
        </View>

        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>├─ Cost of Goods (COGS):</Text>
          <Text style={[styles.dashVal, { color: colors.textSecondary }]}>-{formatRupees(metrics.cogsPaise)}</Text>
        </View>

        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>├─ Operating Overhead & Wages:</Text>
          <Text style={[styles.dashVal, { color: colors.textSecondary }]}>-{formatRupees(metrics.overheadPaise)}</Text>
        </View>

        <View style={[styles.dashDivider, { backgroundColor: colors.border }]} />

        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.text, fontWeight: '800' }]}>├─ Net Bottom-Line Profit:</Text>
          <Text
            style={[
              styles.dashVal,
              {
                color: metrics.netProfitPaise >= 0 ? colors.success : colors.danger,
                fontWeight: '900',
              },
            ]}
          >
            {formatRupees(metrics.netProfitPaise)}
          </Text>
        </View>

        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>├─ Net Profit Margin:</Text>
          <Text style={[styles.dashVal, { color: colors.text }]}>{metrics.netMarginPct}%</Text>
        </View>

        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>├─ Period Growth:</Text>
          <Text
            style={[
              styles.dashVal,
              {
                color: metrics.isPositiveGrowth ? colors.success : colors.danger,
                fontWeight: '800',
              },
            ]}
          >
            {metrics.growthPct}
          </Text>
        </View>

        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>└─ Invoices Settled:</Text>
          <Text style={[styles.dashVal, { color: colors.text }]}>
            {pluralize(metrics.transactionCount, 'bill')} ({formatRupeesShort(metrics.aovPaise)} AOV)
          </Text>
        </View>
      </Card>

      {/* 3. OPERATIONAL QUICK ACTIONS - Live SQLite Audits */}
      <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>STORE AUDIT TOOLS</Text>
      <View style={styles.quickActionsGrid}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.card }]}
          activeOpacity={0.75}
          onPress={handleShowSalesAnalytics}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:trending-up" size={18} color={colors.text} />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>Sales Velocity</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>
            {pluralize(metrics.transactionCount, 'bill')} • {formatRupeesShort(metrics.aovPaise)} AOV
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.card }]}
          activeOpacity={0.75}
          onPress={handleShowInventoryAnalytics}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:box" size={18} color={colors.text} />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>Inventory Flow</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>
            {pluralize(metrics.totalUnitsSold, 'unit')} sold
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.card }]}
          activeOpacity={0.75}
          onPress={handleShowProfitabilityBreakdown}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:calculator" size={18} color={colors.text} />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>Profitability</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>
            {metrics.netMarginPct}% net margin
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.card }]}
          activeOpacity={0.75}
          onPress={handleShowTenderAnalytics}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:wallet" size={18} color={colors.text} />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>Payment Modes</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>
            {tenders.upiPct}% UPI • {tenders.cashPct}% Cash
          </Text>
        </TouchableOpacity>
      </View>

      {/* 4. REAL PAYMENT MODES BREAKDOWN (No fictitious Card/POS) */}
      <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>PAYMENTS COLLECTED (INCL. GST)</Text>
      <Card style={[styles.chartCard, { backgroundColor: colors.card }]}>
        {/* UPI / QR CODE */}
        <View style={styles.modeRow}>
          <View style={styles.modeTextRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.tenderDot, s.fillSuccess]} />
              <Text style={[styles.modeName, { color: colors.text }]}>UPI & QR Code</Text>
            </View>
            <Text style={[styles.modeAmount, { color: colors.text }]}>
              {formatRupees(tenders.upiPaise)}{' '}
              <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>({tenders.upiPct}%)</Text>
            </Text>
          </View>
          <View style={[styles.barBg, { backgroundColor: colors.surfaceElevated }]}>
            <View style={[styles.barFill, { width: `${tenders.upiPct}%` as any, backgroundColor: colors.success }]} />
          </View>
        </View>

        {/* CASH TILL */}
        <View style={styles.modeRow}>
          <View style={styles.modeTextRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.tenderDot, { backgroundColor: colors.text }]} />
              <Text style={[styles.modeName, { color: colors.text }]}>Cash Till Drawer</Text>
            </View>
            <Text style={[styles.modeAmount, { color: colors.text }]}>
              {formatRupees(tenders.cashPaise)}{' '}
              <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>({tenders.cashPct}%)</Text>
            </Text>
          </View>
          <View style={[styles.barBg, { backgroundColor: colors.surfaceElevated }]}>
            <View
              style={[
                styles.barFill,
                { width: `${tenders.cashPct}%` as any, backgroundColor: colors.text },
              ]}
            />
          </View>
        </View>

        {/* KHATA CREDIT */}
        <View style={[styles.modeRow, { marginBottom: 0 }]}>
          <View style={styles.modeTextRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.tenderDot, s.fillWarning]} />
              <Text style={[styles.modeName, { color: colors.text }]}>Customer Khata (Credit)</Text>
            </View>
            <Text style={[styles.modeAmount, { color: colors.text }]}>
              {formatRupees(tenders.khataPaise)}{' '}
              <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>({tenders.khataPct}%)</Text>
            </Text>
          </View>
          <View style={[styles.barBg, { backgroundColor: colors.surfaceElevated }]}>
            <View style={[styles.barFill, { width: `${tenders.khataPct}%` as any, backgroundColor: colors.warning }]} />
          </View>
        </View>
      </Card>

      {/* 5. 🏆 TOP MOVING PRODUCTS BY REVENUE */}
      <Text style={[styles.sectionHeading, { color: colors.textSecondary, marginTop: 14 }]}>
        TOP SELLING PRODUCTS ({timeRange}, INCL. GST)
      </Text>
      <Card style={[styles.topCard, { backgroundColor: colors.card }]}>
        {topProducts.length === 0 ? (
          <Text style={[styles.emptyTopText, { color: colors.textSecondary }]}>
            No completed sales recorded in this period.
          </Text>
        ) : (
          topProducts.map((p, idx) => (
            <View
              key={p.item_id}
              style={[
                styles.prodRow,
                {
                  borderBottomColor: colors.border,
                  borderBottomWidth: idx === topProducts.length - 1 ? 0 : 1,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.prodName, { color: colors.text }]} numberOfLines={1}>
                  #{idx + 1} {p.name}
                </Text>
                <Text style={[styles.prodSub, { color: colors.textSecondary }]}>
                  HSN: {p.hsn || '0000'} • Units Sold: {p.total_qty_sold}
                </Text>
              </View>
              <Text style={[styles.prodPrice, { color: colors.text }]}>
                {formatRupees(p.total_revenue_paise)}
              </Text>
            </View>
          ))
        )}
      </Card>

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
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  headerRow: {
    gap: 10,
    marginBottom: 4,
  },
  headerTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  headerSub: { fontSize: 11.5, marginTop: 2 },
  rangeRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 2.5,
    gap: 2,
  },
  rangePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangePillText: {
    fontSize: 12,
  },
  dashCard: { borderRadius: 16, padding: 16 },
  dashCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  dashCardTitle: {
    ...eyebrow,
  },
  dashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3.5,
  },
  dashLabel: { flexShrink: 1, marginRight: 8, fontSize: 12.5, fontFamily: 'monospace' },
  dashVal: { fontSize: 13, fontWeight: '700', fontFamily: 'monospace' },
  dashDivider: { height: 1, marginVertical: 8 },
  sectionHeading: {
    ...eyebrow,
    marginTop: 4,
    marginBottom: 2,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionCard: {
    width: '48.3%',
    borderRadius: 14,
    padding: 12,
    gap: 2,
  },
  actionIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  actionTitle: { fontSize: 13, fontWeight: '700' },
  actionSub: { fontSize: 11, marginTop: 2 },
  chartCard: { borderRadius: 16, padding: 14, gap: 12 },
  modeRow: { gap: 4 },
  modeTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tenderDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  modeName: { fontSize: 12.5, fontWeight: '700' },
  modeAmount: { fontSize: 12.5, fontWeight: '800', fontFamily: 'monospace' },
  barBg: { height: 7, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  topCard: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 4 },
  emptyTopText: {
    fontSize: 12.5,
    textAlign: 'center',
    paddingVertical: 16,
  },
  prodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  prodName: { fontSize: 13, fontWeight: '700' },
  prodSub: { fontSize: 11, marginTop: 2 },
  prodPrice: { fontSize: 13.5, fontWeight: '900', fontFamily: 'monospace' },
});
