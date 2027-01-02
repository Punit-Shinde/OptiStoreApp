import { View, TouchableOpacity } from 'react-native';
import { Card } from '../../../components/ui/Card';
import { DateField } from '../../../components/ui/DateField';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { tourRef } from '../../../lib/tourTargets';
import { HIT_SLOP } from '../../../styles/global';
import { payrollStyles as styles } from '../../../styles/screens/payroll';
import { useStyles } from '../../../styles/useStyles';

import type { StaffRoster } from '../hooks/useStaffRoster';

interface DateStepperCardProps {
  staffRoster: StaffRoster;
}

/** Moves the attendance date by a day, or picks one */
export function DateStepperCard({ staffRoster }: DateStepperCardProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { handlePrevDate, selectedDate, todayIso, handleNextDate, setSelectedDate, handleSnapToToday } = staffRoster;

  return (
    <Card ref={tourRef('staff.date')} style={[styles.dateStepperCard, s.fillCard]}>
      <View style={styles.stepperTopRow}>
        <View style={[s.row, s.gap6, s.fill]}>
          <TouchableOpacity
            style={s.dayStepperButton}
            onPress={handlePrevDate}
            accessibilityRole="button"
            accessibilityLabel="Previous day"
          >
            <IconifyIcon name="lucide:arrow-left" size={18} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.stepperTitle, s.text, s.weight700, s.fill, s.textCentre]} numberOfLines={1}>
            {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })}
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
        <TouchableOpacity
          style={styles.snapTodayBtn}
          hitSlop={HIT_SLOP}
          onPress={handleSnapToToday}
          accessibilityRole="button"
        >
          <Text style={[styles.snapTodayText, s.textPrimary, s.textCentre]}>Go to Today</Text>
        </TouchableOpacity>
      )}
    </Card>
  );
}
