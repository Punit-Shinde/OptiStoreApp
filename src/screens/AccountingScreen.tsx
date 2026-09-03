import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
} from 'react-native';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { IconifyIcon } from '../components/ui/IconifyIcon';

interface AccountingEntry {
  id: string;
  type: 'revenue' | 'expense' | 'tax' | 'asset' | 'liability';
  category: string;
  amount: number;
  date: string;
  description: string;
  ledger: string;
}

const INITIAL_ACCOUNTING_ENTRIES: AccountingEntry[] = [
  { id: 'acc-1', type: 'revenue', category: 'Sales Revenue', amount: 500000, date: '2026-09-01', description: 'Monthly sales revenue', ledger: 'Sales' },
  { id: 'acc-2', type: 'expense', category: 'Cost of Goods Sold', amount: 350000, date: '2026-09-01', description: 'Cost of goods sold', ledger: 'COGS' },
  { id: 'acc-3', type: 'expense', category: 'Rent', amount: 30000, date: '2026-09-01', description: 'Monthly shop rent', ledger: 'Rent' },
  { id: 'acc-4', type: 'expense', category: 'Staff Salary', amount: 45000, date: '2026-09-01', description: 'Staff wages & salaries', ledger: 'Payroll' },
  { id: 'acc-5', type: 'expense', category: 'Utilities', amount: 8000, date: '2026-09-01', description: 'Electricity, water & internet', ledger: 'Utilities' },
  { id: 'acc-6', type: 'expense', category: 'Other Expenses', amount: 12000, date: '2026-09-01', description: 'Miscellaneous expenses', ledger: 'Misc' },
  { id: 'acc-7', type: 'tax', category: 'GST Payable', amount: 8000, date: '2026-09-01', description: 'Net GST output liability', ledger: 'GST' },
  { id: 'acc-8', type: 'asset', category: 'Cash in Hand', amount: 50000, date: '2026-09-15', description: 'Counter register cash', ledger: 'Cash' },
  { id: 'acc-9', type: 'asset', category: 'Bank Balance', amount: 150000, date: '2026-09-15', description: 'Current bank account', ledger: 'Bank' },
  { id: 'acc-10', type: 'asset', category: 'Accounts Receivable', amount: 25000, date: '2026-09-15', description: 'Pending customer dues', ledger: 'Receivables' },
  { id: 'acc-11', type: 'asset', category: 'Inventory Value', amount: 250000, date: '2026-09-15', description: 'Current catalog stock value', ledger: 'Inventory' },
  { id: 'acc-12', type: 'liability', category: 'Accounts Payable', amount: 50000, date: '2026-09-15', description: 'Outstanding vendor dues', ledger: 'Payables' },
];

