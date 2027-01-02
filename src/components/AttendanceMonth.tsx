import React, { useCallback } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { Text } from './ui/Text';
import { Card } from './ui/Card';
import { SelectField } from './ui/SelectField';
import { getDatabase } from '../lib/db';
import { localDateString } from '../lib/utils';
import { showDate } from '../lib/dates';
import { useStyles } from '../styles/useStyles';
import { useStore } from 'zustand';
import { useOwnResource, useRead } from '../stores/useResource';
import { useFields } from '../stores/useFields';

interface Props {
  staff: { id: string; name: string }[];
  /** YYYY-MM-DD: sets the month, and is outlined */
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  /** Reloads the grid when attendance changes */
  refreshKey: unknown;
}

const LETTERS: Record<string, string> = { PRESENT: 'P', HALF_DAY: 'H', ABSENT: 'A' };
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** One staff member's month as a calendar. Tap a day to open it in the roster. */
export const AttendanceMonth: React.FC<Props> = ({ staff, selectedDate, onSelectDate, refreshKey }) => {
  const { s } = useStyles();
  const [{ staffId }, { staffId: setStaffId }] = useFields(() => ({
    staffId: '',
  }));
  const attendance = useOwnResource<Record<string, string>>();
  const marks = useStore(attendance, (state) => state.data) ?? {};
  const member = staff.find((p) => p.id === staffId) ?? staff[0];
  const month = selectedDate.slice(0, 7);
  const today = localDateString();

  const memberId = member?.id;
  const read = useCallback(async () => {
    if (!memberId) return;
    await attendance.run(async () => {
      const db = await getDatabase();
      const rows = await db.getAllAsync<{ date: string; status: string }>(
        'SELECT date, status FROM staff_attendance WHERE staff_id = ? AND date LIKE ?',
        [memberId, `${month}%`],
      );
      return Object.fromEntries(rows.map((r) => [r.date, r.status]));
    });
  }, [attendance, memberId, month]);
  useRead(read, refreshKey);

  if (!member) return null;

  const [year, monthNumber] = month.split('-').map(Number);
  const first = new Date(year, monthNumber - 1, 1);
  const days = new Date(year, monthNumber, 0).getDate();
  const box = { PRESENT: s.softSuccess, HALF_DAY: s.softWarning, ABSENT: s.softDanger } as Record<string, object>;
  const ink = { PRESENT: s.textSuccess, HALF_DAY: s.textWarning, ABSENT: s.textDanger } as Record<string, object>;

  return (
    <Card style={s.chartCard}>
      <Text style={s.chartTitle}>
        Attendance in {first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
      </Text>
      {staff.length > 1 ? (
        <SelectField
          label="Staff member"
          value={member.id}
          options={staff.map((p) => ({ value: p.id, label: p.name }))}
          onChangeText={setStaffId}
        />
      ) : (
        <Text asIs style={s.chartPoint}>
          {member.name}
        </Text>
      )}
      <View style={s.calendarGrid}>
        {WEEKDAYS.map((d) => (
          <Text key={d} style={s.calendarWeekday}>
            {d}
          </Text>
        ))}
        {Array.from({ length: first.getDay() }, (_, i) => (
          <View key={`gap${i}`} style={s.calendarCell} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const iso = `${month}-${String(i + 1).padStart(2, '0')}`;
          const status = marks[iso];
          const future = iso > today;
          return (
            <TouchableOpacity
              key={iso}
              style={s.calendarCell}
              disabled={future}
              onPress={() => onSelectDate(iso)}
              accessibilityRole="button"
              accessibilityLabel={`${showDate(iso)}: ${{ PRESENT: 'present', HALF_DAY: 'half day', ABSENT: 'absent' }[status] ?? 'not marked'}`}
            >
              <View style={[s.attendanceDay, status && box[status], iso === selectedDate && s.calendarToday]}>
                <Text style={[s.attendanceNumber, future && s.calendarBlocked]}>{i + 1}</Text>
                {status ? <Text style={[s.attendanceLetter, ink[status]]}>{LETTERS[status]}</Text> : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={s.fieldHelper}>P: full day, H: half day, A: absent. Tap a day to mark it above.</Text>
    </Card>
  );
};
