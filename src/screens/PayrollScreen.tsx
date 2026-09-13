import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  selectedDateStatus: 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'UNMARKED';
  fullDays: number;
  halfDays: number;
  absentDays: number;
  effectiveDays: number;
  accruedWagesPaise: number;
  totalAdvancesPaise: number;
  netPayablePaise: number;
}

export const PayrollScreen: React.FC = () => {
  const { colors, themeMode, t, language } = useAppStore();
  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA' || themeMode === 'dark';

  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const [staffList, setStaffList] = useState<StaffWithAttendance[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<StaffWithAttendance | null>(null);

  // Modals
  const [newStaffModalVisible, setNewStaffModalVisible] = useState(false);
  const [editStaffModalVisible, setEditStaffModalVisible] = useState(false);
  const [advanceModalVisible, setAdvanceModalVisible] = useState(false);
  const [settleModalVisible, setSettleModalVisible] = useState(false);

  // New / Edit Staff Form State
  const [staffFormId, setStaffFormId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('Sales Assistant');
  const [salaryType, setSalaryType] = useState<'MONTHLY' | 'DAILY'>('DAILY');
  const [baseSalaryInput, setBaseSalaryInput] = useState('500');

  // Advance Form State
  const [advanceAmountInput, setAdvanceAmountInput] = useState('');
  const [advanceReason, setAdvanceReason] = useState('');
  const [deductFromTill, setDeductFromTill] = useState(true);

  // Settlement Form State
  const [settleAmountInput, setSettleAmountInput] = useState('');
  const [settlePaymentMode, setSettlePaymentMode] = useState<'CASH' | 'UPI' | 'BANK'>('CASH');

  // Date Stepper Handlers
  const handlePrevDate = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleNextDate = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    const nextIso = d.toISOString().split('T')[0];
    if (nextIso <= todayIso) {
      setSelectedDate(nextIso);
    }
  };

  const handleSnapToToday = () => {
    setSelectedDate(todayIso);
  };

  // Month parameters derived from selected date
  const currentMonthPrefix = selectedDate.slice(0, 7); // YYYY-MM
  const selectedYear = parseInt(selectedDate.slice(0, 4), 10);
  const selectedMonth = parseInt(selectedDate.slice(5, 7), 10);
  const daysInSelectedMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const monthStartTimestamp = new Date(selectedYear, selectedMonth - 1, 1).getTime();
  const monthName = new Date(selectedYear, selectedMonth - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  // Load Staff, Attendance & Advances from SQLite
  const loadStaffData = useCallback(async () => {
    try {
      const db = await getDatabase();

      // Seed initial sample staff if table is completely empty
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

      // 1. Fetch active staff
      const rows = await db.getAllAsync<StaffRow>(
        'SELECT * FROM staff WHERE is_active = 1 ORDER BY created_at ASC'
      );

      // 2. Fetch selected date attendance
      const dateAttendance = await db.getAllAsync<{ staff_id: string; status: string }>(
        'SELECT staff_id, status FROM staff_attendance WHERE date = ?',
        [selectedDate]
      );
      const dateAttendanceMap = new Map(dateAttendance.map((a) => [a.staff_id, a.status]));

      // 3. Fetch monthly attendance breakdown
      const monthlyAttendanceRows = await db.getAllAsync<{
        staff_id: string;
        status: string;
        stat_count: number;
      }>(
        `SELECT staff_id, status, COUNT(*) AS stat_count 
         FROM staff_attendance 
         WHERE date LIKE ? 
         GROUP BY staff_id, status`,
        [`${currentMonthPrefix}%`]
      );

      // Group attendance counts by staff
      const staffAttendanceBreakdown: Record<string, { full: number; half: number; absent: number }> = {};
      for (const att of monthlyAttendanceRows) {
        if (!staffAttendanceBreakdown[att.staff_id]) {
          staffAttendanceBreakdown[att.staff_id] = { full: 0, half: 0, absent: 0 };
        }
        if (att.status === 'PRESENT') {
          staffAttendanceBreakdown[att.staff_id].full += att.stat_count;
        } else if (att.status === 'HALF_DAY') {
          staffAttendanceBreakdown[att.staff_id].half += att.stat_count;
        } else if (att.status === 'ABSENT') {
          staffAttendanceBreakdown[att.staff_id].absent += att.stat_count;
        }
      }

      // 4. Fetch current month salary advances & disbursements from ledger_entries
      const salaryDisbursements = await db.getAllAsync<{
        contact_id: string | null;
        notes: string | null;
        amount: number;
      }>(
        `SELECT contact_id, notes, amount 
         FROM ledger_entries 
         WHERE account_category = 'SALARY' 
           AND is_deleted = 0 
           AND created_at >= ?`,
        [monthStartTimestamp]
      );

      // 5. Build StaffWithAttendance objects with weighted pro-rated wages
      const staffWithStats: StaffWithAttendance[] = rows.map((s) => {
        const selectedStatus = (dateAttendanceMap.get(s.id) as any) || 'UNMARKED';
        const breakdown = staffAttendanceBreakdown[s.id] || { full: 0, half: 0, absent: 0 };

        const fullDays = breakdown.full;
        const halfDays = breakdown.half;
        const absentDays = breakdown.absent;
        const effectiveDays = fullDays + 0.5 * halfDays;

        // Wage Math
        let accruedPaise = 0;
        if (s.salary_type === 'DAILY') {
          accruedPaise = Math.round(s.base_salary * effectiveDays);
        } else {
          const dailyRatePaise = s.base_salary / daysInSelectedMonth;
          accruedPaise = Math.round(dailyRatePaise * effectiveDays);
        }

        // Sum advances and disbursements for this staff member in this calendar month
        const staffAdvances = salaryDisbursements
          .filter((a) => a.contact_id === s.id || a.notes?.includes(s.id) || a.notes?.includes(s.name))
          .reduce((sum, a) => sum + a.amount, 0);

        const netPayablePaise = accruedPaise - staffAdvances;

        return {
          ...s,
          selectedDateStatus: selectedStatus,
          fullDays,
          halfDays,
          absentDays,
          effectiveDays,
          accruedWagesPaise: accruedPaise,
          totalAdvancesPaise: staffAdvances,
          netPayablePaise,
        };
      });

      setStaffList(staffWithStats);
    } catch (err) {
      console.error('[PayrollScreen] Failed to load staff data:', err);
    }
  }, [selectedDate, currentMonthPrefix, daysInSelectedMonth, monthStartTimestamp]);

  useEffect(() => {
    loadStaffData();
  }, [loadStaffData]);

  // Mark Daily Attendance (Atomic UPSERT)
  const handleMarkAttendance = async (staffId: string, status: 'PRESENT' | 'HALF_DAY' | 'ABSENT') => {
    try {
      const db = await getDatabase();
      const attendanceId = generateUUID();

      await db.runAsync(
        `INSERT INTO staff_attendance (id, staff_id, date, status) 
         VALUES (?, ?, ?, ?)
         ON CONFLICT(staff_id, date) DO UPDATE SET status = excluded.status`,
        [attendanceId, staffId, selectedDate, status]
      );

      await loadStaffData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update attendance.');
    }
  };

  // Add / Edit Staff Member
  const handleOpenNewStaffModal = () => {
    setStaffFormId(null);
    setName('');
    setPhone('');
    setRole('Sales Assistant');
    setSalaryType('DAILY');
    setBaseSalaryInput('500');
    setNewStaffModalVisible(true);
  };

  const handleOpenEditStaffModal = (member: StaffWithAttendance) => {
    setStaffFormId(member.id);
    setName(member.name);
    setPhone(member.phone);
    setRole(member.role);
    setSalaryType(member.salary_type as any);
    setBaseSalaryInput((member.base_salary / 100).toFixed(0));
    setEditStaffModalVisible(true);
  };

  const handleSaveStaff = async () => {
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
      const baseSalaryPaise = Math.round(wageNum * 100);
      const now = Date.now();

      if (staffFormId) {
        // Update existing staff
        await db.runAsync(
          `UPDATE staff 
           SET name = ?, phone = ?, role = ?, salary_type = ?, base_salary = ? 
           WHERE id = ?`,
          [name.trim(), phone.trim() || '+91 00000 00000', role.trim() || 'Staff', salaryType, baseSalaryPaise, staffFormId]
        );
        setEditStaffModalVisible(false);
        Alert.alert('Staff Updated', `${name}'s profile and wage parameters were updated.`);
      } else {
        // Create new staff
        const newStaffId = generateUUID();
        await db.runAsync(
          `INSERT INTO staff (id, name, phone, role, salary_type, base_salary, is_active, created_at) 
           VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
          [newStaffId, name.trim(), phone.trim() || '+91 00000 00000', role.trim() || 'Staff', salaryType, baseSalaryPaise, now]
        );
        setNewStaffModalVisible(false);
        Alert.alert('Staff Added', `${name} successfully added to the staff directory.`);
      }

      await loadStaffData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save staff member.');
    }
  };

  // Soft Deactivate Staff
  const handleDeactivateStaff = (member: StaffWithAttendance) => {
    Alert.alert(
      'Deactivate Staff',
      `Are you sure you want to deactivate ${member.name}? Historical attendance, wage calculations, and advance ledgers will remain completely preserved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              const db = await getDatabase();
              await db.runAsync('UPDATE staff SET is_active = 0 WHERE id = ?', [member.id]);
              await loadStaffData();
              Alert.alert('Staff Deactivated', `${member.name} has been archived.`);
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to deactivate staff member.');
            }
          },
        },
      ]
    );
  };

  // Disburse Salary Advance with Cash Till Guard
  const handleOpenAdvanceModal = (member: StaffWithAttendance) => {
    setSelectedStaff(member);
    setAdvanceAmountInput('');
    setAdvanceReason('');
    setDeductFromTill(true);
    setAdvanceModalVisible(true);
  };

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
      const now = Date.now();
      let activeShiftId: string | null = null;

      // Cash Drawer Shift Guard
      if (deductFromTill) {
        const activeShift = await db.getFirstAsync<{ id: string; expected_cash: number }>(
          "SELECT id, expected_cash FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1"
        );
        if (!activeShift) {
          Alert.alert(
            'Active Cash Shift Required',
            'You cannot pay a cash advance from the drawer without an open register shift. Open a cash shift with float or uncheck till deduction.'
          );
          return;
        }
        activeShiftId = activeShift.id;
      }

      const ledgerId = generateUUID();
      const payoutTag = deductFromTill ? '[Cash Till Payout]' : '[Bank Transfer]';

      await db.withTransactionAsync(async () => {
        // 1. Insert salary advance into ledger_entries with contact_id = staff.id
        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, contact_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at
          ) VALUES (?, ?, null, 'SALARY', 'DEBIT', ?, null, ?, 0, ?)`,
          [
            ledgerId,
            selectedStaff.id,
            advancePaise,
            `Salary Advance to ${selectedStaff.name} (ID: ${selectedStaff.id}) ${payoutTag}${advanceReason ? ` - ${advanceReason}` : ''}`,
            now,
          ]
        );

        // 2. If deducting from active till cash, decrement cash_shifts expected_cash
        if (deductFromTill && activeShiftId) {
          await db.runAsync(
            'UPDATE cash_shifts SET expected_cash = MAX(0, expected_cash - ?) WHERE id = ?',
            [advancePaise, activeShiftId]
          );
        }
      });

      setAdvanceModalVisible(false);
      setAdvanceAmountInput('');
      setAdvanceReason('');
      await loadStaffData();
      Alert.alert(
        'Advance Recorded',
        `₹${advanceRupees.toFixed(2)} advance paid to ${selectedStaff.name}.${
          deductFromTill ? ' (Deducted from drawer till cash)' : ' (Logged via Bank Transfer)'
        }`
      );
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to disburse advance.');
    }
  };

  // Settle Salary Workflow
  const handleOpenSettleModal = (member: StaffWithAttendance) => {
    setSelectedStaff(member);
    const netRupees = Math.max(0, member.netPayablePaise / 100);
    setSettleAmountInput(netRupees.toFixed(2));
    setSettlePaymentMode('CASH');
    setSettleModalVisible(true);
  };

  const handleDisburseSettlement = async () => {
    if (!selectedStaff) return;
    const settleRupees = parseFloat(settleAmountInput) || 0;
    if (settleRupees <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a positive settlement amount.');
      return;
    }

    try {
      const db = await getDatabase();
      const settlePaise = Math.round(settleRupees * 100);
      const now = Date.now();
      let activeShiftId: string | null = null;

      // Cash Drawer Shift Guard
      if (settlePaymentMode === 'CASH') {
        const activeShift = await db.getFirstAsync<{ id: string; expected_cash: number }>(
          "SELECT id, expected_cash FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1"
        );
        if (!activeShift) {
          Alert.alert(
            'Active Cash Shift Required',
            'Cannot disburse cash settlement without an open cash register shift. Please open a shift first or choose Bank/UPI.'
          );
          return;
        }
        activeShiftId = activeShift.id;
      }

      const ledgerId = generateUUID();
      const payoutTag = settlePaymentMode === 'CASH' ? '[Cash Till Payout]' : `[${settlePaymentMode}]`;
      const notes = `Salary Settlement for ${selectedStaff.name} - ${monthName} ${payoutTag}`;

      await db.withTransactionAsync(async () => {
        // 1. Insert settlement entry into ledger_entries
        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, contact_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at
          ) VALUES (?, ?, null, 'SALARY', 'DEBIT', ?, null, ?, 0, ?)`,
          [ledgerId, selectedStaff.id, settlePaise, notes, now]
        );

        // 2. Decrement cash register shift if cash was disbursed
        if (settlePaymentMode === 'CASH' && activeShiftId) {
          await db.runAsync(
            'UPDATE cash_shifts SET expected_cash = MAX(0, expected_cash - ?) WHERE id = ?',
            [settlePaise, activeShiftId]
          );
        }
      });

      setSettleModalVisible(false);
      setSettleAmountInput('');
      await loadStaffData();
      Alert.alert(
        'Salary Settled ✅',
        `₹${settleRupees.toFixed(2)} wage settlement disbursed to ${selectedStaff.name} for ${monthName}.`
      );
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to settle salary.');
    }
  };

  const formatRupees = (paise: number) =>
    `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconifyIcon name="lucide:user" size={24} color={colors.text} />
          <Text style={[styles.title, { color: colors.text }]}>Staff & Payroll</Text>
        </View>
        <Button
          title="+ Add Staff"
          variant="primary"
          size="sm"
          onPress={handleOpenNewStaffModal}
        />
      </View>

      {/* 1. Interactive Attendance Date Stepper */}
      <Card
        style={[
          styles.dateStepperCard,
          { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1.5 },
        ]}
      >
        <View style={styles.stepperTopRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <IconifyIcon name="lucide:calendar" size={18} color={colors.text} />
            <Text style={[styles.stepperTitle, { color: colors.text }]}>
              Roster: <Text style={{ fontWeight: '900', fontFamily: 'monospace' }}>{selectedDate}</Text>
            </Text>
          </View>
          {selectedDate !== todayIso && (
            <TouchableOpacity style={styles.snapTodayBtn} onPress={handleSnapToToday}>
              <Text style={[styles.snapTodayText, { color: colors.primary }]}>Snap to Today</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.stepperControls}>
          <TouchableOpacity
            style={[styles.stepperBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={handlePrevDate}
          >
            <IconifyIcon name="lucide:arrow-left" size={16} color={colors.text} />
            <Text style={[styles.stepperBtnText, { color: colors.text }]}>Prev Day</Text>
          </TouchableOpacity>

          <View style={[styles.stepperDisplay, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.stepperDisplayText, { color: colors.text }]}>
              {new Date(selectedDate).toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              })}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.stepperBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: selectedDate === todayIso ? 0.4 : 1,
              },
            ]}
            disabled={selectedDate === todayIso}
            onPress={handleNextDate}
          >
            <Text style={[styles.stepperBtnText, { color: colors.text }]}>Next Day</Text>
            <IconifyIcon name="lucide:arrow-right" size={16} color={colors.text} />
          </TouchableOpacity>
        </View>
      </Card>

      {/* 2. Staff Roster Cards with Pro-Rated Wages */}
      <View style={styles.rosterList}>
        {staffList.length === 0 ? (
          <Card style={[styles.emptyCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              No active staff found. Tap "+ Add Staff" to enroll employees into the roster.
            </Text>
          </Card>
        ) : (
          staffList.map((member) => {
            return (
              <Card
                key={member.id}
                style={[
                  styles.staffCard,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    borderWidth: 1.5,
                  },
                ]}
              >
                {/* Staff Header with Role & Edit Action */}
                <View style={styles.staffCardTop}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.staffName, { color: colors.text }]}>{member.name}</Text>
                    <Text style={[styles.staffRole, { color: colors.textSecondary }]}>
                      {member.role} • {member.phone}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Badge
                      label={
                        member.salary_type === 'MONTHLY'
                          ? `₹${(member.base_salary / 100).toLocaleString('en-IN')}/mo`
                          : `₹${(member.base_salary / 100).toLocaleString('en-IN')}/day`
                      }
                      variant="neutral"
                    />
                    <TouchableOpacity
                      style={[styles.editIconBtn, { borderColor: colors.border }]}
                      onPress={() => handleOpenEditStaffModal(member)}
                    >
                      <IconifyIcon name="lucide:edit-3" size={14} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Statutory Pro-Rated Wage Breakdown Metrics */}
                <View style={[styles.statsBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <View style={styles.statsRow}>
                    <View style={styles.statCol}>
                      <Text style={[styles.statColLabel, { color: colors.textSecondary }]}>
                        {monthName.slice(0, 3).toUpperCase()} ATTENDANCE
                      </Text>
                      <Text style={[styles.statColVal, { color: colors.text }]}>
                        {member.effectiveDays.toFixed(1)}d{' '}
                        <Text style={{ fontSize: 10, color: colors.textTertiary }}>
                          (P:{member.fullDays} H:{member.halfDays} A:{member.absentDays})
                        </Text>
                      </Text>
                    </View>

                    <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

                    <View style={styles.statCol}>
                      <Text style={[styles.statColLabel, { color: colors.textSecondary }]}>ACCRUED WAGES</Text>
                      <Text style={[styles.statColVal, { color: colors.text }]}>
                        {formatRupees(member.accruedWagesPaise)}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.statsDividerHorizontal, { backgroundColor: colors.border }]} />

                  <View style={styles.statsRow}>
                    <View style={styles.statCol}>
                      <Text style={[styles.statColLabel, { color: colors.textSecondary }]}>MONTH ADVANCES</Text>
                      <Text
                        style={[
                          styles.statColVal,
                          { color: member.totalAdvancesPaise > 0 ? colors.text : colors.textSecondary },
                        ]}
                      >
                        -{formatRupees(member.totalAdvancesPaise)}
                      </Text>
                    </View>

                    <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

                    <View style={styles.statCol}>
                      <Text style={[styles.statColLabel, { color: colors.textSecondary }]}>NET BALANCE DUE</Text>
                      <Text
                        style={[
                          styles.statColVal,
                          {
                            color: member.netPayablePaise > 0 ? '#10B981' : colors.text,
                            fontWeight: '900',
                          },
                        ]}
                      >
                        {formatRupees(Math.max(0, member.netPayablePaise))}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Attendance Marking Buttons (High-Contrast Monochromatic) */}
                <View style={styles.actionSection}>
                  <Text style={[styles.attendanceSectionLabel, { color: colors.textSecondary }]}>
                    Status for {selectedDate}:
                  </Text>

                  <View style={styles.attendanceButtons}>
                    {/* PRESENT BUTTON */}
                    <TouchableOpacity
                      style={[
                        styles.attBtn,
                        member.selectedDateStatus === 'PRESENT'
                          ? {
                              backgroundColor: isDarkMode ? '#14291E' : '#ECFDF5',
                              borderColor: '#10B981',
                              borderWidth: 1.5,
                            }
                          : { borderColor: colors.border, backgroundColor: 'transparent' },
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleMarkAttendance(member.id, 'PRESENT')}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {member.selectedDateStatus === 'PRESENT' && (
                          <View style={[styles.attDot, { backgroundColor: '#10B981' }]} />
                        )}
                        <Text
                          style={[
                            styles.attBtnText,
                            {
                              color: member.selectedDateStatus === 'PRESENT' ? '#10B981' : colors.textSecondary,
                              fontWeight: member.selectedDateStatus === 'PRESENT' ? '900' : '600',
                            },
                          ]}
                        >
                          {t.payroll.present}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {/* HALF DAY BUTTON */}
                    <TouchableOpacity
                      style={[
                        styles.attBtn,
                        member.selectedDateStatus === 'HALF_DAY'
                          ? {
                              backgroundColor: isDarkMode ? '#2D2314' : '#FFFBEB',
                              borderColor: '#F59E0B',
                              borderWidth: 1.5,
                            }
                          : { borderColor: colors.border, backgroundColor: 'transparent' },
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleMarkAttendance(member.id, 'HALF_DAY')}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {member.selectedDateStatus === 'HALF_DAY' && (
                          <View style={[styles.attDot, { backgroundColor: '#F59E0B' }]} />
                        )}
                        <Text
                          style={[
                            styles.attBtnText,
                            {
                              color: member.selectedDateStatus === 'HALF_DAY' ? '#F59E0B' : colors.textSecondary,
                              fontWeight: member.selectedDateStatus === 'HALF_DAY' ? '900' : '600',
                            },
                          ]}
                        >
                          {t.payroll.halfDay}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {/* ABSENT BUTTON */}
                    <TouchableOpacity
                      style={[
                        styles.attBtn,
                        member.selectedDateStatus === 'ABSENT'
                          ? {
                              backgroundColor: isDarkMode ? '#2D1418' : '#FEF2F2',
                              borderColor: '#EF4444',
                              borderWidth: 1.5,
                            }
                          : { borderColor: colors.border, backgroundColor: 'transparent' },
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleMarkAttendance(member.id, 'ABSENT')}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {member.selectedDateStatus === 'ABSENT' && (
                          <View style={[styles.attDot, { backgroundColor: '#EF4444' }]} />
                        )}
                        <Text
                          style={[
                            styles.attBtnText,
                            {
                              color: member.selectedDateStatus === 'ABSENT' ? '#EF4444' : colors.textSecondary,
                              fontWeight: member.selectedDateStatus === 'ABSENT' ? '900' : '600',
                            },
                          ]}
                        >
                          {t.payroll.absent}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Financial Action Buttons (Pay Advance & Settle Salary) */}
                <View style={[styles.cardActionRow, { borderTopColor: colors.border }]}>
                  <TouchableOpacity
                    style={[styles.outlineBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
                    onPress={() => handleOpenAdvanceModal(member)}
                  >
                    <IconifyIcon name="lucide:arrow-up-circle" size={14} color={colors.text} />
                    <Text style={[styles.outlineBtnText, { color: colors.text }]}>{t.payroll?.payAdvance || "Advance Kharcha"}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.settleBtn,
                      {
                        backgroundColor: isDarkMode ? '#FAFAFA' : '#09090B',
                        borderColor: isDarkMode ? '#FAFAFA' : '#09090B',
                      },
                    ]}
                    onPress={() => handleOpenSettleModal(member)}
                  >
                    <IconifyIcon
                      name="lucide:check-circle"
                      size={14}
                      color={isDarkMode ? '#09090B' : '#FAFAFA'}
                    />
                    <Text
                      style={[
                        styles.settleBtnText,
                        { color: isDarkMode ? '#09090B' : '#FAFAFA' },
                      ]}
                    >
                      {t.payroll?.settleSalary || "Tankhwah Hisab"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </Card>
            );
          })
        )}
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
                salaryType === t && { backgroundColor: isDarkMode ? '#FAFAFA' : '#09090B' },
                { borderColor: colors.border },
              ]}
              onPress={() => setSalaryType(t)}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: salaryType === t ? (isDarkMode ? '#09090B' : '#FAFAFA') : colors.text,
                }}
              >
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
          onPress={handleSaveStaff}
        />
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        visible={editStaffModalVisible}
        title="Edit Staff Member"
        onClose={() => setEditStaffModalVisible(false)}
      >
        <Input
          label="Full Name *"
          value={name}
          onChangeText={setName}
          placeholder="Staff Name"
        />
        <Input
          label="Phone Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="+91 00000 00000"
        />
        <Input
          label="Role / Designation"
          value={role}
          onChangeText={setRole}
          placeholder="Designation"
        />

        <Text style={[styles.formLabel, { color: colors.text }]}>Salary / Wage Type</Text>
        <View style={styles.typeRow}>
          {(['DAILY', 'MONTHLY'] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[
                styles.typeChip,
                salaryType === t && { backgroundColor: isDarkMode ? '#FAFAFA' : '#09090B' },
                { borderColor: colors.border },
              ]}
              onPress={() => setSalaryType(t)}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: salaryType === t ? (isDarkMode ? '#09090B' : '#FAFAFA') : colors.text,
                }}
              >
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
          title="Save Changes"
          variant="primary"
          style={{ marginTop: 16 }}
          onPress={handleSaveStaff}
        />

        {selectedStaff && (
          <Button
            title="Deactivate Staff Member"
            variant="outline"
            style={{ marginTop: 10, borderColor: colors.danger }}
            onPress={() => {
              setEditStaffModalVisible(false);
              handleDeactivateStaff(selectedStaff);
            }}
          />
        )}
      </Modal>

      {/* Pay Salary Advance Modal (Till Guarded) */}
      <Modal
        visible={advanceModalVisible}
        title={`Pay Advance: ${selectedStaff?.name || ''}`}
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
          placeholder="e.g. Festival advance / personal emergency"
        />

        {/* Deduct from till toggle */}
        <TouchableOpacity
          style={[styles.toggleRow, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}
          onPress={() => setDeductFromTill(!deductFromTill)}
        >
          <IconifyIcon
            name={deductFromTill ? 'lucide:check-square' : 'lucide:square'}
            size={18}
            color={colors.text}
          />
          <Text style={[styles.toggleText, { color: colors.text }]}>
            Deduct cash directly from active till register
          </Text>
        </TouchableOpacity>

        <Button
          title="Disburse Advance"
          variant="primary"
          style={{ marginTop: 16 }}
          onPress={handleDisburseAdvance}
        />
      </Modal>

      {/* Settle Salary Modal (Month Balance Settlement) */}
      <Modal
        visible={settleModalVisible}
        title={`Settle Salary: ${selectedStaff?.name || ''}`}
        onClose={() => setSettleModalVisible(false)}
      >
        <View style={[styles.settleSummaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.settleSummaryRow}>
            <Text style={[styles.settleSummaryLabel, { color: colors.textSecondary }]}>Month:</Text>
            <Text style={[styles.settleSummaryVal, { color: colors.text }]}>{monthName}</Text>
          </View>
          <View style={styles.settleSummaryRow}>
            <Text style={[styles.settleSummaryLabel, { color: colors.textSecondary }]}>Accrued Wages:</Text>
            <Text style={[styles.settleSummaryVal, { color: colors.text }]}>
              {selectedStaff ? formatRupees(selectedStaff.accruedWagesPaise) : '₹0.00'}
            </Text>
          </View>
          <View style={styles.settleSummaryRow}>
            <Text style={[styles.settleSummaryLabel, { color: colors.textSecondary }]}>Advances Deducted:</Text>
            <Text style={[styles.settleSummaryVal, { color: colors.textSecondary }]}>
              -{selectedStaff ? formatRupees(selectedStaff.totalAdvancesPaise) : '₹0.00'}
            </Text>
          </View>
          <View style={[styles.settleSummaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.settleSummaryRow}>
            <Text style={[styles.settleSummaryLabel, { color: colors.text, fontWeight: '800' }]}>
              Net Balance Due:
            </Text>
            <Text style={[styles.settleSummaryVal, { color: '#10B981', fontWeight: '900', fontSize: 16 }]}>
              {selectedStaff ? formatRupees(Math.max(0, selectedStaff.netPayablePaise)) : '₹0.00'}
            </Text>
          </View>
        </View>

        <Input
          label="Settlement Amount to Disburse (₹) *"
          value={settleAmountInput}
          onChangeText={setSettleAmountInput}
          keyboardType="numeric"
          placeholder="Enter settlement amount"
        />

        <Text style={[styles.formLabel, { color: colors.text }]}>Disbursement Channel</Text>
        <View style={styles.typeRow}>
          {(['CASH', 'UPI', 'BANK'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              style={[
                styles.typeChip,
                settlePaymentMode === m && { backgroundColor: isDarkMode ? '#FAFAFA' : '#09090B' },
                { borderColor: colors.border },
              ]}
              onPress={() => setSettlePaymentMode(m)}
            >
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '700',
                  color: settlePaymentMode === m ? (isDarkMode ? '#09090B' : '#FAFAFA') : colors.text,
                }}
              >
                {m === 'CASH' ? 'Cash Till' : m === 'UPI' ? 'Store UPI' : 'Bank Transfer'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title="Confirm Salary Settlement"
          variant="primary"
          style={{ marginTop: 16 }}
          onPress={handleDisburseSettlement}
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
    gap: 14,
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
  dateStepperCard: {
    padding: 12,
    borderRadius: 14,
    gap: 10,
  },
  stepperTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepperTitle: {
    fontSize: 13,
  },
  snapTodayBtn: {
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  snapTodayText: {
    fontSize: 11,
    fontWeight: '700',
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  stepperBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  stepperDisplay: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  stepperDisplayText: {
    fontSize: 12.5,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  rosterList: {
    gap: 12,
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
  },
  emptyText: {
    fontSize: 12.5,
    textAlign: 'center',
  },
  staffCard: {
    padding: 14,
    borderRadius: 14,
    gap: 10,
  },
  staffCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  staffName: {
    fontSize: 15,
    fontWeight: '800',
  },
  staffRole: {
    fontSize: 11.5,
  },
  editIconBtn: {
    padding: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  statsBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    gap: 2,
  },
  statColLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  statColVal: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  statDivider: {
    width: 1,
    height: 24,
    marginHorizontal: 8,
  },
  statsDividerHorizontal: {
    height: 1,
    width: '100%',
  },
  actionSection: {
    gap: 6,
  },
  attendanceSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  attendanceButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  attBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  attBtnText: {
    fontSize: 11.5,
  },
  cardActionRow: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  outlineBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  settleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  settleBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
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
    marginBottom: 10,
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
  settleSummaryCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
    gap: 4,
  },
  settleSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  settleSummaryLabel: {
    fontSize: 12,
  },
  settleSummaryVal: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  settleSummaryDivider: {
    height: 1,
    marginVertical: 4,
  },
});
