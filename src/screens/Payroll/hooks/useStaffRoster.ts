import { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import { customAlert as Alert } from '../../../lib/customAlert';
import {
  type StaffWithAttendance,
  loadStaffForDate,
  type AttendanceStatus,
  markAttendance,
  markPresentIfUnmarked,
} from '../../../lib/staffData';
import { startLoad, type LoadState } from '../../../components/ui/LoadArea';
import { localDateString } from '../../../lib/utils';

/** The chosen date, and the staff with their attendance and wages for it */
export function useStaffRoster() {
  const todayIso = useMemo(() => localDateString(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const [staffList, setStaffList] = useState<StaffWithAttendance[]>([]);
  const [load, setLoad] = useState<LoadState>('loading');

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

  /** Only the newest read may fill the list, so an older one cannot undo a newer tap */
  const request = useRef(0);
  const readStaff = useCallback(async () => {
    const mine = ++request.current;
    const staff = await loadStaffForDate(selectedDate);
    if (mine === request.current) setStaffList(staff);
    return mine === request.current;
  }, [selectedDate]);

  // Load Staff, Attendance & Advances from SQLite
  const loadStaffData = useCallback(async () => {
    setLoad(startLoad);
    try {
      if (await readStaff()) setLoad('ready');
    } catch (err) {
      console.error('[PayrollScreen] Failed to load staff data:', err);
      setLoad('failed');
    }
  }, [readStaff]);

  useEffect(() => {
    loadStaffData();
  }, [loadStaffData]);

  const dateOnScreen = useRef(selectedDate);
  dateOnScreen.current = selectedDate;

  /** Shows the mark at once, saves it, then reads the days and wages again without a loading state */
  const saveMarks = async (staffIds: string[], status: AttendanceStatus, save: () => Promise<void>) => {
    request.current++;
    setStaffList((prev) => prev.map((m) => (staffIds.includes(m.id) ? { ...m, selectedDateStatus: status } : m)));
    setLoad('ready');
    try {
      await save();
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save attendance.');
    }
    // Another day is on screen now, and reads its own list
    if (dateOnScreen.current !== selectedDate) return;
    try {
      await readStaff();
    } catch (err) {
      console.error('[PayrollScreen] Failed to read staff after a mark:', err);
      setLoad('failed');
    }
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
    load,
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