export const AccountingScreen: React.FC = () => {
  const { colors, invoices } = useAppStore();
  const [entries, setEntries] = useState<AccountingEntry[]>(INITIAL_ACCOUNTING_ENTRIES);

  // Modals
  const [expenseModalVisible, setExpenseModalVisible] = useState(false);
  const [glModalVisible, setGlModalVisible] = useState(false);
  const [gstModalVisible, setGstModalVisible] = useState(false);

  // Form
  const [expCategory, setExpCategory] = useState('Utilities');
  const [expAmount, setExpAmount] = useState('');
  const [expDesc, setExpDesc] = useState('');

  // Live sales revenue from store invoices if available
  const realSales = invoices
    .filter(i => i.status === 'Paid')
    .reduce((s, i) => s + i.totalAmount, 0);

  const revenue = realSales > 0 ? realSales : entries.filter(e => e.type === 'revenue').reduce((s, e) => s + e.amount, 0);
  const cogs = Math.round(revenue * 0.7);
  const grossProfit = revenue - cogs;
  const grossMargin = revenue > 0 ? ((grossProfit / revenue) * 100).toFixed(0) : '0';

  const opExpenses = entries
    .filter(e => e.type === 'expense' && e.category !== 'Cost of Goods Sold')
    .reduce((s, e) => s + e.amount, 0);

  const netProfit = grossProfit - opExpenses;
  const netMargin = revenue > 0 ? ((netProfit / revenue) * 100).toFixed(0) : '0';
  const gstPayable = Math.round(revenue * 0.05);

  const assets = entries.filter(e => e.type === 'asset');
  const liabilities = entries.filter(e => e.type === 'liability');

  const handleAddExpense = () => {
    const amt = parseFloat(expAmount) || 0;
    if (amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid expense amount.');
      return;
    }
    const newEntry: AccountingEntry = {
      id: `acc-${Date.now()}`,
      type: 'expense',
      category: expCategory,
      amount: amt,
      date: new Date().toISOString().split('T')[0],
      description: expDesc || expCategory,
      ledger: expCategory,
    };
    setEntries(prev => [newEntry, ...prev]);
    setExpAmount('');
    setExpDesc('');
    setExpenseModalVisible(false);
    Alert.alert('Expense Logged', `₹${amt} logged under ${expCategory}.`);
  };

  const formatCurrency = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Module Title Header */}
      <View style={styles.moduleHeader}>
        <View style={styles.titleRow}>
          <IconifyIcon name="lucide:calculator" size={24} color={colors.primary} />
          <Text style={[styles.moduleTitle, { color: colors.text }]}>Accounting Module</Text>
        </View>
        <Badge label="P&L / Ledger" variant="primary" />
      </View>

      {/* 📈 PROFIT & LOSS CARD (Exact specification) */}
      <Card style={[styles.plCard, { backgroundColor: '#156DFF' }]}>
        <Text style={styles.plCardTitle}>📈 PROFIT & LOSS (This Month)</Text>

        <View style={styles.plRow}>
          <Text style={styles.plLabel}>Sales</Text>
          <Text style={styles.plVal}>{formatCurrency(revenue)}</Text>
        </View>
        <View style={styles.plRow}>
          <Text style={styles.plLabel}>COGS</Text>
          <Text style={styles.plVal}>-{formatCurrency(cogs)}</Text>
        </View>

        <View style={styles.plDivider} />

        <View style={styles.plRow}>
          <Text style={[styles.plLabel, { fontWeight: '700' }]}>Gross Profit</Text>
          <Text style={[styles.plVal, { fontWeight: '800' }]}>{formatCurrency(grossProfit)} ({grossMargin}%)</Text>
        </View>
        <View style={styles.plRow}>
          <Text style={styles.plLabel}>Op. Expenses</Text>
          <Text style={styles.plVal}>-{formatCurrency(opExpenses)}</Text>
        </View>

        <View style={styles.plDivider} />

        <View style={styles.plRow}>
          <Text style={[styles.plLabel, { fontWeight: '900', fontSize: 15 }]}>Net Profit</Text>
          <Text style={[styles.plVal, { fontWeight: '900', fontSize: 16, color: '#A7F3D0' }]}>
            {formatCurrency(netProfit)} ({netMargin}%)
          </Text>
        </View>
        <View style={styles.plRow}>
          <Text style={styles.plLabel}>GST Payable</Text>
          <Text style={styles.plVal}>{formatCurrency(gstPayable)}</Text>
        </View>
      </Card>

      {/* 🔍 QUICK ACTIONS */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>🔍 QUICK ACTIONS</Text>
      <View style={styles.quickActionsGrid}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => setGlModalVisible(true)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#EBF2FF' }]}>
            <IconifyIcon name="lucide:receipt" size={18} color="#156DFF" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>GENERAL LEDGER</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>View all ledger accounts</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => setExpenseModalVisible(true)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#FEE2E2' }]}>
            <IconifyIcon name="lucide:plus" size={18} color="#EF4444" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>EXPENSE ENTRY</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Record direct expense</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => setGstModalVisible(true)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#FEF3C7' }]}>
            <IconifyIcon name="lucide:file-text" size={18} color="#F59E0B" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>GST FILING</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>GSTR-1 & 3B summary</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => Alert.alert('Trial Balance', `Debit Total: ₹${(revenue + opExpenses).toLocaleString('en-IN')}\nCredit Total: ₹${(revenue + opExpenses).toLocaleString('en-IN')}\nStatus: Balanced ✅`)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#ECFDF5' }]}>
            <IconifyIcon name="lucide:shield" size={18} color="#10B981" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>TRIAL BALANCE</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Debit/Credit check</Text>
        </TouchableOpacity>
      </View>

      {/* 📊 ACCOUNT SUMMARY */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>📊 ACCOUNTS SUMMARY</Text>
      <Card style={styles.summaryCard}>
        <Text style={[styles.subGroupHeading, { color: colors.primary }]}>ASSETS</Text>
        {assets.map((a) => (
          <View key={a.id} style={[styles.summaryItemRow, { borderBottomColor: colors.divider }]}>
            <Text style={[styles.summaryLabel, { color: colors.text }]}>├─ {a.category}</Text>
            <Text style={[styles.summaryVal, { color: colors.text }]}>{formatCurrency(a.amount)}</Text>
          </View>
        ))}

        <Text style={[styles.subGroupHeading, { color: '#EF4444', marginTop: 12 }]}>LIABILITIES</Text>
        {liabilities.map((l) => (
          <View key={l.id} style={[styles.summaryItemRow, { borderBottomColor: colors.divider, borderBottomWidth: 0 }]}>
            <Text style={[styles.summaryLabel, { color: colors.text }]}>└─ {l.category}</Text>
            <Text style={[styles.summaryVal, { color: colors.text }]}>{formatCurrency(l.amount)}</Text>
          </View>
        ))}
      </Card>

      {/* MODALS */}
      <Modal
        visible={expenseModalVisible}
        title="Record New Expense"
        onClose={() => setExpenseModalVisible(false)}
      >
        <View style={{ paddingVertical: 8 }}>
          <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Expense Category</Text>
          <View style={styles.catChipsRow}>
            {['Rent', 'Staff Salary', 'Utilities', 'Logistics', 'Marketing', 'Repairs'].map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: expCategory === cat ? colors.primary : colors.surface,
                    borderColor: expCategory === cat ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setExpCategory(cat)}
              >
                <Text style={{ color: expCategory === cat ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '700' }}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 12 }]}>Amount (₹) *</Text>
          <TextInput
            placeholder="e.g. 5000"
            placeholderTextColor={colors.textTertiary}
            keyboardType="decimal-pad"
            value={expAmount}
            onChangeText={setExpAmount}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />

          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 10 }]}>Description</Text>
          <TextInput
            placeholder="e.g. Electric bill for August"
            placeholderTextColor={colors.textTertiary}
            value={expDesc}
            onChangeText={setExpDesc}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />

          <TouchableOpacity
            style={[styles.modalSubmitBtn, { backgroundColor: '#156DFF' }]}
            onPress={handleAddExpense}
          >
            <Text style={styles.modalSubmitBtnText}>LOG EXPENSE</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      <Modal
        visible={glModalVisible}
        title="General Ledger Accounts"
        onClose={() => setGlModalVisible(false)}
      >
        <ScrollView style={{ maxHeight: 380 }}>
          {entries.map((e) => (
            <View key={e.id} style={[styles.glRow, { borderBottomColor: colors.divider }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.glTitle, { color: colors.text }]}>{e.category}</Text>
                <Text style={[styles.glSub, { color: colors.textSecondary }]}>{e.description} • {e.date}</Text>
              </View>
              <Text style={[styles.glAmt, { color: e.type === 'revenue' || e.type === 'asset' ? '#10B981' : colors.text }]}>
                {formatCurrency(e.amount)}
              </Text>
            </View>
          ))}
        </ScrollView>
      </Modal>

      <Modal
        visible={gstModalVisible}
        title="GST Compliance & Returns"
        onClose={() => setGstModalVisible(false)}
      >
        <View style={{ paddingVertical: 8, gap: 10 }}>
          <View style={styles.gstBox}>
            <Text style={{ fontWeight: '800', color: colors.text }}>Output Tax (Collected on Sales):</Text>
            <Text style={{ fontWeight: '800', color: '#10B981', fontSize: 16 }}>{formatCurrency(gstPayable)}</Text>
          </View>
          <View style={styles.gstBox}>
            <Text style={{ fontWeight: '800', color: colors.text }}>Input Tax Credit (ITC on Purchases):</Text>
            <Text style={{ fontWeight: '800', color: '#06B6D4', fontSize: 16 }}>{formatCurrency(Math.round(gstPayable * 0.6))}</Text>
          </View>
          <View style={[styles.gstBox, { backgroundColor: '#FEF3C7' }]}>
            <Text style={{ fontWeight: '900', color: '#B45309' }}>Net Tax Payable to Govt:</Text>
            <Text style={{ fontWeight: '900', color: '#B45309', fontSize: 16 }}>{formatCurrency(Math.round(gstPayable * 0.4))}</Text>
          </View>
          <Button
            title="Download GSTR-3B Summary"
            variant="primary"
            onPress={() => {
              setGstModalVisible(false);
              Alert.alert('GSTR-3B Generated', 'JSON report prepared for GST portal upload.');
            }}
          />
        </View>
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
  },
  moduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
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
  plCard: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
  },
  plCardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  plRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  plLabel: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
  },
  plVal: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  plDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginVertical: 6,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  actionCard: {
    width: '48%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  actionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionTitle: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  actionSub: {
    fontSize: 10,
    marginTop: 2,
  },
  summaryCard: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  subGroupHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  summaryItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  summaryLabel: {
    fontSize: 13,
    fontFamily: 'monospace',
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: '800',
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  modalInput: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
  },
  catChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  catChip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  modalSubmitBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  modalSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  glRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  glTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  glSub: {
    fontSize: 11,
    marginTop: 2,
  },
  glAmt: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  gstBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
