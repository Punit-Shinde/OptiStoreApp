import { generateUUID, getDatabase, type StaffRow } from './db';
import { localDateString } from './utils';

/** Reads and writes for staff, attendance and wages. Money is in paise. */

export type AttendanceStatus = 'PRESENT' | 'HALF_DAY' | 'ABSENT';
export type SalaryType = 'MONTHLY' | 'DAILY';
export type SalaryPaymentMode = 'CASH' | 'UPI' | 'BANK';

export interface StaffWithAttendance extends StaffRow {
  selectedDateStatus: AttendanceStatus | 'UNMARKED';
  fullDays: number;
  halfDays: number;
  absentDays: number;
  effectiveDays: number;
  accruedWagesPaise: number;
  totalAdvancesPaise: number;
  netPayablePaise: number;
}

/** Salary payments that count for one month. Takes the values from salaryMonthValues. */
export const SALARY_MONTH_SQL = '(salary_month = ? OR (salary_month IS NULL AND created_at >= ? AND created_at < ?))';

export function salaryMonthValues(month: string): [string, number, number] {
  const [year, number] = month.split('-').map(Number);
  return [month, new Date(year, number - 1, 1).getTime(), new Date(year, number, 1).getTime()];
}

/** The last day of last month, or today */
export const salaryDate = (isLastMonth: boolean, now = new Date()) =>
  localDateString(isLastMonth ? new Date(now.getFullYear(), now.getMonth(), 0) : now);

export const salaryMonthName = (date: string) =>
  new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

/** Active staff with their attendance on `date`, and wages and payments for that month */
export async function loadStaffForDate(date: string): Promise<StaffWithAttendance[]> {
  const db = await getDatabase();
  const year = parseInt(date.slice(0, 4), 10);
  const month = parseInt(date.slice(5, 7), 10);
  const daysInMonth = new Date(year, month, 0).getDate();

  const staff = await db.getAllAsync<StaffRow>('SELECT * FROM staff WHERE is_active = 1 ORDER BY created_at ASC');

  const onDate = await db.getAllAsync<{ staff_id: string; status: AttendanceStatus }>(
    'SELECT staff_id, status FROM staff_attendance WHERE date = ?',
    [date],
  );
  const statusByStaff = new Map(onDate.map((a) => [a.staff_id, a.status]));

  const monthCounts = await db.getAllAsync<{ staff_id: string; status: string; stat_count: number }>(
    `SELECT staff_id, status, COUNT(*) AS stat_count
     FROM staff_attendance
     WHERE date LIKE ?
     GROUP BY staff_id, status`,
    [`${date.slice(0, 7)}%`],
  );
  const daysWith = (staffId: string, status: AttendanceStatus) =>
    monthCounts.find((c) => c.staff_id === staffId && c.status === status)?.stat_count ?? 0;

  const payments = await db.getAllAsync<{ staff_id: string | null; amount: number }>(
    `SELECT staff_id, amount
     FROM ledger_entries
     WHERE account_category = 'SALARY'
       AND is_deleted = 0
       AND ${SALARY_MONTH_SQL}`,
    salaryMonthValues(date.slice(0, 7)),
  );

  return staff.map((member) => {
    const fullDays = daysWith(member.id, 'PRESENT');
    const halfDays = daysWith(member.id, 'HALF_DAY');
    const absentDays = daysWith(member.id, 'ABSENT');
    const effectiveDays = fullDays + 0.5 * halfDays;
    const dailyRatePaise = member.salary_type === 'DAILY' ? member.base_salary : member.base_salary / daysInMonth;
    const accruedWagesPaise = Math.round(dailyRatePaise * effectiveDays);
    const totalAdvancesPaise = payments.filter((p) => p.staff_id === member.id).reduce((sum, p) => sum + p.amount, 0);

    return {
      ...member,
      selectedDateStatus: statusByStaff.get(member.id) || 'UNMARKED',
      fullDays,
      halfDays,
      absentDays,
      effectiveDays,
      accruedWagesPaise,
      totalAdvancesPaise,
      netPayablePaise: accruedWagesPaise - totalAdvancesPaise,
    };
  });
}

/** Marking the same day again replaces the earlier mark */
export async function markAttendance(staffId: string, date: string, status: AttendanceStatus): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO staff_attendance (id, staff_id, date, status)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(staff_id, date) DO UPDATE SET status = excluded.status`,
    [generateUUID(), staffId, date, status],
  );
}

/** Marks these staff present. Anyone who already has a mark for the day keeps it. */
export async function markPresentIfUnmarked(staffIds: string[], date: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (const staffId of staffIds) {
      await db.runAsync(
        `INSERT INTO staff_attendance (id, staff_id, date, status)
         VALUES (?, ?, ?, 'PRESENT')
         ON CONFLICT(staff_id, date) DO NOTHING`,
        [generateUUID(), staffId, date],
      );
    }
  });
}

export interface StaffDetails {
  name: string;
  phone: string;
  role: string;
  salaryType: SalaryType;
  baseSalaryPaise: number;
}

/** Adds a staff member, or updates the one with this id */
export async function saveStaff(id: string | null, details: StaffDetails): Promise<void> {
  const db = await getDatabase();
  const values = [
    details.name.trim(),
    details.phone.trim() || '+91 00000 00000',
    details.role.trim() || 'Staff',
    details.salaryType,
    details.baseSalaryPaise,
  ];
  if (id) {
    await db.runAsync('UPDATE staff SET name = ?, phone = ?, role = ?, salary_type = ?, base_salary = ? WHERE id = ?', [
      ...values,
      id,
    ]);
  } else {
    await db.runAsync(
      `INSERT INTO staff (id, name, phone, role, salary_type, base_salary, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      [generateUUID(), ...values, Date.now()],
    );
  }
}

/** Hides a staff member but keeps their attendance and payment history */
export async function deactivateStaff(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE staff SET is_active = 0 WHERE id = ?', [id]);
}

/** Records an advance or settlement. With `shiftId`, the cash also leaves that register shift. */
export async function recordSalaryPayment(payment: {
  staffId: string;
  amountPaise: number;
  notes: string;
  mode: SalaryPaymentMode;
  shiftId: string | null;
  /** YYYY-MM the payment is for, when that is not the month it is paid in */
  month?: string;
}): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO ledger_entries (
        id, staff_id, transaction_id, account_category, entry_type,
        amount, receipt_image_path, notes, is_deleted, created_at, payment_mode, salary_month
      ) VALUES (?, ?, null, 'SALARY', 'DEBIT', ?, null, ?, 0, ?, ?, ?)`,
      [
        generateUUID(),
        payment.staffId,
        payment.amountPaise,
        payment.notes,
        Date.now(),
        payment.mode,
        payment.month ?? null,
      ],
    );
    if (payment.shiftId) {
      await db.runAsync('UPDATE cash_shifts SET expected_cash = MAX(0, expected_cash - ?) WHERE id = ?', [
        payment.amountPaise,
        payment.shiftId,
      ]);
    }
  });
}
