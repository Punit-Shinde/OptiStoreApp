import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { AttendanceMonth } from '../../components/AttendanceMonth';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconifyIcon } from '../../components/ui/IconifyIcon';
import { Tabs } from '../../components/ui/Tabs';
import { Text } from '../../components/ui/Text';
import { useAppStore } from '../../lib/store';
import { payrollStyles as styles } from '../../styles/screens/payroll';
import { useStyles } from '../../styles/useStyles';
import { DateStepperCard } from './components/DateStepperCard';
import { StaffCard } from './components/StaffCard';
import { StaffFormModal } from './components/StaffFormModal';
import { AdvanceModal } from './components/AdvanceModal';
import { SettleSalaryModal } from './components/SettleSalaryModal';
import { useStaffRoster } from './hooks/useStaffRoster';
import { useStaffForm } from './hooks/useStaffForm';
import { useSalaryPayments } from './hooks/useSalaryPayments';

/** Staff attendance, wages and salary payments */
export function PayrollScreen() {
  const { colors } = useAppStore();
  const { s } = useStyles();

  const [activeView, setActiveView] = useState<'attendance' | 'payroll'>('attendance');
  const staffRoster = useStaffRoster();
  const staffForm = useStaffForm(staffRoster);
  const salaryPayments = useSalaryPayments(staffRoster);
  const { staffList, selectedDate, setSelectedDate } = staffRoster;
  const { handleOpenNewStaffModal } = staffForm;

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
        <Button title="+ Add Staff" variant="primary" size="sm" onPress={handleOpenNewStaffModal} />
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
        <DateStepperCard staffRoster={staffRoster} />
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
            <StaffCard
              key={member.id}
              staffRoster={staffRoster}
              staffForm={staffForm}
              salaryPayments={salaryPayments}
              activeView={activeView}
              member={member}
            />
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

      {/* Add / Edit Staff Modal */}
      <StaffFormModal staffForm={staffForm} />

      {/* Pay Salary Advance Modal (Till Guarded) */}
      <AdvanceModal salaryPayments={salaryPayments} />

      {/* Settle Salary Modal (Month Balance Settlement) */}
      <SettleSalaryModal staffRoster={staffRoster} salaryPayments={salaryPayments} />
    </ScrollView>
  );
}
