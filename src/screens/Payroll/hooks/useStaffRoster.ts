import { useMemo, useRef, useCallback } from 'react';
import { customAlert as Alert } from '../../../lib/customAlert';
import {
  type StaffWithAttendance,
  loadStaffForDate,
  type AttendanceStatus,
  markAttendance,
  markPresentIfUnmarked,
} from '../../../lib/staffData';
import { localDateString } from '../../../lib/utils';
import { useStore } from 'zustand';
import { useOwnResource, useRead } from '../../../stores/useResource';
import { useFields } from '../../../stores/useFields';

const NO_STAFF: StaffWithAttendance[] = [];

/** The chosen date, and the staff with their attendance and wages for it */
export function useStaffRoster() {
  const todayIso = useMemo(() => localDateString(), []);
  const [{ selectedDate }, { selectedDate: setSelectedDate }] = useFields(() => ({
    selectedDate: todayIso,
  }));

  const roster = useOwnResource<StaffWithAttendance[]>();
  const { status, data } = useStore(roster);
  const staffList = data ?? NO_STAFF;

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
  const selectedYear = parseInt(selectedDate.slice(0, 4), 10);
  const selectedMonth = parseInt(selectedDate.slice(5, 7), 10);
  const monthName = new Date(selectedYear, selectedMonth - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const read = useCallback(() => loadStaffForDate(selectedDate), [selectedDate]);
  const loadStaffData = useCallback(() => roster.run(read), [roster, read]);
  useRead(loadStaffData);

  const dateOnScreen = useRef(selectedDate);
  dateOnScreen.current = selectedDate;

  /** Shows the mark at once, saves it, then reads the days and wages again without a loading state */
  const saveMarks = async (staffIds: string[], status: AttendanceStatus, save: () => Promise<void>) => {
    const now = roster.getState().data ?? NO_STAFF;
    roster.publish(now.map((m) => (staffIds.includes(m.id) ? { ...m, selectedDateStatus: status } : m)));
    try {
      await save();
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save attendance.');
    }
    // Another day is on screen now, and reads its own list
    if (dateOnScreen.current !== selectedDate) return;
    await roster.run(read, { quiet: true });
  };

  const handleMarkAttendance = (staffId: string, status: AttendanceStatus) =>
    saveMarks([staffId], status, () => markAttendance(staffId, selectedDate, status));

  const unmarkedIds = staffList.filter((m) => m.selectedDateStatus === 'UNMARKED').map((m) => m.id);
  const handleMarkAllPresent = () =>
    saveMarks(unmarkedIds, 'PRESENT', () => markPresentIfUnmarked(unmarkedIds, selectedDate));

  return {
    todayIso,
    selectedDate,
    setSelectedDate,
    staffList,
    status,
    handlePrevDate,
    handleNextDate,
    handleSnapToToday,
    monthName,
    loadStaffData,
    handleMarkAttendance,
    unmarkedCount: unmarkedIds.length,
    handleMarkAllPresent,
  };
}

export type StaffRoster = ReturnType<typeof useStaffRoster>;
