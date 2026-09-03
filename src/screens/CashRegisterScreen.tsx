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
import { Modal } from '../components/ui/Modal';
import { IconifyIcon } from '../components/ui/IconifyIcon';

interface CashTxn {
  id: string;
  type: 'in' | 'out';
  amount: number;
  category: string;
  description: string;
  time: string;
}

const INITIAL_CASH_TXNS: CashTxn[] = [
  { id: 'c-1', type: 'in', amount: 5000, category: 'Sales', description: 'Morning counter sales cash', time: '10:00 AM' },
  { id: 'c-2', type: 'out', amount: 500, category: 'Staff Wage', description: 'Raj Kumar daily wage', time: '11:00 AM' },
  { id: 'c-3', type: 'in', amount: 2000, category: 'Customer Dues', description: 'Sharma credit collection', time: '12:00 PM' },
  { id: 'c-4', type: 'out', amount: 8000, category: 'Supplier Pay', description: 'ABC Wholesale partial bill', time: '01:00 PM' },
  { id: 'c-5', type: 'out', amount: 200, category: 'Petty Cash', description: 'Tea & refreshments for staff', time: '02:00 PM' },
  { id: 'c-6', type: 'in', amount: 10000, category: 'Sales', description: 'Afternoon counter sales cash', time: '03:00 PM' },
  { id: 'c-7', type: 'out', amount: 5000, category: 'Owner Drawing', description: 'Owner shop drawing', time: '04:00 PM' },
  { id: 'c-8', type: 'out', amount: 600, category: 'Staff Wage', description: 'Arjun Singh daily wage', time: '05:00 PM' },
];

