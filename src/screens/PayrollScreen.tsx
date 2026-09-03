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

interface StaffItem {
  id: string;
  name: string;
  role: string;
  phone: string;
  wageType: 'daily' | 'monthly';
  wageAmount: number;
  daysPresent: number;
  advanceDue: number;
  status: 'Active' | 'On Leave';
}

const INITIAL_STAFF: StaffItem[] = [
  { id: 's-1', name: 'Raj Kumar', role: 'Cashier', phone: '+91 98765 43210', wageType: 'daily', wageAmount: 500, daysPresent: 22, advanceDue: 3000, status: 'Active' },
  { id: 's-2', name: 'Priya Sharma', role: 'Stock Manager', phone: '+91 98765 43211', wageType: 'daily', wageAmount: 500, daysPresent: 21, advanceDue: 0, status: 'Active' },
  { id: 's-3', name: 'Arjun Singh', role: 'Delivery', phone: '+91 98765 43212', wageType: 'daily', wageAmount: 600, daysPresent: 20, advanceDue: 2000, status: 'Active' },
  { id: 's-4', name: 'Meena Devi', role: 'Helper', phone: '+91 98765 43213', wageType: 'daily', wageAmount: 400, daysPresent: 18, advanceDue: 0, status: 'Active' },
  { id: 's-5', name: 'Vikram Patel', role: 'Store Manager', phone: '+91 98765 43214', wageType: 'monthly', wageAmount: 25000, daysPresent: 24, advanceDue: 5000, status: 'Active' },
];

