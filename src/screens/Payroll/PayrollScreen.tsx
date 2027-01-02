import { ScrollView, View } from 'react-native';
import { AttendanceMonth } from '../../components/AttendanceMonth';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconifyIcon } from '../../components/ui/IconifyIcon';
import { LoadArea } from '../../components/ui/LoadArea';
import { Skeleton } from '../../components/ui/Skeleton';
import { HeroCard } from '../../components/ui/HeroCard';
import { Tabs } from '../../components/ui/Tabs';
import { Text } from '../../components/ui/Text';
import { useAppStore } from '../../lib/store';
import { tourRef, tourScrollRef } from '../../lib/tourTargets';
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
import { typed, useFields } from '../../stores/useFields';

/** Staff attendance, wages and salary payments */
export function PayrollScreen() {
  const { t } = useAppStore('t');
  const { s, colors } = useStyles();

  const [{ activeView }, { activeView: setActiveView }] = useFields(() => ({
    activeView: typed<'attendance' | 'payroll'>('attendance'),
  }));
  const staffRoster = useStaffRoster();
  const staffForm = useStaffForm(staffRoster);
  const salaryPayments = useSalaryPayments(staffRoster);
  const { staffList, status, loadStaffData, selectedDate, setSelectedDate, unmarkedCount, handleMarkAllPresent } =
    staffRoster;
  const { handleOpenNewStaffModal } = staffForm;

  return (
    <ScrollView
      ref={tourScrollRef('staff.scroll')}
      style={[styles.container, s.fillCanvas]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <HeroCard
        picture="staff"
        title={t.navigation.staff}
        subtitle={t.hero.staff}
        action={
          <Button
            ref={tourRef('staff.add')}
            title="+ Add Staff"
            variant="primary"
            size="sm"
            onPress={handleOpenNewStaffModal}
          />
        }
      >
        <Tabs
          ref={tourRef('staff.tabs')}
          options={[
            { value: 'attendance', label: 'Attendance', icon: 'lucide:check-square' },
            { value: 'payroll', label: 'Salary and Calendar', icon: 'lucide:wallet' },
          ]}
          value={activeView}
          onChange={setActiveView}
        />
      </HeroCard>

      {activeView === 'attendance' && (
        /* 1. Interactive Attendance Date Stepper */
        <DateStepperCard staffRoster={staffRoster} />
      )}

      {/* 2. Staff Roster Cards */}
      <LoadArea state={status} skeleton={<Skeleton avatar cards={3} />} onRetry={loadStaffData} style={s.gap14}>
        {activeView === 'attendance' && staffList.length > 1 && unmarkedCount > 0 && (
          <Button
            title={unmarkedCount === staffList.length ? 'Mark All Present' : `Mark the Other ${unmarkedCount} Present`}
            icon={<IconifyIcon name="lucide:check" size={15} color={colors.text} />}
            variant="outline"
            onPress={handleMarkAllPresent}
          />
        )}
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
      </LoadArea>

      {/* Add / Edit Staff Modal */}
      <StaffFormModal staffForm={staffForm} />

      {/* Pay Salary Advance Modal (Till Guarded) */}
      <AdvanceModal salaryPayments={salaryPayments} />

      {/* Settle Salary Modal (Month Balance Settlement) */}
      <SettleSalaryModal staffRoster={staffRoster} salaryPayments={salaryPayments} />
    </ScrollView>
  );
}
