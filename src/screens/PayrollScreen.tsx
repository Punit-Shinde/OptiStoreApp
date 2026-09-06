import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getDatabase, generateUUID, type StaffRow } from '../lib/db';

interface StaffWithAttendance extends StaffRow {
  todayStatus: 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'UNMARKED';
  daysPresentThisMonth: number;
  totalAdvancesPaise: number;
}

export const PayrollScreen: React.FC = () => {
  const { colors } = useAppStore();

  const [staffList, setStaffList] = useState<StaffWithAttendance[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<StaffWithAttendance | null>(null);

  // Modals
  const [newStaffModalVisible, setNewStaffModalVisible] = useState(false);
  const [advanceModalVisible, setAdvanceModalVisible] = useState(false);

  // New Staff Form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('Sales Assistant');
  const [salaryType, setSalaryType] = useState<'MONTHLY' | 'DAILY'>('DAILY');
  const [baseSalaryInput, setBaseSalaryInput] = useState('500');

  // Advance Form
  const [advanceAmountInput, setAdvanceAmountInput] = useState('');
  const [advanceReason, setAdvanceReason] = useState('');
  const [deductFromTill, setDeductFromTill] = useState(true);

  const todayIso = new Date().toISOString().split('T')[0];
  const currentMonthPrefix = todayIso.slice(0, 7); // YYYY-MM

  // Load Staff & Attendance from SQLite
  const loadStaffData = useCallback(async () => {
    try {
      const db = await getDatabase();

      // Seed initial sample staff if table is empty
      const countRow = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM staff');
      if (!countRow || countRow.count === 0) {
        const now = Date.now();
        await db.runAsync(
          `INSERT INTO staff (id, name, phone, role, salary_type, base_salary, is_active, created_at) VALUES 
           (?, ?, ?, ?, ?, ?, 1, ?),
           (?, ?, ?, ?, ?, ?, 1, ?),
           (?, ?, ?, ?, ?, ?, 1, ?)`,
          [
            'staff-1', 'Rajesh Sharma', '+91 98765 43210', 'Head Cashier', 'MONTHLY', 2500000, now,
            'staff-2', 'Priya Patel', '+91 98765 43211', 'Counter Assistant', 'DAILY', 60000, now,
            'staff-3', 'Vikram Singh', '+91 98765 43212', 'Warehouse & Delivery', 'DAILY', 50000, now,
          ]
        );
      }

      const rows = await db.getAllAsync<StaffRow>(
        'SELECT * FROM staff WHERE is_active = 1 ORDER BY created_at ASC'
      );

      // Fetch today's attendance
      const todayAttendance = await db.getAllAsync<{ staff_id: string; status: string }>(
        'SELECT staff_id, status FROM staff_attendance WHERE date = ?',
        [todayIso]
      );
      const todayMap = new Map(todayAttendance.map((a) => [a.staff_id, a.status]));

      // Fetch month attendance counts
      const monthAttendance = await db.getAllAsync<{ staff_id: string; present_days: number }>(
        `SELECT staff_id, COUNT(*) AS present_days 
         FROM staff_attendance 
         WHERE date LIKE ? AND status IN ('PRESENT', 'HALF_DAY')
         GROUP BY staff_id`,
        [`${currentMonthPrefix}%`]
      );
      const monthMap = new Map(monthAttendance.map((m) => [m.staff_id, m.present_days]));

      // Fetch advances from ledger_entries
      const advancesRows = await db.getAllAsync<{ notes: string; amount: number }>(
        "SELECT notes, amount FROM ledger_entries WHERE account_category = 'SALARY' AND is_deleted = 0"
      );

      const staffWithStats: StaffWithAttendance[] = rows.map((s) => {
        const todayStat = (todayMap.get(s.id) as any) || 'UNMARKED';
        const daysPresent = monthMap.get(s.id) || 0;

        // Sum advances matching staff ID in notes or matching name
        const staffAdvances = advancesRows
          .filter((a) => a.notes?.includes(s.id) || a.notes?.includes(s.name))
          .reduce((sum, a) => sum + a.amount, 0);

        return {
          ...s,
          todayStatus: todayStat,
          daysPresentThisMonth: daysPresent,
          totalAdvancesPaise: staffAdvances,
        };
      });

      setStaffList(staffWithStats);
    } catch (err) {
      console.error('[PayrollScreen] Failed to load staff:', err);
    }
  }, [todayIso, currentMonthPrefix]);

  useEffect(() => {
    loadStaffData();
  }, [loadStaffData]);

  // Mark Daily Attendance
  const handleMarkAttendance = async (staffId: string, status: 'PRESENT' | 'HALF_DAY' | 'ABSENT') => {
    try {
      const db = await getDatabase();
      const attendanceId = generateUUID();

      await db.runAsync(
        `INSERT INTO staff_attendance (id, staff_id, date, status) 
         VALUES (?, ?, ?, ?)
         ON CONFLICT(staff_id, date) DO UPDATE SET status = excluded.status`,
        [attendanceId, staffId, todayIso, status]
      );

      await loadStaffData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update attendance.');
    }
  };

  // Add New Staff Member
  const handleCreateStaff = async () => {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Staff name is required.');
      return;
    }
    const wageNum = parseFloat(baseSalaryInput) || 0;
    if (wageNum <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid salary / wage amount.');
      return;
    }

    try {
      const db = await getDatabase();
      const newStaffId = generateUUID();
      const baseSalaryPaise = Math.round(wageNum * 100);
      const now = Date.now();

      await db.runAsync(
        `INSERT INTO staff (id, name, phone, role, salary_type, base_salary, is_active, created_at) 
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        [newStaffId, name.trim(), phone.trim() || '+91 00000 00000', role.trim() || 'Staff', salaryType, baseSalaryPaise, now]
      );

      setNewStaffModalVisible(false);
      setName('');
      setPhone('');
      await loadStaffData();
      Alert.alert('Staff Added', `${name} successfully added to the staff directory.`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to add staff member.');
    }
  };

  // Give Salary Advance
  const handleDisburseAdvance = async () => {
    if (!selectedStaff) return;
    const advanceRupees = parseFloat(advanceAmountInput) || 0;
    if (advanceRupees <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a positive advance amount.');
      return;
    }

    try {
      const db = await getDatabase();
      const advancePaise = Math.round(advanceRupees * 100);
      const ledgerId = generateUUID();
      const now = Date.now();

      await db.withTransactionAsync(async () => {
        // 1. Insert salary advance into ledger_entries
        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, contact_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at
          ) VALUES (?, ?, ?, 'SALARY', 'DEBIT', ?, null, ?, 0, ?)`,
          [
            ledgerId,
            null,
            null,
            advancePaise,
            `Salary Advance to ${selectedStaff.name} (ID: ${selectedStaff.id}) ${deductFromTill ? '[Cash Till Payout]' : '[Bank Transfer]'}${advanceReason ? ` - ${advanceReason}` : ''}`,
            now,
          ]
        );

        // 2. If deducting from active till cash, update cash_shifts expected_cash
        if (deductFromTill) {
          const activeShift = await db.getFirstAsync<{ id: string; expected_cash: number }>(
            "SELECT id, expected_cash FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1"
          );
          if (activeShift) {
            const newExpected = Math.max(0, activeShift.expected_cash - advancePaise);
            await db.runAsync('UPDATE cash_shifts SET expected_cash = ? WHERE id = ?', [
              newExpected,
              activeShift.id,
            ]);
          }
        }
      });

      setAdvanceModalVisible(false);
      setAdvanceAmountInput('');
      setAdvanceReason('');
      await loadStaffData();
      Alert.alert(
        'Advance Recorded',
        `₹${advanceRupees.toFixed(2)} advance paid to ${selectedStaff.name}.${
          deductFromTill ? ' (Deducted from till cash)' : ''
        }`
      );
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to disburse advance.');
    }
  };

  const formatRupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconifyIcon name="lucide:user" size={24} color="#8B5CF6" />
          <Text style={[styles.title, { color: colors.text }]}>Staff & Payroll</Text>
        </View>
        <Button
          title="+ Add Staff"
          variant="primary"
          size="sm"
          onPress={() => setNewStaffModalVisible(true)}
        />
      </View>

      {/* Date & Today Attendance Prompt */}
      <Card style={[styles.dateCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.dateRow}>
          <IconifyIcon name="lucide:calendar" size={18} color={colors.primary} />
          <Text style={[styles.dateText, { color: colors.text }]}>
            Daily Attendance for <Text style={{ fontWeight: '800' }}>{todayIso}</Text>
          </Text>
        </View>
        <Text style={[styles.dateSub, { color: colors.textSecondary }]}>
          Tap P (Present), H (Half Day), or A (Absent) on each staff card to log today's roster.
        </Text>
      </Card>

      {/* Staff Roster Cards */}
      <View style={styles.rosterList}>
        {staffList.map((member) => {
          return (
            <Card key={member.id} style={styles.staffCard}>
              <View style={styles.staffCardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.staffName, { color: colors.text }]}>{member.name}</Text>
                  <Text style={[styles.staffRole, { color: colors.textSecondary }]}>
                    {member.role} • {member.phone}
                  </Text>
                </View>

                <Badge
                  label={
                    member.salary_type === 'MONTHLY'
                      ? `${formatRupees(member.base_salary)}/mo`
                      : `${formatRupees(member.base_salary)}/day`
                  }
                  variant="primary"
                />
              </View>

              {/* Attendance & Advances Metrics */}
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Month Present</Text>
                  <Text style={[styles.statVal, { color: colors.text }]}>{member.daysPresentThisMonth} days</Text>
                </View>

                <View style={styles.statBox}>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Advances</Text>
                  <Text style={[styles.statVal, { color: member.totalAdvancesPaise > 0 ? '#EF4444' : colors.text }]}>
                    {formatRupees(member.totalAdvancesPaise)}
                  </Text>
                </View>
              </View>

              {/* Attendance Marking Buttons */}
              <View style={[styles.cardActionRow, { borderTopColor: colors.divider }]}>
                <View style={styles.attendanceButtons}>
                  {(['PRESENT', 'HALF_DAY', 'ABSENT'] as const).map((stat) => (
                    <TouchableOpacity
                      key={stat}
                      style={[
                        styles.attBtn,
                        member.todayStatus === stat && {
                          backgroundColor:
                            stat === 'PRESENT' ? '#10B981' : stat === 'HALF_DAY' ? '#F59E0B' : '#EF4444',
                        },
                      ]}
                      onPress={() => handleMarkAttendance(member.id, stat)}
                    >
                      <Text
                        style={[
                          styles.attBtnText,
                          {
                            color: member.todayStatus === stat ? '#FFF' : colors.text,
                          },
                        ]}
                      >
                        {stat === 'PRESENT' ? 'P' : stat === 'HALF_DAY' ? 'H' : 'A'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Advance Button */}
                <TouchableOpacity
                  style={[styles.advanceBtn, { backgroundColor: colors.inputBg }]}
                  onPress={() => {
                    setSelectedStaff(member);
                    setAdvanceModalVisible(true);
                  }}
                >
                  <IconifyIcon name="lucide:arrow-up-right" size={14} color={colors.primary} />
                  <Text style={[styles.advanceBtnText, { color: colors.primary }]}>Pay Advance</Text>
                </TouchableOpacity>
              </View>
            </Card>
          );
        })}
      </View>

      {/* Add Staff Modal */}
      <Modal
        visible={newStaffModalVisible}
        title="Add Staff Member"
        onClose={() => setNewStaffModalVisible(false)}
      >
        <Input
          label="Full Name *"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Ramesh Patil"
        />
        <Input
          label="Phone Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="+91 98000 00000"
        />
        <Input
          label="Role / Designation"
          value={role}
          onChangeText={setRole}
          placeholder="e.g. Sales Assistant / Stock Boy"
        />

        <Text style={[styles.formLabel, { color: colors.text }]}>Salary / Wage Type</Text>
        <View style={styles.typeRow}>
          {(['DAILY', 'MONTHLY'] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[
                styles.typeChip,
                salaryType === t && { backgroundColor: colors.primary },
                { borderColor: colors.border },
              ]}
              onPress={() => setSalaryType(t)}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: salaryType === t ? (colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF') : colors.text }}>
                {t === 'DAILY' ? 'Daily Wage' : 'Monthly Salary'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Input
          label={salaryType === 'DAILY' ? 'Daily Wage (₹) *' : 'Monthly Salary (₹) *'}
          value={baseSalaryInput}
          onChangeText={setBaseSalaryInput}
          keyboardType="numeric"
          placeholder="500"
        />

        <Button
          title="Save Staff Member"
          variant="primary"
          style={{ marginTop: 16 }}
          onPress={handleCreateStaff}
        />
      </Modal>

      {/* Pay Salary Advance Modal */}
      <Modal
        visible={advanceModalVisible}
        title={`Salary Advance: ${selectedStaff?.name || ''}`}
        onClose={() => setAdvanceModalVisible(false)}
      >
        <Input
          label="Advance Amount (₹) *"
          value={advanceAmountInput}
          onChangeText={setAdvanceAmountInput}
          keyboardType="numeric"
          placeholder="1000.00"
        />
        <Input
          label="Reason / Notes"
          value={advanceReason}
          onChangeText={setAdvanceReason}
          placeholder="e.g. Medical emergency / festival advance"
        />

        {/* Deduct from till toggle */}
        <TouchableOpacity
          style={[styles.toggleRow, { backgroundColor: colors.inputBg }]}
          onPress={() => setDeductFromTill(!deductFromTill)}
        >
          <IconifyIcon
            name={deductFromTill ? 'lucide:check-square' : 'lucide:square'}
            size={18}
            color={deductFromTill ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.toggleText, { color: colors.text }]}>
            Deduct cash directly from active till register
          </Text>
        </TouchableOpacity>

        <Button
          title="Disburse Advance"
          variant="primary"
          style={{ marginTop: 14 }}
          onPress={handleDisburseAdvance}
        />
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
  dateCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateText: {
    fontSize: 14,
  },
  dateSub: {
    fontSize: 11.5,
    marginTop: 4,
  },
  rosterList: {
    gap: 12,
  },
  staffCard: {
    padding: 14,
    borderRadius: 14,
  },
  staffCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  staffName: {
    fontSize: 15,
    fontWeight: '800',
  },
  staffRole: {
    fontSize: 12,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  statVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  cardActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  attendanceButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  attBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attBtnText: {
    fontSize: 13,
    fontWeight: '900',
  },
  advanceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  advanceBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  typeChip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
});
