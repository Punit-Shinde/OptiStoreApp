import React, { useCallback, useMemo } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { Text } from '../components/ui/Text';
import { Tabs } from '../components/ui/Tabs';
import { RankChart, RingChart, SeriesChart } from '../components/ui/Charts';
import { getPeriod, type TimeHorizon } from '../lib/salesSeries';
import { useAppStore } from '../lib/store';
import { tourRef, tourScrollRef } from '../lib/tourTargets';
import { buildSummary, shareText } from '../lib/shareSummary';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { LoadArea } from '../components/ui/LoadArea';
import { Skeleton } from '../components/ui/Skeleton';
import { Notice } from '../components/ui/Notice';
import { EmptyState } from '../components/ui/EmptyState';
import { HeroCard } from '../components/ui/HeroCard';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { computed, HIT_SLOP } from '../styles/global';
import { getDatabase } from '../lib/db';
import { useStyles } from '../styles/useStyles';
import { analyticsStyles as styles } from '../styles/screens/analytics';
import { useStore } from 'zustand';
import { noCostNote } from '../lib/missingCost';
import { NO_REPORTS, readReports, type Reports } from '../lib/reports';
import { isReady } from '../stores/resource';
import { useOwnResource, useRead } from '../stores/useResource';
import { typed, useFields } from '../stores/useFields';

type AnalyticsTab = 'overview' | 'payments' | 'products';
type BreakdownKind = 'sales' | 'profit' | 'orders' | 'inventory' | null;

