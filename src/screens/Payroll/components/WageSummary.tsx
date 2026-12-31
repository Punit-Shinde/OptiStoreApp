import { View } from 'react-native';
import { Text } from '../../../components/ui/Text';
import { formatPaise } from '../../../lib/utils';
import { payrollStyles as styles } from '../../../styles/screens/payroll';
import { useStyles } from '../../../styles/useStyles';
import type { StaffWithAttendance } from '../../../lib/staffData';
import type { StaffRoster } from '../hooks/useStaffRoster';

interface WageSummaryProps {
  staffRoster: StaffRoster;
  member: StaffWithAttendance;
}

/** Days worked, wages earned, paid and due this month */
export function WageSummary({ staffRoster, member }: WageSummaryProps) {
  const { s } = useStyles();
  const { monthName } = staffRoster;

  return (
    <View style={[styles.statsBox, s.fillElevated]}>
      <View style={styles.statsRow}>
        <View style={styles.statCol}>
          <Text style={[styles.statColLabel, s.textMuted]}>{monthName.slice(0, 3).toUpperCase()} DAYS</Text>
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
          <Text style={[styles.statColVal, s.text]}>{formatPaise(member.accruedWagesPaise)}</Text>
        </View>
      </View>

      <View style={[styles.statsDividerHorizontal, s.fillBorder]} />

      <View style={styles.statsRow}>
        <View style={styles.statCol}>
          <Text style={[styles.statColLabel, s.textMuted]}>ADVANCES</Text>
          <Text style={[styles.statColVal, member.totalAdvancesPaise > 0 ? s.text : s.textMuted]}>
            -{formatPaise(member.totalAdvancesPaise)}
          </Text>
        </View>

        <View style={[styles.statDivider, s.fillBorder]} />

        <View style={styles.statCol}>
          <Text style={[styles.statColLabel, s.textMuted]}>NET DUE</Text>
          <Text style={[styles.statColVal, member.netPayablePaise > 0 ? s.textSuccess : s.text, s.weight800]}>
            {formatPaise(Math.max(0, member.netPayablePaise))}
          </Text>
        </View>
      </View>
    </View>
  );
}