export const CashRegisterScreen: React.FC = () => {
  const { colors } = useAppStore();
  const [txns, setTxns] = useState<CashTxn[]>(INITIAL_CASH_TXNS);

  const [cashInModalVisible, setCashInModalVisible] = useState(false);
  const [cashOutModalVisible, setCashOutModalVisible] = useState(false);
  const [verifyModalVisible, setVerifyModalVisible] = useState(false);

  const [txnCategory, setTxnCategory] = useState('');
  const [txnAmount, setTxnAmount] = useState('');
  const [txnDesc, setTxnDesc] = useState('');
  const [physicalCount, setPhysicalCount] = useState('');

  const openingBalance = 50000;
  const totalIn = txns.filter(t => t.type === 'in').reduce((s, t) => s + t.amount, 0);
  const totalOut = txns.filter(t => t.type === 'out').reduce((s, t) => s + t.amount, 0);
  const calculatedCash = openingBalance + totalIn - totalOut;

  const handleAddTxn = (type: 'in' | 'out') => {
    const amt = parseFloat(txnAmount) || 0;
    if (amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid cash amount.');
      return;
    }
    const newTxn: CashTxn = {
      id: `c-${Date.now()}`,
      type,
      amount: amt,
      category: txnCategory || (type === 'in' ? 'Sales Collection' : 'Petty Expense'),
      description: txnDesc || (type === 'in' ? 'Cash receipt' : 'Cash payout'),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setTxns(prev => [newTxn, ...prev]);
    setTxnAmount('');
    setTxnDesc('');
    setTxnCategory('');
    if (type === 'in') setCashInModalVisible(false);
    else setCashOutModalVisible(false);
    Alert.alert('Cash Logged', `₹${amt} cash ${type === 'in' ? 'inflow' : 'outflow'} recorded.`);
  };

  const handleVerifyCash = () => {
    const count = parseFloat(physicalCount) || 0;
    const diff = count - calculatedCash;
    setVerifyModalVisible(false);
    setPhysicalCount('');
    if (diff === 0) {
      Alert.alert('Cash Reconciled ✅', `Exact match! Physical count: ₹${count.toLocaleString('en-IN')}`);
    } else {
      Alert.alert(
        diff > 0 ? 'Cash Surplus ⚠️' : 'Cash Shortage ⚠️',
        `Physical: ₹${count.toLocaleString('en-IN')}\nExpected: ₹${calculatedCash.toLocaleString('en-IN')}\nVariance: ${diff > 0 ? '+' : ''}₹${diff.toLocaleString('en-IN')}`
      );
    }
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
          <IconifyIcon name="lucide:wallet" size={24} color="#14B8A6" />
          <Text style={[styles.moduleTitle, { color: colors.text }]}>Cash Register Module</Text>
        </View>
        <Badge label="Drawer Active" variant="success" />
      </View>

      {/* 💵 CURRENT CASH POSITION CARD */}
      <Card style={[styles.cashCard, { backgroundColor: '#0D9488' }]}>
        <Text style={styles.cashCardTitle}>💵 CURRENT CASH POSITION</Text>
        <View style={styles.cashRow}>
          <Text style={styles.cashLabel}>├─ Opening Balance:</Text>
          <Text style={styles.cashVal}>{formatCurrency(openingBalance)}</Text>
        </View>
        <View style={styles.cashRow}>
          <Text style={styles.cashLabel}>├─ Cash In (Today):</Text>
          <Text style={[styles.cashVal, { color: '#A7F3D0' }]}>+{formatCurrency(totalIn)}</Text>
        </View>
        <View style={styles.cashRow}>
          <Text style={styles.cashLabel}>├─ Cash Out (Today):</Text>
          <Text style={[styles.cashVal, { color: '#FECDD3' }]}>-{formatCurrency(totalOut)}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.cashRow}>
          <Text style={[styles.cashLabel, { fontWeight: '900', fontSize: 15 }]}>Calculated Cash:</Text>
          <Text style={[styles.cashVal, { fontWeight: '900', fontSize: 17, color: '#FFFFFF' }]}>
            {formatCurrency(calculatedCash)}
          </Text>
        </View>
        <View style={styles.cashRow}>
          <Text style={styles.cashLabel}>└─ Status:</Text>
          <Text style={[styles.cashVal, { color: '#A7F3D0', fontWeight: '800' }]}>Balanced ✅</Text>
        </View>
      </Card>

      {/* 🔍 QUICK ACTIONS */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>🔍 QUICK ACTIONS</Text>
      <View style={styles.quickActionsGrid}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: '#10B981' }]}
          activeOpacity={0.75}
          onPress={() => setCashInModalVisible(true)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#ECFDF5' }]}>
            <IconifyIcon name="lucide:plus" size={20} color="#10B981" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>RECORD CASH IN</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Log incoming cash</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: '#EF4444' }]}
          activeOpacity={0.75}
          onPress={() => setCashOutModalVisible(true)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#FEE2E2' }]}>
            <IconifyIcon name="lucide:minus" size={20} color="#EF4444" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>RECORD CASH OUT</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Log cash payout / expense</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => setVerifyModalVisible(true)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#FEF3C7' }]}>
            <IconifyIcon name="lucide:check" size={20} color="#F59E0B" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>VERIFY CASH</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Count physical notes</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => Alert.alert('Bank Deposit Voucher', 'Ready to deposit ₹35,000 into HDFC Current Account. Slip generated.')}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#EBF2FF' }]}>
            <IconifyIcon name="lucide:arrow-right" size={20} color="#156DFF" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>BANK DEPOSIT</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Transfer cash to bank</Text>
        </TouchableOpacity>
      </View>

      {/* 📋 CASH FLOW TODAY TIMELINE */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>📋 CASH FLOW TODAY</Text>
      <Card style={styles.flowCard}>
        {txns.map((t, idx) => {
          const isLast = idx === txns.length - 1;
          const isIn = t.type === 'in';
          return (
            <View
              key={t.id}
              style={[styles.flowRow, { borderBottomColor: colors.divider, borderBottomWidth: isLast ? 0 : 1 }]}
            >
              <View style={styles.flowLeft}>
                <View style={[styles.flowDot, { backgroundColor: isIn ? '#10B981' : '#EF4444' }]} />
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={[styles.flowDesc, { color: colors.text }]}>{t.description}</Text>
                  <Text style={[styles.flowMeta, { color: colors.textSecondary }]}>
                    {t.time} • {t.category}
                  </Text>
                </View>
              </View>
              <Text style={[styles.flowAmt, { color: isIn ? '#10B981' : '#EF4444' }]}>
                {isIn ? '+' : '-'}{formatCurrency(t.amount)}
              </Text>
            </View>
          );
        })}
      </Card>

      {/* MODALS */}
      <Modal visible={cashInModalVisible} title="Record Cash Inflow" onClose={() => setCashInModalVisible(false)}>
        <View style={{ paddingVertical: 8 }}>
          <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Amount Received (₹) *</Text>
          <TextInput
            placeholder="e.g. 2000"
            placeholderTextColor={colors.textTertiary}
            keyboardType="decimal-pad"
            value={txnAmount}
            onChangeText={setTxnAmount}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 10 }]}>Category</Text>
          <TextInput
            placeholder="Sales / Customer Payment / Other"
            placeholderTextColor={colors.textTertiary}
            value={txnCategory}
            onChangeText={setTxnCategory}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 10 }]}>Description</Text>
          <TextInput
            placeholder="e.g. Cash payment received"
            placeholderTextColor={colors.textTertiary}
            value={txnDesc}
            onChangeText={setTxnDesc}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#10B981' }]} onPress={() => handleAddTxn('in')}>
            <Text style={styles.modalBtnText}>SAVE CASH IN</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      <Modal visible={cashOutModalVisible} title="Record Cash Outflow" onClose={() => setCashOutModalVisible(false)}>
        <View style={{ paddingVertical: 8 }}>
          <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Amount Paid Out (₹) *</Text>
          <TextInput
            placeholder="e.g. 500"
            placeholderTextColor={colors.textTertiary}
            keyboardType="decimal-pad"
            value={txnAmount}
            onChangeText={setTxnAmount}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 10 }]}>Category</Text>
          <TextInput
            placeholder="Staff Wage / Supplier / Petty Cash"
            placeholderTextColor={colors.textTertiary}
            value={txnCategory}
            onChangeText={setTxnCategory}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 10 }]}>Description</Text>
          <TextInput
            placeholder="e.g. Tea & snacks payout"
            placeholderTextColor={colors.textTertiary}
            value={txnDesc}
            onChangeText={setTxnDesc}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#EF4444' }]} onPress={() => handleAddTxn('out')}>
            <Text style={styles.modalBtnText}>SAVE CASH OUT</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      <Modal visible={verifyModalVisible} title="Physical Cash Verification" onClose={() => setVerifyModalVisible(false)}>
        <View style={{ paddingVertical: 8 }}>
          <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
            Expected in Drawer: <Text style={{ fontWeight: '800', color: colors.text }}>{formatCurrency(calculatedCash)}</Text>
          </Text>
          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 12 }]}>Actual Physical Cash Count (₹) *</Text>
          <TextInput
            placeholder="Enter counted amount"
            placeholderTextColor={colors.textTertiary}
            keyboardType="decimal-pad"
            value={physicalCount}
            onChangeText={setPhysicalCount}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#0D9488' }]} onPress={handleVerifyCash}>
            <Text style={styles.modalBtnText}>RECONCILE NOW</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  moduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  moduleTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  cashCard: { borderRadius: 18, padding: 16, marginBottom: 16 },
  cashCardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  cashRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  cashLabel: { color: 'rgba(255,255,255,0.95)', fontSize: 13, fontFamily: 'monospace' },
  cashVal: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 6 },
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
  flowCard: { borderRadius: 16, paddingVertical: 4, paddingHorizontal: 14 },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  flowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  flowDot: { width: 8, height: 8, borderRadius: 4 },
  flowDesc: { fontSize: 13.5, fontWeight: '700' },
  flowMeta: { fontSize: 11, marginTop: 2 },
  flowAmt: { fontSize: 13.5, fontWeight: '800' },
  modalLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  modalInput: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  modalBtn: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  modalBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