export const AnalyticsScreen: React.FC = () => {
  const { colors, businessProfile, t } = useAppStore('colors', 'businessProfile', 't');
  const { s } = useStyles();

  const [
    { timeRange, activeTab, detailKind },
    { timeRange: setTimeRange, activeTab: setActiveTab, detailKind: setDetailKind },
  ] = useFields(() => ({
    timeRange: typed<TimeHorizon>('30D'),
    activeTab: typed<AnalyticsTab>('overview'),
    detailKind: typed<BreakdownKind>(null),
  }));
  const reports = useOwnResource<Reports>();
  const { status, data } = useStore(reports);
  const { metrics, tenders, topProducts, trend } = data ?? NO_REPORTS;
  const isLoading = !isReady(status);

  const fyLabel = useMemo(() => {
    const now = new Date();
    const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return `FY ${String(fyStart).slice(-2)}-${String(fyStart + 1).slice(-2)}`;
  }, []);

  const period = useMemo(() => getPeriod(timeRange), [timeRange]);

  const loadAnalyticsData = useCallback(
    () => reports.run(async () => readReports(await getDatabase(), period)),
    [reports, period],
  );
  useRead(loadAnalyticsData);

  const pluralize = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

  const formatRupees = (paise: number) =>
    `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const formatRupeesShort = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;

  const handleShareSummary = () =>
    shareText(
      buildSummary({
        title: 'Sales Report',
        tradeName: businessProfile.tradeName,
        period: { '7D': 'Last 7 days', '30D': 'Last 30 days', '90D': 'Last 90 days', YTD: `${fyLabel} to date` }[
          timeRange
        ],
        sections: [
          {
            heading: 'Sales and profit',
            rows: [
              ['Sales (without GST)', formatRupees(metrics.revenuePaise)],
              ['Bills', String(metrics.transactionCount)],
              ['Items sold', String(metrics.totalUnitsSold)],
              [`Final profit (${metrics.netMarginPct}%)`, formatRupees(metrics.netProfitPaise)],
              ...(metrics.noCostPaise
                ? [['Sales with no cost price', formatRupees(metrics.noCostPaise)] as [string, string]]
                : []),
            ],
          },
          {
            heading: 'Payments (with GST)',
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
                    `${p.total_qty_sold} sold, ${formatRupees(p.total_revenue_paise)} with GST`,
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
      title: 'Sales',
      rows: [
        ['Sales (without GST)', formatRupees(metrics.revenuePaise)],
        ['Change from the period before', metrics.growthPct],
        ['Paid bills', String(metrics.transactionCount)],
        ['Average bill', formatRupees(metrics.aovPaise)],
      ],
    },
    profit: {
      title: 'Profit',
      rows: [
        ['Profit before expenses', `${formatRupees(metrics.grossProfitPaise)} (${metrics.grossMarginPct}%)`],
        ['Cost of items sold', `-${formatRupees(metrics.cogsPaise)}`],
        ['Expenses and staff pay', `-${formatRupees(metrics.overheadPaise)}`],
        ['Final profit', `${formatRupees(metrics.netProfitPaise)} (${metrics.netMarginPct}%)`],
      ],
    },
    orders: {
      title: 'Bills',
      rows: [
        ['Paid bills', String(metrics.transactionCount)],
        ['Average Bill (without GST)', formatRupees(metrics.aovPaise)],
        ['Total Sales', formatRupees(metrics.revenuePaise)],
      ],
    },
    inventory: {
      title: 'Items sold',
      rows: [
        ['Total items sold', pluralize(metrics.totalUnitsSold, 'unit')],
        ['Sold the most', metrics.topMoverName],
        ['Top products', String(topProducts.length)],
        ['Cost of items sold', formatRupees(metrics.cogsPaise)],
      ],
    },
  };

  return (
    <ScrollView
      ref={tourScrollRef('reports.scroll')}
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
            ref={tourRef('reports.share')}
            style={[s.pill, s.fillButton, s.row, s.gap6]}
            hitSlop={HIT_SLOP}
            disabled={isLoading}
            onPress={handleShareSummary}
            accessibilityRole="button"
            accessibilityLabel="Share with CA or partner"
          >
            <IconifyIcon name="lucide:share-2" size={15} color={colors.primary} />
            <Text style={[s.pillText, s.textPrimary]}>Share</Text>
          </TouchableOpacity>
        }
      >
        <Tabs
          ref={tourRef('reports.period')}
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
          ref={tourRef('reports.tabs')}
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
        state={status}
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
              description="Make a bill, or choose other dates above, to see sales, profit and top sellers."
            />
          </Card>
        ) : (
          <>
            {activeTab === 'overview' && (
              <>
                {/* 2x2 Visual KPI Grid (Tap any tile for structured breakdown) */}
                <View style={s.kpiGrid}>
                  <TouchableOpacity
                    style={s.kpiTile}
                    activeOpacity={0.8}
                    onPress={() => setDetailKind('sales')}
                    accessibilityRole="button"
                  >
                    <View style={s.kpiTileTop}>
                      <Text style={s.kpiTileLabel}>SALES</Text>
                      <View style={[s.iconCircleSm, s.softPrimary]}>
                        <IconifyIcon name="lucide:trending-up" size={15} color={colors.primary} />
                      </View>
                    </View>
                    <Text style={s.kpiTileVal}>{formatRupeesShort(metrics.revenuePaise)}</Text>
                    <Badge label={metrics.growthPct} variant={metrics.isPositiveGrowth ? 'success' : 'danger'} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.kpiTile}
                    activeOpacity={0.8}
                    onPress={() => setDetailKind('profit')}
                    accessibilityRole="button"
                  >
                    <View style={s.kpiTileTop}>
                      <Text style={s.kpiTileLabel}>FINAL PROFIT</Text>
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
                    <Text style={s.kpiTileSub}>{metrics.netMarginPct}% of sales</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.kpiTile}
                    activeOpacity={0.8}
                    onPress={() => setDetailKind('orders')}
                    accessibilityRole="button"
                  >
                    <View style={s.kpiTileTop}>
                      <Text style={s.kpiTileLabel}>BILLS</Text>
                      <View style={s.iconCircleSm}>
                        <IconifyIcon name="lucide:receipt" size={15} color={colors.textSecondary} />
                      </View>
                    </View>
                    <Text style={s.kpiTileVal}>{metrics.transactionCount}</Text>
                    <Text style={s.kpiTileSub}>{formatRupeesShort(metrics.aovPaise)} average bill</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.kpiTile}
                    activeOpacity={0.8}
                    onPress={() => setDetailKind('inventory')}
                    accessibilityRole="button"
                  >
                    <View style={s.kpiTileTop}>
                      <Text style={s.kpiTileLabel}>ITEMS SOLD</Text>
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

                {metrics.noCostPaise > 0 && <Notice tone="warning" text={noCostNote(metrics.noCostPaise)} />}

                {/* Profit Breakdown with Proportional Stacked Bar */}
                <Card style={[styles.dashCard, s.fillCard]}>
                  <View style={styles.dashCardHeader}>
                    <Text style={[styles.dashCardTitle, s.textMuted]}>WHERE EVERY ₹100 WENT</Text>
                    <Text style={[s.size12, s.textMuted]}>Tap a box above for more</Text>
                  </View>

                  <View style={[s.stackedBar, s.mb12]}>
                    <View style={[s.stackedSegment, s.fillNeutral, computed.widthPercent(cogsShare)]} />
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
                      <Text style={s.metricRowLabel}>Cost of items sold</Text>
                    </View>
                    <Text style={s.metricRowVal}>{formatRupees(metrics.cogsPaise)}</Text>
                  </View>

                  <View style={s.metricRowClean}>
                    <View style={s.metricRowLeft}>
                      <View style={[s.iconCircleSm, s.softWarning]}>
                        <IconifyIcon name="lucide:receipt" size={14} color={colors.warning} />
                      </View>
                      <Text style={s.metricRowLabel}>Expenses and staff pay</Text>
                    </View>
                    <Text style={s.metricRowVal}>{formatRupees(metrics.overheadPaise)}</Text>
                  </View>

                  <View style={[styles.dashDivider, s.fillBorder]} />

                  <View style={s.metricRowClean}>
                    <Text style={s.metricRowLabelStrong}>Final profit ({metrics.netMarginPct}%)</Text>
                    <Text
                      style={[s.metricRowVal, s.weight800, metrics.netProfitPaise >= 0 ? s.textSuccess : s.textDanger]}
                    >
                      {formatRupees(metrics.netProfitPaise)}
                    </Text>
                  </View>
                </Card>

                <SeriesChart
                  key={timeRange}
                  title="Sales day by day (without GST)"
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
                  title="Payments (with GST)"
                  totalLabel="Total"
                  slices={[
                    { label: 'UPI', value: tenders.upiPaise, color: colors.chart1 },
                    { label: 'Cash', value: tenders.cashPaise, color: colors.chart2 },
                    { label: 'On udhar', value: tenders.khataPaise, color: colors.chart3 },
                  ]}
                  emptyText="No payments in this period yet."
                />
              </>
            )}

            {activeTab === 'products' && (
              <>
                <RankChart
                  title="Top products (with GST)"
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
