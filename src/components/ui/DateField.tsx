import React, { useEffect } from 'react';
import { Modal as RNModal, StyleSheet, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { TextInput as PaperTextInput } from 'react-native-paper';
import { Text } from './Text';
import { Input } from './Input';
import { IconifyIcon } from './IconifyIcon';
import { useStyles } from '../../styles/useStyles';
import { parseDate, showDate } from '../../lib/dates';
import { localDateString } from '../../lib/utils';
import { useFields } from '../../stores/useFields';

export interface DateFieldProps {
  label: string;
  /** YYYY-MM-DD, or '' */
  value: string;
  /** Gets '' while the typed text is not a date that is allowed */
  onChangeText: (iso: string) => void;
  /** Last date allowed, YYYY-MM-DD */
  max?: string;
  error?: string;
  errorKey?: number;
  helperText?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** Date field: type DD/MM/YYYY, or tap the calendar. */
export const DateField: React.FC<DateFieldProps> = ({
  label,
  value,
  onChangeText,
  max,
  error,
  errorKey,
  helperText,
  containerStyle,
}) => {
  const { s, colors } = useStyles();
  const [{ text, open, left, month }, { text: setText, open: setOpen, left: setLeft, month: setMonth }] = useFields(
    () => ({
      text: value ? showDate(value) : '',
      open: false,
      left: false,
      month: new Date(),
    }),
  );

  // The date can also change from outside, such as Prev Day
  useEffect(() => {
    if (value && parseDate(text) !== value) setText(showDate(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- typing must not be overwritten, only a change from outside
  }, [value]);

  const today = localDateString();
  const typed = parseDate(text);
  const tooLate = Boolean(typed && max && typed > max);
  const problem = tooLate
    ? max === today
      ? 'This date is in the future.'
      : `Choose ${showDate(max!)} or earlier.`
    : text && !typed && (left || text.length === 10)
      ? 'Use DD/MM/YYYY.'
      : undefined;

  const handleType = (next: string) => {
    // Adds the slashes while typing digits forward
    const grown = next.length > text.length && /^(\d{2}|\d{2}\/\d{2})$/.test(next) ? `${next}/` : next;
    setText(grown);
    setLeft(false);
    const iso = parseDate(grown);
    // Two-digit years are read once the field is left, as 20 may be the start of 2026
    const complete = /\d{4}$/.test(grown);
    onChangeText(iso && complete && !(max && iso > max) ? iso : '');
  };

  const handleBlur = () => {
    setLeft(true);
    if (typed && !tooLate) {
      setText(showDate(typed));
      onChangeText(typed);
    }
  };

  const openCalendar = () => {
    const [y, m] = (value || max || today).split('-').map(Number);
    setMonth(new Date(y, m - 1, 1));
    setOpen(true);
  };

  const choose = (iso: string) => {
    setText(showDate(iso));
    onChangeText(iso);
    setOpen(false);
  };

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(new Date(year, monthIndex, 1).getDay()).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  const nextBlocked = Boolean(max && localDateString(new Date(year, monthIndex + 1, 1)) > max);

  return (
    <>
      <Input
        label={label}
        value={text}
        onChangeText={handleType}
        onBlur={handleBlur}
        error={problem ?? error}
        errorKey={errorKey}
        helperText={helperText}
        placeholder="DD/MM/YYYY"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        containerStyle={containerStyle}
        {...({
          right: (
            <PaperTextInput.Icon
              icon="lucide:calendar"
              color={colors.textSecondary}
              onPress={openCalendar}
              accessibilityLabel={`Open calendar for ${label.replace(/\s*\*$/, '')}`}
            />
          ),
        } as object)}
      />

      <RNModal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <View style={s.dialogBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setOpen(false)}
            accessibilityLabel="Close calendar"
            accessibilityRole="button"
          />
          <View style={[s.calendar, s.shadowDialog]}>
            <View style={s.calendarHeader}>
              <TouchableOpacity
                style={s.calendarArrow}
                onPress={() => setMonth(new Date(year, monthIndex - 1, 1))}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
              >
                <IconifyIcon name="lucide:arrow-left" size={20} color={colors.text} />
              </TouchableOpacity>
              <Text style={s.calendarTitle}>
                {month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
              </Text>
              <TouchableOpacity
                style={[s.calendarArrow, nextBlocked && s.dimmed]}
                disabled={nextBlocked}
                onPress={() => setMonth(new Date(year, monthIndex + 1, 1))}
                accessibilityRole="button"
                accessibilityLabel="Next month"
              >
                <IconifyIcon name="lucide:arrow-right" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
            <View style={s.calendarGrid}>
              {WEEKDAYS.map((d) => (
                <Text key={d} style={s.calendarWeekday}>
                  {d}
                </Text>
              ))}
              {cells.map((day, i) => {
                if (!day) return <View key={`gap${i}`} style={s.calendarCell} />;
                const iso = localDateString(new Date(year, monthIndex, day));
                const selected = iso === value;
                const blocked = Boolean(max && iso > max);
                return (
                  <TouchableOpacity
                    key={iso}
                    style={s.calendarCell}
                    disabled={blocked}
                    onPress={() => choose(iso)}
                    accessibilityRole="button"
                    accessibilityLabel={showDate(iso)}
                    accessibilityState={{ selected, disabled: blocked }}
                  >
                    <View style={[s.calendarDay, iso === today && s.calendarToday, selected && s.calendarSelected]}>
                      <Text style={[s.calendarDayText, blocked && s.calendarBlocked, selected && s.textOnPrimary]}>
                        {day}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </RNModal>
    </>
  );
};
