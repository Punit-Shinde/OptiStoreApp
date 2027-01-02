import { View, TouchableOpacity } from 'react-native';
import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { HIT_SLOP } from '../../../styles/global';
import { payrollStyles as styles } from '../../../styles/screens/payroll';
import { useStyles } from '../../../styles/useStyles';
import type { StaffWithAttendance } from '../../../lib/staffData';
import type { StaffRoster } from '../hooks/useStaffRoster';
import type { StaffForm } from '../hooks/useStaffForm';
import type { SalaryPayments } from '../hooks/useSalaryPayments';
import { AttendanceButtons } from './AttendanceButtons';
import { WageSummary } from './WageSummary';

interface StaffCardProps {
  staffRoster: StaffRoster;
  staffForm: StaffForm;
  salaryPayments: SalaryPayments;
  activeView: 'attendance' | 'payroll';
  member: StaffWithAttendance;
}

/** One staff member: attendance buttons, or wages and payment buttons */
export function StaffCard({ staffRoster, staffForm, salaryPayments, activeView, member }: StaffCardProps) {
  const { colors, t } = useAppStore('colors', 't');
  const { s } = useStyles();
  const { handleOpenEditStaffModal } = staffForm;
  const { handleOpenAdvanceModal, handleOpenSettleModal } = salaryPayments;

  return (
    <Card style={[styles.staffCard, s.fillCard]}>
      <View style={styles.staffCardTop}>
        <View style={[s.avatarCircle, s.mr10]}>
          <Text style={s.avatarText}>{(member.name || 'S').slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={[s.fill, s.gap2]}>
          <Text asIs style={[styles.staffName, s.text]}>
            {member.name}
          </Text>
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
            accessibilityRole="button"
          >
            <IconifyIcon name="lucide:edit-3" size={15} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {activeView === 'attendance' ? (
        /* Daily Attendance Marking (Clean, fast check-in) */
        <AttendanceButtons staffRoster={staffRoster} member={member} />
      ) : (
        /* Monthly Wages & Financial Settlement View */
        <>
          <WageSummary staffRoster={staffRoster} member={member} />

          <View style={[styles.cardActionRow, s.lineTop]}>
            <TouchableOpacity
              style={[styles.outlineBtn, s.line, s.fillSurface]}
              onPress={() => handleOpenAdvanceModal(member)}
              accessibilityRole="button"
            >
              <IconifyIcon name="lucide:arrow-up-circle" size={14} color={colors.text} />
              <Text style={[styles.outlineBtnText, s.text]}>{t.payroll.payAdvance}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.settleBtn, s.fillPrimary, s.linePrimary]}
              onPress={() => handleOpenSettleModal(member)}
              accessibilityRole="button"
            >
              <IconifyIcon name="lucide:check-circle" size={14} color={colors.onPrimary} />
              <Text style={[styles.settleBtnText, s.textOnPrimary]}>{t.payroll.settleSalary}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </Card>
  );
}
