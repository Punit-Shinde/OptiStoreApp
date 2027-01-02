import { View, TouchableOpacity } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { payrollStyles as styles } from '../../../styles/screens/payroll';
import { useStyles } from '../../../styles/useStyles';
import type { StaffWithAttendance } from '../../../lib/staffData';
import type { StaffRoster } from '../hooks/useStaffRoster';

interface AttendanceButtonsProps {
  staffRoster: StaffRoster;
  member: StaffWithAttendance;
}

/** Present, half day or absent for the chosen date */
export function AttendanceButtons({ staffRoster, member }: AttendanceButtonsProps) {
  const { colors, t } = useAppStore('colors', 't');
  const { s } = useStyles();
  const { handleMarkAttendance } = staffRoster;

  const choices = [
    {
      status: 'PRESENT',
      label: t.payroll.present,
      icon: 'lucide:check',
      color: colors.success,
      box: [s.softSuccess, s.lineSuccess],
      text: s.textSuccess,
    },
    {
      status: 'HALF_DAY',
      label: t.payroll.halfDay,
      icon: 'lucide:clock',
      color: colors.warning,
      box: [s.softWarning, s.lineWarning],
      text: s.textWarning,
    },
    {
      status: 'ABSENT',
      label: t.payroll.absent,
      icon: 'lucide:x',
      color: colors.danger,
      box: [s.softDanger, s.lineDanger],
      text: s.textDanger,
    },
  ] as const;

  return (
    <View style={styles.actionSection}>
      <View style={styles.attendanceButtons}>
        {choices.map((choice) => {
          const selected = member.selectedDateStatus === choice.status;
          return (
            <TouchableOpacity
              key={choice.status}
              style={[styles.attBtn, selected ? [choice.box, s.border1_5] : [s.lineStrong, s.fillSurface]]}
              activeOpacity={0.7}
              onPress={() => handleMarkAttendance(member.id, choice.status)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${member.name}: ${choice.label}`}
            >
              <View style={[s.row, s.gap4]}>
                <IconifyIcon name={choice.icon} size={14} color={selected ? choice.color : colors.textSecondary} />
                <Text style={[styles.attBtnText, selected ? [choice.text, s.weight800] : [s.text, s.weight600]]}>
                  {choice.label}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
