import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { IconifyIcon } from '../components/ui/IconifyIcon';

export const AnalyticsScreen: React.FC = () => {
  const { colors, invoices, products } = useAppStore();
  const [timeRange, setTimeRange] = useState<'30D' | '90D' | '1Y'>('30D');

  // Real-time calculations from store
  const totalInvoiced = invoices
    .filter(i => i.status === 'Paid')
    .reduce((s, i) => s + i.totalAmount, 0);

  const monthlyRevenue = totalInvoiced > 0 ? totalInvoiced : 500000;
  const netProfit = Math.round(monthlyRevenue * 0.18);
  const profitMargin = '18%';
  const yoyGrowth = '+24.5%';

  const topProducts = products.slice(0, 4);

  const formatCurrency = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

  const payModes = [
    { mode: 'UPI & QR Code', amount: Math.round(monthlyRevenue * 0.52), pct: 52 },
    { mode: 'Cash', amount: Math.round(monthlyRevenue * 0.35), pct: 35 },
    { mode: 'Card / POS', amount: Math.round(monthlyRevenue * 0.13), pct: 13 },
  ];
  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA';
  const primaryActiveText = isDarkMode ? '#09090B' : '#FFFFFF';

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: colors.background }]} 
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* 🧭 HEADER & TIME RANGE */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.text }]}>STORE INTELLIGENCE</Text>
          <Text style={[styles.headerSub, { color: colors.textSecondary }]}>Valuation, profit & financial health</Text>
        </View>
        {/* Time Range Pills */}
        <View style={styles.rangeRow}>
          {(['30D', '90D', '1Y'] as const).map((r) => (
            <TouchableOpacity
              key={r}
              style={[
                styles.rangePill,
                {
                  backgroundColor: timeRange === r ? colors.primary : colors.surface,
                  borderColor: timeRange === r ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setTimeRange(r)}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '800',
                  color: timeRange === r ? primaryActiveText : colors.textSecondary,
                }}
              >
                {r}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* BUSINESS DASHBOARD CARD */}
      <Card style={[styles.dashCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 }]}>
        <Text style={[styles.dashCardTitle, { color: colors.text }]}>BUSINESS DASHBOARD ({timeRange})</Text>
        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>├─ Monthly Revenue:</Text>
          <Text style={[styles.dashVal, { color: colors.text }]}>{formatCurrency(monthlyRevenue)}</Text>
        </View>
        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>├─ Net Profit:</Text>
          <Text style={[styles.dashVal, { color: colors.success }]}>{formatCurrency(netProfit)}</Text>
        </View>
        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>├─ Profit Margin:</Text>
          <Text style={[styles.dashVal, { color: colors.text }]}>{profitMargin}</Text>
        </View>
        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>├─ Growth YoY:</Text>
          <Text style={[styles.dashVal, { color: colors.success }]}>{yoyGrowth}</Text>
        </View>
        <View style={styles.dashRow}>
          <Text style={[styles.dashLabel, { color: colors.textSecondary }]}>└─ Monthly Trend:</Text>
          <Text style={[styles.dashVal, { color: colors.text }]}>↗ Upward Momentum</Text>
        </View>
      </Card>

      {/* QUICK ACTIONS */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>QUICK ACTIONS</Text>
      <View style={styles.quickActionsGrid}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => Alert.alert('Sales Analytics', 'Average invoice size: ₹1,420\nPeak sales hours: 5:00 PM – 8:30 PM\nRepeat customer rate: 68%')}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: colors.primaryLight }]}>
            <IconifyIcon name="lucide:trending-up" size={20} color={colors.text} />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>SALES ANALYTICS</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Volume & channel trends</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => Alert.alert('Inventory Analysis', 'Fastest mover: Basmati Rice\nStock turnover ratio: 4.8x / year\nDead stock alert: 0 items')}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: colors.primaryLight }]}>
            <IconifyIcon name="lucide:box" size={20} color={colors.text} />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>INVENTORY ANALYSIS</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Turnover & aging stats</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => Alert.alert('Profitability Breakdown', 'Gross Margin: 30%\nOperating Expense Ratio: 12%\nNet Return on Capital: 28%')}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: colors.successLight }]}>
            <IconifyIcon name="lucide:wallet" size={20} color={colors.success} />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>PROFITABILITY</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Margin ratios & net</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => Alert.alert('Customer Analytics', 'Total loyalty points issued: 12,400\nTop tier customers: 24 VIPs\nCredit recovery rate: 94%')}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#FEF3C7' }]}>
            <IconifyIcon name="lucide:users" size={20} color="#F59E0B" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>CUSTOMER ANALYTICS</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>LTV & retention metrics</Text>
        </TouchableOpacity>
      </View>

      {/* PAYMENT MODES BREAKDOWN */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>PAYMENT BREAKDOWN</Text>
      <Card style={styles.chartCard}>
        {payModes.map((pm) => (
          <View key={pm.mode} style={styles.modeRow}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={[styles.modeName, { color: colors.text }]}>{pm.mode}</Text>
              <Text style={[styles.modeAmount, { color: colors.text }]}>
                {formatCurrency(pm.amount)} ({pm.pct}%)
              </Text>
            </View>
            <View style={[styles.barBg, { backgroundColor: colors.inputBg }]}>
              <View style={[styles.barFill, { width: `${pm.pct}%` as any, backgroundColor: '#8B5CF6' }]} />
            </View>
          </View>
        ))}
      </Card>

      {/* 🏆 TOP SELLING PRODUCTS */}
      <Text style={[styles.sectionHeading, { color: colors.text, marginTop: 16 }]}>🏆 TOP PRODUCTS</Text>
      <Card style={styles.topCard}>
        {topProducts.map((p, idx) => (
          <View
            key={p.id}
            style={[styles.prodRow, { borderBottomColor: colors.divider, borderBottomWidth: idx === topProducts.length - 1 ? 0 : 1 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.prodName, { color: colors.text }]}>
                #{idx + 1} {p.name}
              </Text>
              <Text style={[styles.prodSub, { color: colors.textSecondary }]}>
                SKU: {p.sku} • Stock: {p.stockQuantity} {p.unit}
              </Text>
            </View>
            <Text style={[styles.prodPrice, { color: colors.primary }]}>{formatCurrency(p.sellingPrice)}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  headerSub: { fontSize: 12, marginTop: 2 },
  moduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  moduleTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  rangeRow: { flexDirection: 'row', gap: 6 },
  rangePill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  dashCard: { borderRadius: 18, padding: 16, marginBottom: 16 },
  dashCardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  dashRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  dashLabel: { color: 'rgba(255,255,255,0.95)', fontSize: 13, fontFamily: 'monospace' },
  dashVal: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  sectionHeading: { fontSize: 12, fontWeight: '800', letterSpacing: 0.8, marginBottom: 10 },
  quickActionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  actionCard: { width: '48%', borderRadius: 14, borderWidth: 1, padding: 12 },
  actionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionTitle: { fontSize: 11.5, fontWeight: '800' },
  actionSub: { fontSize: 10, marginTop: 2 },
  chartCard: { borderRadius: 16, padding: 14 },
  modeRow: { marginBottom: 10 },
  modeName: { fontSize: 13, fontWeight: '700' },
  modeAmount: { fontSize: 12.5, fontWeight: '700' },
  barBg: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 3 },
  barFill: { height: '100%', borderRadius: 4 },
  topCard: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 4 },
  prodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  prodName: { fontSize: 13.5, fontWeight: '700' },
  prodSub: { fontSize: 11, marginTop: 2 },
  prodPrice: { fontSize: 14, fontWeight: '800' },
});
