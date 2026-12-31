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
  const { colors, t } = useAppStore();
  const { s } = useStyles();
  const { handleMarkAttendance } = staffRoster;

  return (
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
  );
}
