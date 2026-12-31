import { useMemo, useState, useCallback, useEffect } from 'react';
import { customAlert as Alert } from '../../../lib/customAlert';
import {
  type StaffWithAttendance,
  loadStaffForDate,
  type AttendanceStatus,
  markAttendance,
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

  // Load Staff, Attendance & Advances from SQLite
  const loadStaffData = useCallback(async () => {
    setLoad(startLoad);
    try {
      setStaffList(await loadStaffForDate(selectedDate));
      setLoad('ready');
    } catch (err) {
      console.error('[PayrollScreen] Failed to load staff data:', err);
      setLoad('failed');
    }
  }, [selectedDate]);

  useEffect(() => {
    loadStaffData();
  }, [loadStaffData]);

  // Mark Daily Attendance (Atomic UPSERT)
  const handleMarkAttendance = async (staffId: string, status: AttendanceStatus) => {
    try {
      await markAttendance(staffId, selectedDate, status);
      await loadStaffData();
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save attendance.');
    }
  };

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
  };
}

export type StaffRoster = ReturnType<typeof useStaffRoster>;
