import { useMemo, useState, useCallback, useEffect } from 'react';
import { customAlert as Alert } from '../../../lib/customAlert';
import {
  type StaffWithAttendance,
  loadStaffForDate,
  type AttendanceStatus,
  markAttendance,
} from '../../../lib/staffData';
import { localDateString } from '../../../lib/utils';

/** The chosen date, and the staff with their attendance and wages for it */
export function useStaffRoster() {
  const todayIso = useMemo(() => localDateString(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const [staffList, setStaffList] = useState<StaffWithAttendance[]>([]);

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
    try {
      setStaffList(await loadStaffForDate(selectedDate));
    } catch (err) {
      console.error('[PayrollScreen] Failed to load staff data:', err);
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
      Alert.alert('Error', err?.message || 'Failed to update attendance.');
    }
  };

  return {
    todayIso,
    selectedDate,
    setSelectedDate,
    staffList,
    handlePrevDate,
    handleNextDate,
    handleSnapToToday,
    monthName,
    loadStaffData,
    handleMarkAttendance,
  };
}

export type StaffRoster = ReturnType<typeof useStaffRoster>;
