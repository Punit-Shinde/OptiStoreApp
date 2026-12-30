import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { Text } from '../components/ui/Text';
import { useFieldErrors } from '../lib/useFieldErrors';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { DateField } from '../components/ui/DateField';
import { Tabs } from '../components/ui/Tabs';
import { AttendanceMonth } from '../components/AttendanceMonth';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { HIT_SLOP } from '../styles/global';
import { localDateString } from '../lib/utils';
import { getDatabase, generateUUID, type StaffRow } from '../lib/db';
import { useStyles } from '../styles/useStyles';
import { payrollStyles as styles } from '../styles/screens';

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
  const { colors, featureFlags, t } = useAppStore();
  const { s } = useStyles();

  const todayIso = useMemo(() => localDateString(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [activeView, setActiveView] = useState<'attendance' | 'payroll'>('attendance');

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
    const d = new Date(`${selectedDate}T00:00:00`);
    d.setDate(d.getDate() - 1);
    setSelectedDate(localDateString(d));
  };

  const handleNextDate = () => {
    const d = new Date(`${selectedDate}T00:00:00`);
    d.setDate(d.getDate() + 1);
    const nextIso = localDateString(d);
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
        staff_id: string | null;
        amount: number;
      }>(
        `SELECT staff_id, amount 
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
          .filter((a) => a.staff_id === s.id)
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

  const { fail, field } = useFieldErrors(
    newStaffModalVisible,
    editStaffModalVisible,
    advanceModalVisible,
    settleModalVisible
  );

  const handleSaveStaff = async () => {
    if (!name.trim()) {
      return fail('name', 'Enter the staff name.');
    }
    const wageNum = parseFloat(baseSalaryInput) || 0;
    if (wageNum <= 0) {
      return fail('salary', 'Enter an amount above 0.');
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
      return fail('advance', 'Enter an amount above 0.');
    }

    try {
      const db = await getDatabase();
      const advancePaise = Math.round(advanceRupees * 100);
      const now = Date.now();
      let activeShiftId: string | null = null;

      // Cash Drawer Shift Guard
      if (deductFromTill && featureFlags.enableCashRegister) {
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
        // 1. Insert salary advance into ledger_entries
        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, staff_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at, payment_mode
          ) VALUES (?, ?, null, 'SALARY', 'DEBIT', ?, null, ?, 0, ?, ?)`,
          [
            ledgerId,
            selectedStaff.id,
            advancePaise,
            `Salary Advance to ${selectedStaff.name} ${payoutTag}${advanceReason ? ` - ${advanceReason}` : ''}`,
            now,
            deductFromTill ? 'CASH' : 'BANK',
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
      return fail('settle', 'Enter an amount above 0.');
    }

    try {
      const db = await getDatabase();
      const settlePaise = Math.round(settleRupees * 100);
      const now = Date.now();
      let activeShiftId: string | null = null;

      // Cash Drawer Shift Guard
      if (settlePaymentMode === 'CASH' && featureFlags.enableCashRegister) {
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
            id, staff_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at, payment_mode
          ) VALUES (?, ?, null, 'SALARY', 'DEBIT', ?, null, ?, 0, ?, ?)`,
          [ledgerId, selectedStaff.id, settlePaise, notes, now, settlePaymentMode]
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
      style={[styles.container, s.fillCanvas]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={[s.row, s.gap8]}>
          <IconifyIcon name="lucide:user" size={24} color={colors.text} />
          <Text style={[styles.title, s.text]}>Staff &amp; Payroll</Text>
        </View>
        <Button
          title="+ Add Staff"
          variant="primary"
          size="sm"
          onPress={handleOpenNewStaffModal}
        />
      </View>

      <Tabs
        options={[
          { value: 'attendance', label: 'Daily Attendance', icon: 'lucide:check-square' },
          { value: 'payroll', label: 'Wages & Calendar', icon: 'lucide:wallet' },
        ]}
        value={activeView}
        onChange={setActiveView}
      />

      {activeView === 'attendance' && (
        /* 1. Interactive Attendance Date Stepper */
        <Card style={[styles.dateStepperCard, s.fillCard]}>
          <View style={styles.stepperTopRow}>
            <View style={[s.row, s.gap6, s.fill]}>
              <TouchableOpacity style={s.dayStepperButton} onPress={handlePrevDate} accessibilityRole="button" accessibilityLabel="Previous day">
                <IconifyIcon name="lucide:arrow-left" size={18} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.stepperTitle, s.text, s.weight700, s.fill, s.textCentre]} numberOfLines={1}>
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
              </Text>
              <TouchableOpacity
                style={[s.dayStepperButton, selectedDate === todayIso && s.dimmed]}
                disabled={selectedDate === todayIso}
                onPress={handleNextDate}
                accessibilityRole="button"
                accessibilityLabel="Next day"
              >
                <IconifyIcon name="lucide:arrow-right" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          <DateField
            label="Pick Date"
            value={selectedDate}
            max={todayIso}
            onChangeText={(iso) => iso && setSelectedDate(iso)}
            containerStyle={s.mb0}
          />
          {selectedDate !== todayIso && (
            <TouchableOpacity style={styles.snapTodayBtn} hitSlop={HIT_SLOP} onPress={handleSnapToToday}>
              <Text style={[styles.snapTodayText, s.textPrimary, s.textCentre]}>Jump to Today</Text>
            </TouchableOpacity>
          )}
        </Card>
      )}

      {/* 2. Staff Roster Cards */}
      <View style={styles.rosterList}>
        {staffList.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={[styles.emptyText, s.textMuted]}>
              No staff yet. Tap &quot;+ Add Staff&quot; to add the first one.
            </Text>
          </Card>
        ) : (
          staffList.map((member) => (
            <Card key={member.id} style={[styles.staffCard, s.fillCard]}>
              <View style={styles.staffCardTop}>
                <View style={[s.avatarCircle, s.mr10]}>
                  <Text style={s.avatarText}>{(member.name || 'S').slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={[s.fill, s.gap2]}>
                  <Text style={[styles.staffName, s.text]}>{member.name}</Text>
                  <Text style={[styles.staffRole, s.textMuted]}>
                    {member.role} • {member.phone}
                  </Text>
                </View>

                <View style={[s.row, s.gap6]}>
                  <Badge
                    label={
                      member.salary_type === 'MONTHLY'
                        ? `₹${(member.base_salary / 100).toLocaleString('en-IN')}/mo`
                        : `₹${(member.base_salary / 100).toLocaleString('en-IN')}/day`
                    }
                    variant="neutral"
                  />
                  <TouchableOpacity
                    style={[styles.editIconBtn, s.line]}
                    hitSlop={HIT_SLOP}
                    onPress={() => handleOpenEditStaffModal(member)}
                    accessibilityLabel={`Edit ${member.name}`}
                  >
                    <IconifyIcon name="lucide:edit-3" size={15} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>

              {activeView === 'attendance' ? (
                /* Daily Attendance Marking (Clean, fast check-in) */
                <View style={styles.actionSection}>
                  <View style={styles.attendanceButtons}>
                    <TouchableOpacity
                      style={[
                        styles.attBtn,
                        member.selectedDateStatus === 'PRESENT'
                          ? [s.softSuccess, s.lineSuccess, s.border1_5]
                          : [s.lineStrong, s.fillSurface],
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleMarkAttendance(member.id, 'PRESENT')}
                    >
                      <View style={[s.row, s.gap4]}>
                        <IconifyIcon
                          name="lucide:check"
                          size={14}
                          color={member.selectedDateStatus === 'PRESENT' ? colors.success : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.attBtnText,
                            member.selectedDateStatus === 'PRESENT' ? [s.textSuccess, s.weight800] : [s.text, s.weight600],
                          ]}
                        >
                          {t.payroll.present}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.attBtn,
                        member.selectedDateStatus === 'HALF_DAY'
                          ? [s.softWarning, s.lineWarning, s.border1_5]
                          : [s.lineStrong, s.fillSurface],
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleMarkAttendance(member.id, 'HALF_DAY')}
                    >
                      <View style={[s.row, s.gap4]}>
                        <IconifyIcon
                          name="lucide:clock"
                          size={14}
                          color={member.selectedDateStatus === 'HALF_DAY' ? colors.warning : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.attBtnText,
                            member.selectedDateStatus === 'HALF_DAY' ? [s.textWarning, s.weight800] : [s.text, s.weight600],
                          ]}
                        >
                          {t.payroll.halfDay}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.attBtn,
                        member.selectedDateStatus === 'ABSENT'
                          ? [s.softDanger, s.lineDanger, s.border1_5]
                          : [s.lineStrong, s.fillSurface],
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleMarkAttendance(member.id, 'ABSENT')}
                    >
                      <View style={[s.row, s.gap4]}>
                        <IconifyIcon
                          name="lucide:x"
                          size={14}
                          color={member.selectedDateStatus === 'ABSENT' ? colors.danger : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.attBtnText,
                            member.selectedDateStatus === 'ABSENT' ? [s.textDanger, s.weight800] : [s.text, s.weight600],
                          ]}
                        >
                          {t.payroll.absent}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                /* Monthly Wages & Financial Settlement View */
                <>
                  <View style={[styles.statsBox, s.fillElevated]}>
                    <View style={styles.statsRow}>
                      <View style={styles.statCol}>
                        <Text style={[styles.statColLabel, s.textMuted]}>
                          {monthName.slice(0, 3).toUpperCase()} DAYS
                        </Text>
                        <Text style={[styles.statColVal, s.text]}>
                          {member.effectiveDays.toFixed(1)}d{' '}
                          <Text style={[s.size12, s.textFaint]}>
                            (P:{member.fullDays} H:{member.halfDays} A:{member.absentDays})
                          </Text>
                        </Text>
                      </View>

                      <View style={[styles.statDivider, s.fillBorder]} />

                      <View style={styles.statCol}>
                        <Text style={[styles.statColLabel, s.textMuted]}>ACCRUED WAGES</Text>
                        <Text style={[styles.statColVal, s.text]}>
                          {formatRupees(member.accruedWagesPaise)}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.statsDividerHorizontal, s.fillBorder]} />

                    <View style={styles.statsRow}>
                      <View style={styles.statCol}>
                        <Text style={[styles.statColLabel, s.textMuted]}>ADVANCES</Text>
                        <Text style={[styles.statColVal, member.totalAdvancesPaise > 0 ? s.text : s.textMuted]}>
                          -{formatRupees(member.totalAdvancesPaise)}
                        </Text>
                      </View>

                      <View style={[styles.statDivider, s.fillBorder]} />

                      <View style={styles.statCol}>
                        <Text style={[styles.statColLabel, s.textMuted]}>NET DUE</Text>
                        <Text style={[styles.statColVal, member.netPayablePaise > 0 ? s.textSuccess : s.text, s.weight800]}>
                          {formatRupees(Math.max(0, member.netPayablePaise))}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={[styles.cardActionRow, s.lineTop]}>
                    <TouchableOpacity
                      style={[styles.outlineBtn, s.line, s.fillSurface]}
                      onPress={() => handleOpenAdvanceModal(member)}
                    >
                      <IconifyIcon name="lucide:arrow-up-circle" size={14} color={colors.text} />
                      <Text style={[styles.outlineBtnText, s.text]}>{t.payroll.payAdvance}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.settleBtn, s.fillPrimary, s.linePrimary]}
                      onPress={() => handleOpenSettleModal(member)}
                    >
                      <IconifyIcon name="lucide:check-circle" size={14} color={colors.onPrimary} />
                      <Text style={[styles.settleBtnText, s.textOnPrimary]}>{t.payroll.settleSalary}</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </Card>
          ))
        )}
      </View>

      {activeView === 'payroll' && (
        <AttendanceMonth
          staff={staffList}
          selectedDate={selectedDate}
          onSelectDate={(iso) => {
            setSelectedDate(iso);
            setActiveView('attendance');
          }}
          refreshKey={staffList}
        />
      )}

      {/* Add Staff Modal */}
      <Modal
        visible={newStaffModalVisible}
        title="Add Staff Member"
        onClose={() => setNewStaffModalVisible(false)}
      >
        <Input
          label="Full Name *"
          value={name}
          {...field('name', setName)}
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

        <Text style={[styles.formLabel, s.text]}>Salary / Wage Type</Text>
        <View style={styles.typeRow}>
          {(['DAILY', 'MONTHLY'] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[
                styles.typeChip,
                salaryType === t && s.fillSelected,
                s.line,
              ]}
              onPress={() => setSalaryType(t)}
            >
              <Text
                style={[s.size12, s.weight700, salaryType === t ? s.textSelected : s.text]}
              >
                {t === 'DAILY' ? 'Daily Wage' : 'Monthly Salary'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Input
          label={salaryType === 'DAILY' ? 'Daily Wage (₹) *' : 'Monthly Salary (₹) *'}
          value={baseSalaryInput}
          {...field('salary', setBaseSalaryInput)}
          keyboardType="numeric"
          placeholder="500"
        />

        <Button
          title="Save Staff Member"
          variant="primary"
          style={s.mt16}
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
          {...field('name', setName)}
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

        <Text style={[styles.formLabel, s.text]}>Salary / Wage Type</Text>
        <View style={styles.typeRow}>
          {(['DAILY', 'MONTHLY'] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[
                styles.typeChip,
                salaryType === t && s.fillSelected,
                s.line,
              ]}
              onPress={() => setSalaryType(t)}
            >
              <Text
                style={[s.size12, s.weight700, salaryType === t ? s.textSelected : s.text]}
              >
                {t === 'DAILY' ? 'Daily Wage' : 'Monthly Salary'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Input
          label={salaryType === 'DAILY' ? 'Daily Wage (₹) *' : 'Monthly Salary (₹) *'}
          value={baseSalaryInput}
          {...field('salary', setBaseSalaryInput)}
          keyboardType="numeric"
          placeholder="500"
        />

        <Button
          title="Save Changes"
          variant="primary"
          style={s.mt16}
          onPress={handleSaveStaff}
        />

        {selectedStaff && (
          <Button
            title="Deactivate Staff Member"
            variant="outline"
            style={[s.mt10, s.lineDanger]}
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
          {...field('advance', setAdvanceAmountInput)}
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
          style={[styles.toggleRow, s.fillElevated]}
          onPress={() => setDeductFromTill(!deductFromTill)}
        >
          <IconifyIcon
            name={deductFromTill ? 'lucide:check-square' : 'lucide:square'}
            size={18}
            color={colors.text}
          />
          <Text style={[styles.toggleText, s.text]}>
            Deduct cash directly from active till register
          </Text>
        </TouchableOpacity>

        <Button
          title="Pay Advance"
          variant="primary"
          style={s.mt16}
          onPress={handleDisburseAdvance}
        />
      </Modal>

      {/* Settle Salary Modal (Month Balance Settlement) */}
      <Modal
        visible={settleModalVisible}
        title={`Settle Salary: ${selectedStaff?.name || ''}`}
        onClose={() => setSettleModalVisible(false)}
      >
        <View style={[styles.settleSummaryCard, s.fillSurface, s.line]}>
          <View style={styles.settleSummaryRow}>
            <Text style={[styles.settleSummaryLabel, s.textMuted]}>Month:</Text>
            <Text style={[styles.settleSummaryVal, s.text]}>{monthName}</Text>
          </View>
          <View style={styles.settleSummaryRow}>
            <Text style={[styles.settleSummaryLabel, s.textMuted]}>Accrued Wages:</Text>
            <Text style={[styles.settleSummaryVal, s.text]}>
              {selectedStaff ? formatRupees(selectedStaff.accruedWagesPaise) : '₹0.00'}
            </Text>
          </View>
          <View style={styles.settleSummaryRow}>
            <Text style={[styles.settleSummaryLabel, s.textMuted]}>Advances Deducted:</Text>
            <Text style={[styles.settleSummaryVal, s.textMuted]}>
              -{selectedStaff ? formatRupees(selectedStaff.totalAdvancesPaise) : '₹0.00'}
            </Text>
          </View>
          <View style={[styles.settleSummaryDivider, s.fillBorder]} />
          <View style={styles.settleSummaryRow}>
            <Text style={[styles.settleSummaryLabel, s.text, s.weight800]}>
              Net Balance Due:
            </Text>
            <Text style={[styles.settleSummaryVal, s.textSuccess, s.weight800, s.size16]}>
              {selectedStaff ? formatRupees(Math.max(0, selectedStaff.netPayablePaise)) : '₹0.00'}
            </Text>
          </View>
        </View>

        <Input
          label="Amount to Pay (₹) *"
          value={settleAmountInput}
          {...field('settle', setSettleAmountInput)}
          keyboardType="numeric"
          placeholder="Enter settlement amount"
        />

        <Text style={[styles.formLabel, s.text]}>Paid From</Text>
        <View style={styles.typeRow}>
          {(['CASH', 'UPI', 'BANK'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              style={[
                styles.typeChip,
                settlePaymentMode === m && s.fillSelected,
                s.line,
              ]}
              onPress={() => setSettlePaymentMode(m)}
            >
              <Text
                style={[s.size12, s.weight700, settlePaymentMode === m ? s.textSelected : s.text]}
              >
                {m === 'CASH' ? 'Cash Till' : m === 'UPI' ? 'Store UPI' : 'Bank Transfer'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title="Confirm Salary Settlement"
          variant="primary"
          style={s.mt16}
          onPress={handleDisburseSettlement}
        />
      </Modal>
    </ScrollView>
  );
};