export const PayrollScreen: React.FC = () => {
  const { colors } = useAppStore();
  const [staff, setStaff] = useState<StaffItem[]>(INITIAL_STAFF);

  // Modals
  const [attendanceModalVisible, setAttendanceModalVisible] = useState(false);
  const [advanceModalVisible, setAdvanceModalVisible] = useState(false);
  const [payModalVisible, setPayModalVisible] = useState(false);
  const [newStaffModalVisible, setNewStaffModalVisible] = useState(false);

  const [selectedStaff, setSelectedStaff] = useState<StaffItem | null>(null);
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [advanceReason, setAdvanceReason] = useState('');

  // New Staff form
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('');
  const [newStaffWage, setNewStaffWage] = useState('500');
  const [newStaffType, setNewStaffType] = useState<'daily' | 'monthly'>('daily');

  // Overview stats
  const totalStaff = staff.length;
  const dailyStaff = staff.filter(s => s.wageType === 'daily').length;
  const monthlyStaff = staff.filter(s => s.wageType === 'monthly').length;
  const totalPayroll = staff.reduce((sum, s) => {
    return sum + (s.wageType === 'daily' ? s.wageAmount * s.daysPresent : s.wageAmount);
  }, 0);
  const totalAdvances = staff.reduce((sum, s) => sum + s.advanceDue, 0);

  const handlePayWage = (s: StaffItem) => {
    Alert.alert(
      'Confirm Wage Payment',
      `Disburse ${s.wageType === 'daily' ? `₹${s.wageAmount} (Daily wage)` : `monthly salary`} to ${s.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disburse Cash',
          onPress: () => {
            Alert.alert('Payment Successful', `Wage voucher generated and cash paid to ${s.name}.`);
          },
        },
      ]
    );
  };

  const handleGiveAdvance = () => {
    if (!selectedStaff) return;
    const amt = parseFloat(advanceAmount) || 0;
    if (amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a positive advance amount.');
      return;
    }
    setStaff(prev =>
      prev.map(s => (s.id === selectedStaff.id ? { ...s, advanceDue: s.advanceDue + amt } : s))
    );
    setAdvanceModalVisible(false);
    setAdvanceAmount('');
    Alert.alert('Advance Granted', `₹${amt} cash advance given to ${selectedStaff.name}.`);
  };

  const handleAddStaff = () => {
    if (!newStaffName.trim()) return;
    const newMember: StaffItem = {
      id: `s-${Date.now()}`,
      name: newStaffName.trim(),
      role: newStaffRole.trim() || 'Staff',
      phone: '+91 98000 00000',
      wageType: newStaffType,
      wageAmount: parseFloat(newStaffWage) || 500,
      daysPresent: 1,
      advanceDue: 0,
      status: 'Active',
    };
    setStaff(prev => [newMember, ...prev]);
    setNewStaffName('');
    setNewStaffRole('');
    setNewStaffModalVisible(false);
    Alert.alert('Staff Added', `${newMember.name} added to payroll register.`);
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
          <IconifyIcon name="lucide:users" size={24} color="#EC4899" />
          <Text style={[styles.moduleTitle, { color: colors.text }]}>Payroll Module</Text>
        </View>
        <Badge label="Staff & Wages" variant="neutral" />
      </View>

      {/* 👥 STAFF OVERVIEW CARD */}
      <Card style={[styles.overviewCard, { backgroundColor: '#EC4899' }]}>
        <Text style={styles.overviewCardTitle}>👥 STAFF OVERVIEW</Text>
        <View style={styles.overviewRow}>
          <Text style={styles.overviewLabel}>├─ Total Staff:</Text>
          <Text style={styles.overviewVal}>{totalStaff}</Text>
        </View>
        <View style={styles.overviewRow}>
          <Text style={styles.overviewLabel}>├─ Daily Wagers:</Text>
          <Text style={styles.overviewVal}>{dailyStaff}</Text>
        </View>
        <View style={styles.overviewRow}>
          <Text style={styles.overviewLabel}>├─ Monthly Salaried:</Text>
          <Text style={styles.overviewVal}>{monthlyStaff}</Text>
        </View>
        <View style={styles.overviewRow}>
          <Text style={styles.overviewLabel}>├─ Total Payroll:</Text>
          <Text style={styles.overviewVal}>{formatCurrency(totalPayroll)}</Text>
        </View>
        <View style={styles.overviewRow}>
          <Text style={styles.overviewLabel}>└─ Pending Advances:</Text>
          <Text style={styles.overviewVal}>{formatCurrency(totalAdvances)}</Text>
        </View>
      </Card>

      {/* 🔍 QUICK ACTIONS */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>🔍 QUICK ACTIONS</Text>
      <View style={styles.quickActionsGrid}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => setAttendanceModalVisible(true)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#ECFDF5' }]}>
            <IconifyIcon name="lucide:check" size={20} color="#10B981" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>MARK ATTENDANCE</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Daily roll call check-in</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => setPayModalVisible(true)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#FDF2F8' }]}>
            <IconifyIcon name="lucide:wallet" size={20} color="#EC4899" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>PAY WAGES</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Disburse staff wage</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => {
            setSelectedStaff(staff[0]);
            setAdvanceModalVisible(true);
          }}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#FEF3C7' }]}>
            <IconifyIcon name="lucide:plus" size={20} color="#F59E0B" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>GIVE ADVANCE</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Log salary advance</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
          onPress={() => setNewStaffModalVisible(true)}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: '#EBF2FF' }]}>
            <IconifyIcon name="lucide:user" size={20} color="#156DFF" />
          </View>
          <Text style={[styles.actionTitle, { color: colors.text }]}>ADD STAFF</Text>
          <Text style={[styles.actionSub, { color: colors.textSecondary }]}>Register team member</Text>
        </TouchableOpacity>
      </View>

      {/* 📋 STAFF LIST */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>📋 STAFF LIST</Text>
      <View style={{ gap: 12 }}>
        {staff.map((s) => (
          <Card key={s.id} style={styles.staffCard}>
            <View style={styles.staffHeader}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.staffName, { color: colors.text }]}>{s.name}</Text>
                  <Badge label={s.wageType.toUpperCase()} variant={s.wageType === 'daily' ? 'primary' : 'success'} />
                </View>
                <Text style={[styles.staffRole, { color: colors.textSecondary }]}>
                  {s.role} • {s.phone}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.payTodayBtn, { backgroundColor: '#10B981' }]}
                activeOpacity={0.8}
                onPress={() => handlePayWage(s)}
              >
                <Text style={styles.payTodayBtnText}>[Pay Today]</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.divider }]} />

            <View style={styles.staffDetailsGrid}>
              <View>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Rate</Text>
                <Text style={[styles.detailVal, { color: colors.text }]}>
                  {formatCurrency(s.wageAmount)}/{s.wageType === 'daily' ? 'day' : 'mo'}
                </Text>
              </View>
              <View>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Present</Text>
                <Text style={[styles.detailVal, { color: colors.text }]}>{s.daysPresent} days</Text>
              </View>
              <View>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Advance Due</Text>
                <Text style={[styles.detailVal, { color: s.advanceDue > 0 ? '#EF4444' : colors.text }]}>
                  {formatCurrency(s.advanceDue)}
                </Text>
              </View>
            </View>
          </Card>
        ))}
      </View>

      {/* ATTENDANCE MODAL */}
      <Modal
        visible={attendanceModalVisible}
        title="Mark Today's Attendance"
        onClose={() => setAttendanceModalVisible(false)}
      >
        <ScrollView style={{ maxHeight: 380 }}>
          {staff.map((s) => (
            <View key={s.id} style={[styles.attRow, { borderBottomColor: colors.divider }]}>
              <Text style={[styles.attName, { color: colors.text }]}>{s.name}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  style={[styles.attBtn, { backgroundColor: '#10B981' }]}
                  onPress={() => {
                    setStaff(prev => prev.map(m => m.id === s.id ? { ...m, daysPresent: m.daysPresent + 1 } : m));
                    Alert.alert('Marked Present', `${s.name} marked present for today.`);
                  }}
                >
                  <Text style={styles.attBtnText}>Present</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.attBtn, { backgroundColor: '#EF4444' }]}
                  onPress={() => Alert.alert('Marked Absent', `${s.name} marked absent.`)}
                >
                  <Text style={styles.attBtnText}>Absent</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      </Modal>

      {/* ADVANCE MODAL */}
      <Modal
        visible={advanceModalVisible}
        title={`Give Advance — ${selectedStaff?.name || 'Staff'}`}
        onClose={() => setAdvanceModalVisible(false)}
      >
        <View style={{ paddingVertical: 8 }}>
          <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Advance Amount (₹)</Text>
          <TextInput
            placeholder="e.g. 1000"
            placeholderTextColor={colors.textTertiary}
            keyboardType="decimal-pad"
            value={advanceAmount}
            onChangeText={setAdvanceAmount}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 10 }]}>Reason</Text>
          <TextInput
            placeholder="e.g. Festival advance"
            placeholderTextColor={colors.textTertiary}
            value={advanceReason}
            onChangeText={setAdvanceReason}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <TouchableOpacity
            style={[styles.modalSubmitBtn, { backgroundColor: '#EC4899' }]}
            onPress={handleGiveAdvance}
          >
            <Text style={styles.modalSubmitBtnText}>CONFIRM ADVANCE</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* ADD STAFF MODAL */}
      <Modal
        visible={newStaffModalVisible}
        title="Register New Staff Member"
        onClose={() => setNewStaffModalVisible(false)}
      >
        <View style={{ paddingVertical: 8 }}>
          <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Staff Name</Text>
          <TextInput
            placeholder="e.g. Amit Verma"
            placeholderTextColor={colors.textTertiary}
            value={newStaffName}
            onChangeText={setNewStaffName}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 8 }]}>Role</Text>
          <TextInput
            placeholder="e.g. Counter Helper"
            placeholderTextColor={colors.textTertiary}
            value={newStaffRole}
            onChangeText={setNewStaffRole}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <Text style={[styles.modalLabel, { color: colors.textSecondary, marginTop: 8 }]}>Wage Rate (₹)</Text>
          <TextInput
            keyboardType="decimal-pad"
            value={newStaffWage}
            onChangeText={setNewStaffWage}
            style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          />
          <TouchableOpacity
            style={[styles.modalSubmitBtn, { backgroundColor: '#156DFF', marginTop: 16 }]}
            onPress={handleAddStaff}
          >
            <Text style={styles.modalSubmitBtnText}>ADD TO ROSTER</Text>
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
  overviewCard: { borderRadius: 18, padding: 16, marginBottom: 16 },
  overviewCardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  overviewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  overviewLabel: { color: 'rgba(255,255,255,0.95)', fontSize: 13, fontFamily: 'monospace' },
  overviewVal: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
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
  staffCard: { borderRadius: 16, padding: 14 },
  staffHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  staffName: { fontSize: 14.5, fontWeight: '800' },
  staffRole: { fontSize: 11.5, marginTop: 2 },
  payTodayBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  payTodayBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  divider: { height: 1, marginVertical: 10 },
  staffDetailsGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  detailLabel: { fontSize: 10.5, fontWeight: '600' },
  detailVal: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  modalLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  modalInput: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  modalSubmitBtn: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  modalSubmitBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  attRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  attName: { fontSize: 13.5, fontWeight: '700' },
  attBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  attBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
});
