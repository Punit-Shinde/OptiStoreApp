import React, { useState, useEffect, useCallback } from 'react';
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
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getDatabase, generateUUID } from '../lib/db';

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
  created_at: number;
}

export const AccountingScreen: React.FC = () => {
  const { colors } = useAppStore();

  // Financial Metrics State (In Paise)
  const [grossRevenuePaise, setGrossRevenuePaise] = useState(0);
  const [cogsPaise, setCogsPaise] = useState(0);
  const [operatingExpensesPaise, setOperatingExpensesPaise] = useState(0);
  const [gstSummary, setGstSummary] = useState<HsnGstSummary[]>([]);
  const [expenseList, setExpenseList] = useState<ExpenseRow[]>([]);

  // Modals
  const [expenseModalVisible, setExpenseModalVisible] = useState(false);
  const [gstModalVisible, setGstModalVisible] = useState(false);

  // Form State
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<'Rent' | 'Utilities' | 'Wages' | 'Tea/Pooja' | 'Miscellaneous'>('Utilities');
  const [expPaymentMode, setExpPaymentMode] = useState<'CASH' | 'UPI' | 'BANK'>('CASH');

  const loadFinancialData = useCallback(async () => {
    try {
      const db = await getDatabase();

      // 1. Gross Revenue (Taxable amount of completed sales)
      const revRow = await db.getFirstAsync<{ rev: number }>(
        "SELECT COALESCE(SUM(total_amount), 0) AS rev FROM transactions WHERE transaction_type = 'SALE' AND status = 'COMPLETED' AND is_deleted = 0"
      );
      setGrossRevenuePaise(revRow?.rev || 0);

      // 2. Cost of Goods Sold (COGS)
      const cogsRow = await db.getFirstAsync<{ cogs: number }>(
        `SELECT COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS cogs 
         FROM transaction_items ti 
         JOIN transactions t ON ti.transaction_id = t.id 
         WHERE t.status = 'COMPLETED' AND t.is_deleted = 0`
      );
      setCogsPaise(cogsRow?.cogs || 0);

      // 3. Operating Expenses
      const expRow = await db.getFirstAsync<{ exp: number }>(
        "SELECT COALESCE(SUM(amount), 0) AS exp FROM ledger_entries WHERE account_category = 'EXPENSE' AND is_deleted = 0"
      );
      setOperatingExpensesPaise(expRow?.exp || 0);

      // 4. GST Summary grouped by HSN code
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
         WHERE t.status = 'COMPLETED' AND t.is_deleted = 0
         GROUP BY ti.hsn_code_snapshot
         ORDER BY taxable_amount DESC`
      );
      setGstSummary(hsnRows);

      // 5. Recent Expenses
      const recentExpenses = await db.getAllAsync<ExpenseRow>(
        `SELECT id, amount, notes, created_at 
         FROM ledger_entries 
         WHERE account_category = 'EXPENSE' AND is_deleted = 0 
         ORDER BY created_at DESC LIMIT 15`
      );
      setExpenseList(recentExpenses);
    } catch (err) {
      console.error('[AccountingScreen] Failed to load data:', err);
    }
  }, []);

  useEffect(() => {
    loadFinancialData();
  }, [loadFinancialData]);

  // Derived P&L Metrics
  const grossProfitPaise = grossRevenuePaise - cogsPaise;
  const netProfitPaise = grossProfitPaise - operatingExpensesPaise;
  const grossMargin = grossRevenuePaise > 0 ? ((grossProfitPaise / grossRevenuePaise) * 100).toFixed(1) : '0';
  const netMargin = grossRevenuePaise > 0 ? ((netProfitPaise / grossRevenuePaise) * 100).toFixed(1) : '0';

  const totalGstLiabilityPaise = gstSummary.reduce((sum, h) => sum + h.tax_total, 0);

  const formatRupees = (paise: number) =>
    `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleLogExpense = async () => {
    const amt = parseFloat(expAmount) || 0;
    if (amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid expense amount.');
      return;
    }
    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amt * 100);
      const ledgerId = generateUUID();
      const now = Date.now();
      const title = expTitle.trim() || expCategory;

      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type,
          amount, receipt_image_path, notes, is_deleted, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          ledgerId,
          null,
          null,
          'EXPENSE',
          'DEBIT',
          amtPaise,
          null,
          `${expCategory}: ${title} (${expPaymentMode})`,
          now,
        ]
      );

      setExpenseModalVisible(false);
      setExpTitle('');
      setExpAmount('');
      await loadFinancialData();
      Alert.alert('Expense Saved', `₹${amt.toFixed(2)} logged under ${expCategory}.`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save expense');
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconifyIcon name="lucide:calculator" size={24} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>Accounting & P&L</Text>
        </View>
        <Button
          title="+ Log Expense"
          variant="primary"
          size="sm"
          onPress={() => setExpenseModalVisible(true)}
        />
      </View>

      {/* 📊 P&L EXECUTIVE SUMMARY */}
      <Card style={[styles.summaryCard, { backgroundColor: '#1E293B' }]}>
        <Text style={styles.cardHeaderTitle}>PROFIT & LOSS STATEMENT</Text>
        <Text style={styles.cardSubTitle}>Real-time calculations from settled SQLite transactions</Text>

        <View style={styles.metricRow}>
          <Text style={styles.metricLabel}>Gross Sales Revenue:</Text>
          <Text style={[styles.metricVal, { color: '#F8FAFC' }]}>{formatRupees(grossRevenuePaise)}</Text>
        </View>

        <View style={styles.metricRow}>
          <Text style={styles.metricLabel}>Less: Cost of Goods Sold (COGS):</Text>
          <Text style={[styles.metricVal, { color: '#FDA4AF' }]}>-{formatRupees(cogsPaise)}</Text>
        </View>

        <View style={[styles.divider, { backgroundColor: 'rgba(255,255,255,0.2)' }]} />

        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, { fontWeight: '700' }]}>Gross Operating Profit:</Text>
          <Text style={[styles.metricVal, { color: '#6EE7B7', fontWeight: '800' }]}>
            {formatRupees(grossProfitPaise)} ({grossMargin}%)
          </Text>
        </View>

        <View style={styles.metricRow}>
          <Text style={styles.metricLabel}>Less: Operating Expenses:</Text>
          <Text style={[styles.metricVal, { color: '#FDA4AF' }]}>-{formatRupees(operatingExpensesPaise)}</Text>
        </View>

        <View style={[styles.divider, { backgroundColor: 'rgba(255,255,255,0.3)' }]} />

        <View style={styles.metricRow}>
          <Text style={[styles.metricLabel, { fontWeight: '800', fontSize: 15 }]}>Net Bottom-Line Profit:</Text>
          <Text
            style={[
              styles.metricVal,
              {
                color: netProfitPaise >= 0 ? '#34D399' : '#F87171',
                fontWeight: '900',
                fontSize: 18,
              },
            ]}
          >
            {formatRupees(netProfitPaise)} ({netMargin}%)
          </Text>
        </View>
      </Card>

      {/* 📑 GST SUMMARY ACCORDION */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>GST Compliance Liability</Text>
            <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
              Output GST Collected: {formatRupees(totalGstLiabilityPaise)}
            </Text>
          </View>
          <Button
            title="View HSN Breakdown"
            variant="outline"
            size="sm"
            onPress={() => setGstModalVisible(true)}
          />
        </View>
      </Card>

      {/* 🧾 RECENT OPERATIONAL EXPENSES */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Logged Store Expenses</Text>
          <Badge label={`${expenseList.length} records`} variant="neutral" />
        </View>

        {expenseList.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No operational expenses logged yet. Tap "+ Log Expense" to record rent, tea, utilities, or supplies.
          </Text>
        ) : (
          expenseList.map((exp) => (
            <View key={exp.id} style={[styles.expRow, { borderBottomColor: colors.divider }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.expNotes, { color: colors.text }]}>{exp.notes || 'Operating Expense'}</Text>
                <Text style={[styles.expDate, { color: colors.textTertiary }]}>
                  {new Date(exp.created_at).toLocaleDateString('en-IN')}
                </Text>
              </View>
              <Text style={[styles.expAmount, { color: colors.danger }]}>-{formatRupees(exp.amount)}</Text>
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
          {(['Rent', 'Utilities', 'Wages', 'Tea/Pooja', 'Miscellaneous'] as const).map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[
                styles.catChip,
                expCategory === cat && { backgroundColor: colors.primary },
                { borderColor: colors.border },
              ]}
              onPress={() => setExpCategory(cat)}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: expCategory === cat ? (colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF') : colors.text }}>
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
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: expPaymentMode === mode ? (colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF') : colors.text }}>
                {mode === 'CASH' ? 'Cash Drawer' : mode === 'UPI' ? 'Store UPI' : 'Bank Transfer'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title="Save Operating Expense"
          variant="primary"
          style={{ marginTop: 16 }}
          onPress={handleLogExpense}
        />
      </Modal>

      {/* GST HSN Breakdown Modal */}
      <Modal
        visible={gstModalVisible}
        title="HSN-wise GST Breakdown"
        onClose={() => setGstModalVisible(false)}
      >
        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
          {gstSummary.length === 0 ? (
            <Text style={{ textAlign: 'center', padding: 16, color: colors.textSecondary }}>
              No settled transactions with GST data found.
            </Text>
          ) : (
            gstSummary.map((hsn) => (
              <View key={hsn.hsn_code} style={[styles.hsnCard, { backgroundColor: colors.inputBg }]}>
                <View style={styles.hsnTopRow}>
                  <Text style={[styles.hsnCode, { color: colors.primary }]}>HSN: {hsn.hsn_code}</Text>
                  <Text style={[styles.hsnTaxable, { color: colors.text }]}>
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
                <View style={[styles.hsnTotalRow, { borderTopColor: colors.divider }]}>
                  <Text style={{ fontWeight: '800', fontSize: 12, color: colors.text }}>Total Tax:</Text>
                  <Text style={{ fontWeight: '800', fontSize: 13, color: colors.primary }}>
                    {formatRupees(hsn.tax_total)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>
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
  summaryCard: {
    padding: 16,
    borderRadius: 16,
  },
  cardHeaderTitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cardSubTitle: {
    color: '#64748B',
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
    color: '#CBD5E1',
    fontSize: 13,
  },
  metricVal: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  divider: {
    height: 1,
    marginVertical: 8,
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
    marginTop: 2,
  },
  expAmount: {
    fontSize: 13.5,
    fontWeight: '800',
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
    fontSize: 12.5,
    fontWeight: '700',
  },
  hsnTaxRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  hsnTaxItem: {
    fontSize: 11.5,
  },
  hsnTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 6,
  },
});
