const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');

test('staff attendance, wages and payments', async (t) => {
  const db = createDatabase();
  t.after(() => db.raw.close());
  const load = createLoader({
    replace: { 'lib/db': { getDatabase: async () => db, generateUUID: () => crypto.randomUUID() } },
  });
  const staff = load('lib/staffData');
  const counter = load('lib/counterData');
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const today = `${month}-05`;
  const find = async (name) => (await staff.loadStaffForDate(today)).find((m) => m.name === name);
  const drawer = () => db.raw.prepare("SELECT expected_cash FROM cash_shifts WHERE id = 'shift'").get().expected_cash;

  await staff.saveStaff(null, { name: ' Asha ', phone: '', role: '', salaryType: 'DAILY', baseSalaryPaise: 50000 });
  await staff.saveStaff(null, {
    name: 'Ravi',
    phone: '9',
    role: 'Helper',
    salaryType: 'MONTHLY',
    baseSalaryPaise: 1400000,
  });
  const asha = await find('Asha');
  const ravi = await find('Ravi');

  await t.test('new staff are trimmed and get the default phone and role', () => {
    assert.equal(asha.phone, '+91 00000 00000');
    assert.equal(asha.role, 'Staff');
    assert.equal(asha.selectedDateStatus, 'UNMARKED');
    assert.equal(asha.accruedWagesPaise, 0);
  });

  await t.test('daily and monthly wages count half days as half', async () => {
    for (const id of [asha.id, ravi.id]) {
      await staff.markAttendance(id, `${month}-03`, 'PRESENT');
      await staff.markAttendance(id, `${month}-04`, 'HALF_DAY');
      await staff.markAttendance(id, today, 'ABSENT');
    }
    assert.equal((await find('Asha')).accruedWagesPaise, 75000);
    assert.equal((await find('Ravi')).accruedWagesPaise, Math.round((1400000 / daysInMonth) * 1.5));
    assert.equal((await find('Asha')).selectedDateStatus, 'ABSENT');
  });

  await t.test('marking a day again replaces the first mark', async () => {
    await staff.markAttendance(asha.id, today, 'PRESENT');
    const member = await find('Asha');
    assert.deepEqual([member.fullDays, member.halfDays, member.absentDays], [2, 1, 0]);
  });

  await t.test('a cash payment leaves the open drawer, a bank payment does not', async () => {
    assert.equal(await counter.getOpenShiftId(), null);
    db.raw.exec(
      "INSERT INTO cash_shifts(id,opened_at,opening_float,expected_cash,status) VALUES('shift',1,200000,200000,'OPEN')",
    );
    const shiftId = await counter.getOpenShiftId();
    assert.equal(shiftId, 'shift');
    const payment = { staffId: asha.id, notes: 'Advance', amountPaise: 20000 };
    await staff.recordSalaryPayment({ ...payment, mode: 'CASH', shiftId });
    assert.equal(drawer(), 180000);
    await staff.recordSalaryPayment({ ...payment, mode: 'BANK', shiftId: null });
    assert.equal(drawer(), 180000);
    assert.equal((await find('Asha')).netPayablePaise, 125000 - 40000);
    assert.equal((await find('Ravi')).totalAdvancesPaise, 0);
  });

  await t.test('editing changes only that person, and deactivating hides but keeps history', async () => {
    await staff.saveStaff(asha.id, {
      name: 'Asha M',
      phone: '1',
      role: 'Cashier',
      salaryType: 'DAILY',
      baseSalaryPaise: 60000,
    });
    assert.equal((await find('Ravi')).base_salary, 1400000);
    await staff.deactivateStaff(asha.id);
    assert.deepEqual(
      (await staff.loadStaffForDate(today)).map((m) => m.name),
      ['Ravi'],
    );
    const kept = db.raw.prepare('SELECT COUNT(*) AS n FROM staff_attendance WHERE staff_id = ?').get(asha.id).n;
    assert.equal(kept, 3);
  });
});

test('marking everyone present keeps the marks already made', async (t) => {
  const db = createDatabase();
  t.after(() => db.raw.close());
  const staff = createLoader({
    replace: { 'lib/db': { getDatabase: async () => db, generateUUID: () => crypto.randomUUID() } },
  })('lib/staffData');
  for (const name of ['A', 'B', 'C']) {
    await staff.saveStaff(null, { name, phone: '', role: '', salaryType: 'DAILY', baseSalaryPaise: 100 });
  }
  const ids = (await staff.loadStaffForDate('2026-05-05')).map((m) => m.id);
  await staff.markAttendance(ids[1], '2026-05-05', 'ABSENT');
  // The absent mark was made after the list on screen was read
  await staff.markPresentIfUnmarked(ids, '2026-05-05');
  const marks = async (date) => (await staff.loadStaffForDate(date)).map((m) => m.selectedDateStatus);
  assert.deepEqual(await marks('2026-05-05'), ['PRESENT', 'ABSENT', 'PRESENT']);
  assert.deepEqual(await marks('2026-05-06'), ['UNMARKED', 'UNMARKED', 'UNMARKED']);
});
