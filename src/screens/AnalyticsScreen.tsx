import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { Text } from '../components/ui/Text';
import { Tabs } from '../components/ui/Tabs';
import { RankChart, RingChart, SeriesChart } from '../components/ui/Charts';
import { getPeriod, loadSalesTrend, type TimeHorizon } from '../lib/salesSeries';
import { useAppStore } from '../lib/store';
import { buildSummary, shareText } from '../lib/shareSummary';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { LoadArea, startLoad, type LoadState } from '../components/ui/LoadArea';
import { Skeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { HeroCard } from '../components/ui/HeroCard';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { computed, HIT_SLOP } from '../styles/global';
import { getDatabase } from '../lib/db';
import { useStyles } from '../styles/useStyles';
import { analyticsStyles as styles } from '../styles/screens/analytics';

type AnalyticsTab = 'overview' | 'payments' | 'products';
type BreakdownKind = 'sales' | 'profit' | 'orders' | 'inventory' | null;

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
  const { colors, businessProfile, t } = useAppStore();
  const { s } = useStyles();

  const [timeRange, setTimeRange] = useState<TimeHorizon>('30D');
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [detailKind, setDetailKind] = useState<BreakdownKind>(null);
  const [load, setLoad] = useState<LoadState>('loading');
  const isLoading = load !== 'ready';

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

  const fyLabel = useMemo(() => {
    const now = new Date();
    const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return `FY ${String(fyStart).slice(-2)}-${String(fyStart + 1).slice(-2)}`;
  }, []);

  const period = useMemo(() => getPeriod(timeRange), [timeRange]);
  const [trend, setTrend] = useState<{ current: number[]; previous: number[] }>({ current: [], previous: [] });

  const loadAnalyticsData = useCallback(async () => {
    setLoad(startLoad);
    try {
      const db = await getDatabase();
      const { currentStart, priorStart, priorEnd } = period;
      setTrend(await loadSalesTrend(db, period));

      const revRow = await db.getFirstAsync<{ rev: number; tx_count: number }>(
        `SELECT 
           COALESCE(SUM(total_amount), 0) AS rev, 
           COALESCE(SUM(transaction_type = 'SALE'), 0) AS tx_count 
         FROM transactions 
         WHERE transaction_type IN ('SALE', 'RETURN') 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [currentStart],
      );
      const revenuePaise = revRow?.rev || 0;
      const txCount = revRow?.tx_count || 0;

      const priorRevRow = await db.getFirstAsync<{ prior_rev: number }>(
        `SELECT COALESCE(SUM(total_amount), 0) AS prior_rev 
         FROM transactions 
         WHERE transaction_type IN ('SALE', 'RETURN') 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ? AND created_at < ?`,
        [priorStart, priorEnd],
      );
      const priorRevenuePaise = priorRevRow?.prior_rev || 0;

      const cogsRow = await db.getFirstAsync<{ cogs: number; total_units: number }>(
        `SELECT 
           COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS cogs,
           COALESCE(SUM(ti.quantity), 0) AS total_units
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.transaction_type IN ('SALE', 'RETURN') 
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0 
           AND t.created_at >= ?`,
        [currentStart],
      );
      const cogsPaise = cogsRow?.cogs || 0;
      const totalUnitsSold = cogsRow?.total_units || 0;

      const expRow = await db.getFirstAsync<{ total_exp: number }>(
        `SELECT COALESCE(SUM(amount), 0) AS total_exp 
         FROM ledger_entries 
         WHERE account_category IN ('EXPENSE', 'SALARY') 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [currentStart],
      );
      const overheadPaise = expRow?.total_exp || 0;

      const grossProfitPaise = revenuePaise - cogsPaise;
      const netProfitPaise = grossProfitPaise - overheadPaise;
      const grossMarginPct = revenuePaise > 0 ? ((grossProfitPaise / revenuePaise) * 100).toFixed(1) : '0.0';
      const netMarginPct = revenuePaise > 0 ? ((netProfitPaise / revenuePaise) * 100).toFixed(1) : '0.0';
      const aovPaise = txCount > 0 ? Math.round(revenuePaise / txCount) : 0;

      let growthPct = '0.0%';
      let isPositiveGrowth = true;
      if (priorRevenuePaise > 0) {
        const diff = ((revenuePaise - priorRevenuePaise) / priorRevenuePaise) * 100;
        growthPct = (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%';
        isPositiveGrowth = diff >= 0;
      } else if (revenuePaise > 0) {
        growthPct = '+100.0%';
        isPositiveGrowth = true;
      }

      const tenderRow = await db.getFirstAsync<{
        total_cash: number;
        total_upi: number;
        total_khata: number;
      }>(
        `SELECT 
           COALESCE(SUM(cash_paid), 0) AS total_cash,
           COALESCE(SUM(upi_paid), 0) AS total_upi,
           COALESCE(SUM(khata_added), 0) AS total_khata
         FROM transactions 
         WHERE transaction_type IN ('SALE', 'RETURN') 
           AND status IN ('COMPLETED', 'Paid') 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [currentStart],
      );

      // More refunds than sales in one way of paying would be below zero, which a chart cannot show
      const cashPaise = Math.max(0, tenderRow?.total_cash || 0);
      const upiPaise = Math.max(0, tenderRow?.total_upi || 0);
      const khataPaise = Math.max(0, tenderRow?.total_khata || 0);
      const totalTendered = cashPaise + upiPaise + khataPaise;

      let cashPct = 0;
      let upiPct = 0;
      let khataPct = 0;
      if (totalTendered > 0) {
        cashPct = Math.round((cashPaise / totalTendered) * 100);
        upiPct = Math.round((upiPaise / totalTendered) * 100);
        khataPct = Math.max(0, 100 - cashPct - upiPct);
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

      const topRows = await db.getAllAsync<TopProductRow>(
        `SELECT 
           ti.item_id,
           ti.item_name_snapshot AS name,
           ti.hsn_code_snapshot AS hsn,
           COALESCE(SUM(ti.quantity), 0) AS total_qty_sold,
           COALESCE(SUM(ti.line_total), 0) AS total_revenue_paise
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.transaction_type IN ('SALE', 'RETURN') 
           AND t.status IN ('COMPLETED', 'Paid') 
           AND t.is_deleted = 0 
           AND t.created_at >= ?
         GROUP BY ti.item_id
         HAVING total_qty_sold > 0
         ORDER BY total_revenue_paise DESC 
         LIMIT 5`,
        [currentStart],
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
      setLoad('ready');
    } catch (err) {
      console.error('[AnalyticsScreen] Failed to load analytics:', err);
      setLoad('failed');
    }
  }, [period]);

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  const pluralize = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

  const formatRupees = (paise: number) =>
    `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const formatRupeesShort = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;

  const handleShareSummary = () =>
    shareText(
      buildSummary({
        title: 'Business Summary',
        tradeName: businessProfile.tradeName,
        period: { '7D': 'Last 7 days', '30D': 'Last 30 days', '90D': 'Last 90 days', YTD: `${fyLabel} to date` }[
          timeRange
        ],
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
            ? [
                {
                  heading: 'Top products',
                  rows: topProducts.map((p): [string, string] => [
                    p.name,
                    `${p.total_qty_sold} sold, ${formatRupees(p.total_revenue_paise)} incl. GST`,
                  ]),
                },
              ]
            : []),
        ],
      }),
    );

  const cogsShare =
    metrics.revenuePaise > 0
      ? Math.min(100, Math.max(0, Math.round((metrics.cogsPaise / metrics.revenuePaise) * 100)))
      : 0;
  const overheadShare =
    metrics.revenuePaise > 0
      ? Math.min(100 - cogsShare, Math.max(0, Math.round((metrics.overheadPaise / metrics.revenuePaise) * 100)))
      : 0;
  const profitShare = Math.max(0, 100 - cogsShare - overheadShare);

  const detailData: Record<Exclude<BreakdownKind, null>, { title: string; rows: [string, string][] }> = {
    sales: {
      title: 'Sales Breakdown',
      rows: [
        ['Sales Revenue (excl. GST)', formatRupees(metrics.revenuePaise)],
        ['Period Growth', metrics.growthPct],
        ['Settled Bills', String(metrics.transactionCount)],
        ['Average Order Value', formatRupees(metrics.aovPaise)],
      ],
    },
    profit: {
      title: 'Profitability Breakdown',
      rows: [
        ['Gross Profit', `${formatRupees(metrics.grossProfitPaise)} (${metrics.grossMarginPct}%)`],
        ['Cost of Goods Sold', `-${formatRupees(metrics.cogsPaise)}`],
        ['Operating Overhead & Wages', `-${formatRupees(metrics.overheadPaise)}`],
        ['Net Profit', `${formatRupees(metrics.netProfitPaise)} (${metrics.netMarginPct}%)`],
      ],
    },
    orders: {
      title: 'Bills & Basket Size',
      rows: [
        ['Total Settled Bills', String(metrics.transactionCount)],
        ['Average Bill (excl. GST)', formatRupees(metrics.aovPaise)],
        ['Total Sales', formatRupees(metrics.revenuePaise)],
      ],
    },
    inventory: {
      title: 'Inventory Velocity',
      rows: [
        ['Total Units Sold', pluralize(metrics.totalUnitsSold, 'unit')],
        ['Fastest Mover', metrics.topMoverName],
        ['Active Top SKUs', String(topProducts.length)],
        ['Stock Cost (COGS)', formatRupees(metrics.cogsPaise)],
      ],
    },
  };

  return (
    <ScrollView
      style={[styles.container, s.fillCanvas]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <HeroCard
        picture="analytics"
        title={t.navigation.reports}
        subtitle={t.hero.reports}
        action={
          <TouchableOpacity
            style={[s.pill, s.fillButton, s.row, s.gap6]}
            hitSlop={HIT_SLOP}
            disabled={isLoading}
            onPress={handleShareSummary}
            accessibilityRole="button"
            accessibilityLabel="Share summary with CA or partner"
          >
            <IconifyIcon name="lucide:share-2" size={15} color={colors.primary} />
            <Text style={[s.pillText, s.textPrimary]}>Share</Text>
          </TouchableOpacity>
        }
      >
        <Tabs
          options={[
            { value: '7D', label: '7D' },
            { value: '30D', label: '30D' },
            { value: '90D', label: '90D' },
            { value: 'YTD', label: fyLabel },
          ]}
          value={timeRange}
          onChange={setTimeRange}
        />

        <Tabs
          options={[
            { value: 'overview', label: 'Overview', icon: 'lucide:trending-up' },
            { value: 'payments', label: 'Payments', icon: 'lucide:wallet' },
            { value: 'products', label: 'Products', icon: 'lucide:box' },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
      </HeroCard>

      <LoadArea
        state={load}
        skeleton={<Skeleton tiles={activeTab === 'overview'} cards={2} chart />}
        onRetry={loadAnalyticsData}
        style={s.gap12}
      >
        {metrics.revenuePaise === 0 ? (
          <Card>
            <EmptyState
              icon="lucide:bar-chart-2"
              illustration="analytics"
              title="No sales in this period"
              description="Complete a bill in POS or switch the date filter above to see revenue, profit margins, and top sellers."
            />
          </Card>
        ) : (
          <>
            {activeTab === 'overview' && (
              <>
                {/* 2x2 Visual KPI Grid (Tap any tile for structured breakdown) */}
                <View style={s.kpiGrid}>
                  <TouchableOpacity style={s.kpiTile} activeOpacity={0.8} onPress={() => setDetailKind('sales')}>
                    <View style={s.kpiTileTop}>
                      <Text style={s.kpiTileLabel}>SALES</Text>
                      <View style={[s.iconCircleSm, s.softPrimary]}>
                        <IconifyIcon name="lucide:trending-up" size={15} color={colors.primary} />
                      </View>
                    </View>
                    <Text style={s.kpiTileVal}>{formatRupeesShort(metrics.revenuePaise)}</Text>
                    <Badge label={metrics.growthPct} variant={metrics.isPositiveGrowth ? 'success' : 'danger'} />
                  </TouchableOpacity>

                  <TouchableOpacity style={s.kpiTile} activeOpacity={0.8} onPress={() => setDetailKind('profit')}>
                    <View style={s.kpiTileTop}>
                      <Text style={s.kpiTileLabel}>NET PROFIT</Text>
                      <View style={[s.iconCircleSm, metrics.netProfitPaise >= 0 ? s.softSuccess : s.softDanger]}>
                        <IconifyIcon
                          name={metrics.netProfitPaise >= 0 ? 'lucide:indian-rupee' : 'lucide:trending-down'}
                          size={15}
                          color={metrics.netProfitPaise >= 0 ? colors.success : colors.danger}
                        />
                      </View>
                    </View>
                    <Text style={[s.kpiTileVal, metrics.netProfitPaise >= 0 ? s.textSuccess : s.textDanger]}>
                      {formatRupeesShort(metrics.netProfitPaise)}
                    </Text>
                    <Text style={s.kpiTileSub}>{metrics.netMarginPct}% net margin</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={s.kpiTile} activeOpacity={0.8} onPress={() => setDetailKind('orders')}>
                    <View style={s.kpiTileTop}>
                      <Text style={s.kpiTileLabel}>BILLS</Text>
                      <View style={s.iconCircleSm}>
                        <IconifyIcon name="lucide:receipt" size={15} color={colors.textSecondary} />
                      </View>
                    </View>
                    <Text style={s.kpiTileVal}>{metrics.transactionCount}</Text>
                    <Text style={s.kpiTileSub}>{formatRupeesShort(metrics.aovPaise)} avg bill</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={s.kpiTile} activeOpacity={0.8} onPress={() => setDetailKind('inventory')}>
                    <View style={s.kpiTileTop}>
                      <Text style={s.kpiTileLabel}>UNITS SOLD</Text>
                      <View style={s.iconCircleSm}>
                        <IconifyIcon name="lucide:box" size={15} color={colors.textSecondary} />
                      </View>
                    </View>
                    <Text style={s.kpiTileVal}>{metrics.totalUnitsSold}</Text>
                    <Text style={s.kpiTileSub} numberOfLines={1}>
                      Top: {metrics.topMoverName}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Profit Breakdown with Proportional Stacked Bar */}
                <Card style={[styles.dashCard, s.fillCard]}>
                  <View style={styles.dashCardHeader}>
                    <Text style={[styles.dashCardTitle, s.textMuted]}>WHERE EVERY ₹100 WENT</Text>
                    <Text style={[s.size12, s.textMuted]}>Tap any tile above for details</Text>
                  </View>

                  <View style={[s.stackedBar, s.mb12]}>
                    <View style={[s.stackedSegment, s.fillControl, computed.widthPercent(cogsShare)]} />
                    <View style={[s.stackedSegment, s.fillWarning, computed.widthPercent(overheadShare)]} />
                    {metrics.netProfitPaise > 0 && (
                      <View style={[s.stackedSegment, s.fillSuccess, computed.widthPercent(profitShare)]} />
                    )}
                  </View>

                  <View style={s.metricRowClean}>
                    <View style={s.metricRowLeft}>
                      <View style={s.iconCircleSm}>
                        <IconifyIcon name="lucide:box" size={14} color={colors.textSecondary} />
                      </View>
                      <Text style={s.metricRowLabel}>Stock Cost (COGS)</Text>
                    </View>
                    <Text style={s.metricRowVal}>{formatRupees(metrics.cogsPaise)}</Text>
                  </View>

                  <View style={s.metricRowClean}>
                    <View style={s.metricRowLeft}>
                      <View style={[s.iconCircleSm, s.softWarning]}>
                        <IconifyIcon name="lucide:receipt" size={14} color={colors.warning} />
                      </View>
                      <Text style={s.metricRowLabel}>Expenses &amp; Wages</Text>
                    </View>
                    <Text style={s.metricRowVal}>{formatRupees(metrics.overheadPaise)}</Text>
                  </View>

                  <View style={[styles.dashDivider, s.fillBorder]} />

                  <View style={s.metricRowClean}>
                    <Text style={s.metricRowLabelStrong}>Net Profit ({metrics.netMarginPct}%)</Text>
                    <Text
                      style={[s.metricRowVal, s.weight800, metrics.netProfitPaise >= 0 ? s.textSuccess : s.textDanger]}
                    >
                      {formatRupees(metrics.netProfitPaise)}
                    </Text>
                  </View>
                </Card>

                <SeriesChart
                  key={timeRange}
                  title="Sales trend (excl. GST)"
                  kind="line"
                  labels={period.labels}
                  titles={period.titles}
                  series={[
                    {
                      name: 'This period',
                      color: colors.chart1,
                      values: period.labels.map((_, i) => trend.current[i] ?? 0),
                    },
                    {
                      name: timeRange === 'YTD' ? 'Last year' : 'Period before',
                      color: colors.chartPast,
                      values: period.labels.map((_, i) => trend.previous[i] ?? 0),
                    },
                  ]}
                  summary={
                    {
                      '7D': 'Last 7 days',
                      '30D': 'Last 30 days',
                      '90D': 'Last 90 days, by week',
                      YTD: `${fyLabel} so far, by month`,
                    }[timeRange]
                  }
                  emptyText="No sales in this period yet."
                />
              </>
            )}

            {activeTab === 'payments' && (
              <>
                <RingChart
                  title="Payments (incl. GST)"
                  totalLabel="Total"
                  slices={[
                    { label: 'UPI', value: tenders.upiPaise, color: colors.chart1 },
                    { label: 'Cash', value: tenders.cashPaise, color: colors.chart2 },
                    { label: 'On udhar', value: tenders.khataPaise, color: colors.chart3 },
                  ]}
                  emptyText="No payments in this period yet."
                />

                <Card style={[styles.dashCard, s.fillCard, s.gap10]}>
                  <Text style={[styles.dashCardTitle, s.textMuted, s.mb0]}>PAYMENT CHANNELS</Text>
                  {[
                    {
                      label: 'Digital UPI',
                      icon: 'lucide:qr-code' as const,
                      amt: tenders.upiPaise,
                      pct: tenders.upiPct,
                      fill: s.fillPrimary,
                    },
                    {
                      label: 'Cash Counter',
                      icon: 'lucide:banknote' as const,
                      amt: tenders.cashPaise,
                      pct: tenders.cashPct,
                      fill: s.fillWarning,
                    },
                    {
                      label: 'Customer Khata',
                      icon: 'lucide:users' as const,
                      amt: tenders.khataPaise,
                      pct: tenders.khataPct,
                      fill: s.fillSuccess,
                    },
                  ].map((ch) => (
                    <View key={ch.label} style={s.gap4}>
                      <View style={s.metricRowClean}>
                        <View style={s.metricRowLeft}>
                          <View style={s.iconCircleSm}>
                            <IconifyIcon name={ch.icon} size={14} color={colors.text} />
                          </View>
                          <Text style={s.metricRowLabel}>
                            {ch.label} ({ch.pct}%)
                          </Text>
                        </View>
                        <Text style={s.metricRowVal}>{formatRupees(ch.amt)}</Text>
                      </View>
                      <View style={s.progressTrack}>
                        <View style={[s.progressFill, ch.fill, computed.widthPercent(ch.pct)]} />
                      </View>
                    </View>
                  ))}
                </Card>
              </>
            )}

            {activeTab === 'products' && (
              <>
                {topProducts.length > 0 && (
                  <Card style={[styles.dashCard, s.fillCard]}>
                    <View style={[s.row, s.gap12]}>
                      <View style={[s.iconCircle, s.softSuccess]}>
                        <IconifyIcon name="lucide:award" size={20} color={colors.success} />
                      </View>
                      <View style={s.fill}>
                        <Text style={[styles.dashCardTitle, s.textMuted, s.mb2]}>BEST SELLER</Text>
                        <Text style={[s.size16, s.weight800, s.text]} numberOfLines={2}>
                          {topProducts[0].name}
                        </Text>
                        <Text style={[s.size12, s.textMuted, s.mt2]}>
                          {topProducts[0].total_qty_sold} sold • {formatRupees(topProducts[0].total_revenue_paise)}
                        </Text>
                      </View>
                    </View>
                  </Card>
                )}

                <RankChart
                  title="Top products (incl. GST)"
                  items={topProducts.map((p) => ({
                    id: p.item_id,
                    label: p.name,
                    value: p.total_revenue_paise,
                    detail: `${p.total_qty_sold} sold, HSN ${p.hsn || '0000'}`,
                  }))}
                  emptyText="No products sold in this period yet."
                />
              </>
            )}
          </>
        )}
      </LoadArea>

      {/* Structured KPI Detail Sheet */}
      <Modal
        visible={detailKind !== null}
        title={detailKind ? detailData[detailKind].title : ''}
        onClose={() => setDetailKind(null)}
      >
        {detailKind && (
          <View style={s.gap6}>
            {detailData[detailKind].rows.map(([label, val]) => (
              <View key={label} style={[s.metricRowClean, s.lineBottom, s.border1, s.fillElevated, s.rounded, s.p14]}>
                <Text style={s.metricRowLabel}>{label}</Text>
                <Text style={[s.metricRowVal, s.weight800]}>{val}</Text>
              </View>
            ))}
          </View>
        )}
      </Modal>
    </ScrollView>
  );
};
