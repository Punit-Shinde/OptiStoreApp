const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');

const anything = new Proxy({}, { get: () => () => {} });

test('typed amounts: commas and the rupee sign are read, not cut off', () => {
  const { parseAmount } = createLoader({})('lib/utils');
  assert.equal(parseAmount('1,500'), 1500);
  assert.equal(parseAmount('₹1,25,000.50'), 125000.5);
  assert.equal(parseAmount(' 2.5 '), 2.5);
  assert.equal(parseAmount('-10'), -10);
  for (const bad of ['', 'abc', '1.2.3']) assert.equal(parseAmount(bad), 0);
});

test('a GSTIN gives its state, and a wrong one gives nothing', () => {
  const { getGstinState, cleanStateCode } = createLoader({})('lib/taxEngine');
  assert.equal(getGstinState('27AAAAA0000A1Z5'), '27');
  assert.equal(getGstinState(' 29aaaaa0000a1z5 '), '29');
  for (const bad of ['', '27AAAAA0000A1Z', '99AAAAA0000A1Z5', 'ABCDEFGHIJKLMNO']) assert.equal(getGstinState(bad), '');
  assert.equal(cleanStateCode('7'), cleanStateCode(' 07 '));
});

test('a split payment with a negative part is refused', async (t) => {
  const db = createDatabase();
  t.after(() => db.raw.close());
  const { executeBulletproofCheckout } = createLoader({
    stubs: { 'expo-sqlite': anything, 'expo-crypto': { randomUUID: () => crypto.randomUUID() } },
  })('lib/checkoutEngine');
  const item = { itemId: 'x', name: 'X', hsn: '0', costPrice: 1, sellingPrice: 10000, qty: 1 };
  await assert.rejects(
    executeBulletproofCheckout(
      db,
      {
        isInterState: false,
        mode: 'SPLIT',
        cashPaid: 15000,
        upiPaid: -5000,
        khataAdded: 0,
        items: [{ ...item, cgstRate: 0, sgstRate: 0, igstRate: 0 }],
      },
      { enableCashRegister: false },
    ),
    /less than zero/,
  );
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM transactions').get().n, 0);
});

test('last month’s salary paid today counts for last month only', async (t) => {
  const db = createDatabase();
  t.after(() => db.raw.close());
  const staff = createLoader({
    replace: { 'lib/db': { getDatabase: async () => db, generateUUID: () => crypto.randomUUID() } },
  })('lib/staffData');
  const now = new Date();
  const monthOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const thisMonth = monthOf(now);
  const lastMonth = monthOf(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  await staff.saveStaff(null, { name: 'Asha', phone: '', role: '', salaryType: 'DAILY', baseSalaryPaise: 50000 });
  const get = async (month) => (await staff.loadStaffForDate(`${month}-05`))[0];
  const { id } = await get(thisMonth);
  await staff.markAttendance(id, `${lastMonth}-03`, 'PRESENT');
  await staff.markAttendance(id, `${thisMonth}-03`, 'PRESENT');

  const payment = { staffId: id, notes: '', mode: 'BANK', shiftId: null };
  await staff.recordSalaryPayment({ ...payment, amountPaise: 50000, month: lastMonth });
  assert.equal((await get(lastMonth)).netPayablePaise, 0);
  assert.equal((await get(thisMonth)).netPayablePaise, 50000);

  // Payments saved before months were recorded count for the month they were paid in
  await staff.recordSalaryPayment({ ...payment, amountPaise: 20000 });
  assert.equal((await get(lastMonth)).netPayablePaise, 0);
  assert.equal((await get(thisMonth)).netPayablePaise, 30000);
});

test('receipts print the whole address and the right GST name', () => {
  const { generateReceiptText, DEFAULT_PRINTER_CONFIG } = createLoader({
    stubs: { 'react-native': anything, 'expo-sharing': anything, 'expo-file-system/legacy': anything },
    replace: { 'lib/db': anything, 'lib/customAlert': anything },
  })('lib/printerEngine');
  const bill = { invoiceNumber: '1', items: [], subtotal: 1, discount: 0, tax: 1, totalAmount: 2, date: '2026-12-31' };
  const address = 'Shop 12, Ground Floor, Commercial Complex, Station Road, Nashik 422001';
  const print = (extra) =>
    generateReceiptText({ ...bill, ...extra }, { tradeName: 'T', address }, DEFAULT_PRINTER_CONFIG);
  const full = print({ invoiceNumber: 'CE/26-27/0102', customerName: 'Maharashtra Two-Wheeler Seat Works' });
  assert.ok(full.includes('INV: #CE/26-27/0102'));
  assert.ok(full.split(/\s+/).join(' ').includes('Maharashtra Two-Wheeler Seat Works'));
  assert.ok(full.split(/\s+/).join(' ').includes('Goods once sold cannot be returned'));
  const withPolicy = (returnPolicy) =>
    generateReceiptText(bill, { tradeName: 'T', returnPolicy }, DEFAULT_PRINTER_CONFIG).split(/\s+/).join(' ');
  assert.ok(
    withPolicy('Returns accepted within 7 days with bill').includes('Returns accepted within 7 days with bill'),
  );
  assert.ok(!withPolicy('Returns accepted within 7 days with bill').includes('cannot be returned'));
  assert.ok(withPolicy('').includes('VISIT! Computer Generated'));
  const words = print({}).split(/\s+/).join(' ');
  assert.ok(words.includes(address));
  assert.ok(print({}).includes('CGST+SGST'));
  assert.ok(print({ taxSplit: { isInterState: true } }).includes('TAX (IGST)'));
  assert.deepEqual(
    print({})
      .split('\n')
      .filter((line) => line.length > 32),
    [],
  );
});
