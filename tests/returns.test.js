const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');

const load = createLoader({
  stubs: { 'expo-sqlite': {}, 'expo-crypto': { randomUUID: () => crypto.randomUUID() } },
});
const { executeBulletproofCheckout: checkout } = load('lib/checkoutEngine');
const { saveReturn, loadReturnLines, getRefundPaise } = load('lib/returnEngine');
const { getDrawerCash, closeShiftUncounted } = load('lib/drawer');
const { getContactBalances } = load('lib/khataEngine');
const { loadMonthlyAccounts } = load('lib/salesSeries');
const { suggestBillPrefix, isBillPrefix } = load('lib/billNumber');

const NO_REGISTER = { enableCashRegister: false };

function setup(t) {
  const db = createDatabase();
  t.after(() => db.raw.close());
  db.raw.exec(`
    INSERT INTO items(id,name,sku,item_type,cost_price,selling_price,current_stock,created_at,updated_at)
      VALUES('a','Soap','S1','trading_good',6000,9999,10,1,1),('b','Rice','R1','trading_good',5000,7000,10,1,1);
    INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES('c1','CUSTOMER','Asha','1',1,1);
  `);
  const line = (itemId, sellingPrice, costPrice, qty) => ({
    itemId,
    name: itemId === 'a' ? 'Soap' : 'Rice',
    hsn: '1',
    costPrice,
    sellingPrice,
    cgstRate: 900,
    sgstRate: 900,
    igstRate: 1800,
    qty,
  });
  const { calculateCartTotals } = load('lib/cartTotals');
  const sell = async (mode, { discount = 0, customerId } = {}) => {
    const items = [line('a', 9999, 6000, 3), line('b', 7000, 5000, 2.5)];
    const total = calculateCartTotals(items, discount, false).netPayable;
    const paid = (m) => (mode === m ? total : 0);
    const bill = await checkout(
      db,
      {
        customerId,
        isInterState: false,
        mode,
        cashPaid: paid('CASH'),
        upiPaid: paid('UPI'),
        khataAdded: paid('KHATA'),
        items,
        discount,
      },
      NO_REGISTER,
    );
    return { ...bill, lines: await loadReturnLines(db, bill.transactionId) };
  };
  const giveBack = (bill, quantities, extra = {}) =>
    saveReturn(db, {
      billId: bill.transactionId,
      items: bill.lines.map((l, i) => ({ lineId: l.lineId, qty: quantities[i] })),
      refundMode: 'CASH',
      restock: true,
      needsOpenShift: false,
      ...extra,
    });
  const stock = (id) => db.raw.prepare('SELECT current_stock AS n FROM items WHERE id = ?').get(id).n;
  const sums = () =>
    db.raw
      .prepare('SELECT SUM(net_payable) AS net, SUM(tax_amount) AS tax, SUM(total_amount) AS sales FROM transactions')
      .get();
  return { db, sell, giveBack, stock, sums };
}

test('part returns add up to the bill exactly, even with a discount', async (t) => {
  const { sell, giveBack, stock, sums } = setup(t);
  const bill = await sell('CASH', { discount: 3333 });
  let refunded = 0;
  for (const quantities of [
    [1, 0],
    [1, 1],
    [1, 1.5],
  ]) {
    refunded += (await giveBack(bill, quantities)).refundPaise;
  }
  assert.equal(refunded, bill.netPayable);
  assert.deepEqual({ ...sums() }, { net: 0, tax: 0, sales: 0 });
  assert.equal(stock('a'), 10);
  assert.equal(stock('b'), 10);
});

test('more than was sold cannot come back, and nothing is saved', async (t) => {
  const { db, sell, giveBack, stock } = setup(t);
  const bill = await sell('CASH');
  await giveBack(bill, [2, 0]);
  await assert.rejects(giveBack(bill, [2, 0]), /Only 1 of Soap/);
  await assert.rejects(giveBack(bill, [0, 0]), /at least one/);
  assert.equal(stock('a'), 9);
  assert.equal(db.raw.prepare("SELECT COUNT(*) AS n FROM transactions WHERE transaction_type = 'RETURN'").get().n, 1);
  const [soap] = await loadReturnLines(db, bill.transactionId);
  assert.equal(soap.returned, 2);
  assert.equal(getRefundPaise(soap, 1) + getRefundPaise({ ...soap, returned: 0 }, 2), soap.totalPaise);
});

test('an udhar bill is refunded to Khata, never in cash', async (t) => {
  const { db, sell, giveBack } = setup(t);
  const bill = await sell('KHATA', { customerId: 'c1' });
  const due = async () => (await getContactBalances(db, 'CUSTOMER'))[0].calculatedBalance;
  assert.equal(await due(), bill.netPayable);
  await assert.rejects(giveBack(bill, [1, 0]), /udhar/);
  const { refundPaise } = await giveBack(bill, [1, 0], { refundMode: 'KHATA' });
  assert.equal(await due(), bill.netPayable - refundPaise);
  const walkIn = await sell('CASH');
  await assert.rejects(giveBack(walkIn, [1, 0], { refundMode: 'KHATA' }), /no customer/);
});

test('cash refunds need an open drawer and come out of it', async (t) => {
  const { db, sell, giveBack } = setup(t);
  const bill = await sell('UPI');
  const cash = { needsOpenShift: true };
  await assert.rejects(giveBack(bill, [1, 0], cash), /Open the cash register/);
  db.raw.exec(
    "INSERT INTO cash_shifts(id,opened_at,opening_float,expected_cash,status) VALUES('s',1,200000,200000,'OPEN')",
  );
  const { refundPaise } = await giveBack(bill, [1, 0], cash);
  assert.equal((await getDrawerCash(db)).expected, 200000 - refundPaise);
  await giveBack(bill, [1, 0], { ...cash, refundMode: 'UPI' });
  assert.equal((await getDrawerCash(db)).expected, 200000 - refundPaise);

  await closeShiftUncounted(db);
  const shift = db.raw.prepare('SELECT status, expected_cash, actual_cash FROM cash_shifts').get();
  assert.deepEqual({ ...shift }, { status: 'CLOSED', expected_cash: 200000 - refundPaise, actual_cash: null });
});

test('damaged goods stay out of stock and count as a loss', async (t) => {
  const { db, sell, giveBack, stock } = setup(t);
  const bill = await sell('CASH');
  await giveBack(bill, [3, 2.5], { restock: false });
  assert.equal(stock('a'), 7);
  const month = await loadMonthlyAccounts(db);
  assert.equal(month.sales.at(-1), 0);
  assert.equal(month.gstCollected.at(-1), 0);
  assert.equal(month.costs.at(-1), 3 * 6000 + 2.5 * 5000);
});

test('an unpaid UPI bill cannot be refunded', async (t) => {
  const { db, sell, giveBack } = setup(t);
  const bill = await sell('UPI');
  db.raw.exec("UPDATE transactions SET status = 'PENDING_UPI'");
  await assert.rejects(giveBack(bill, [1, 0]), /not paid yet/);
});

test('each store has its own bill numbers, and the count carries on', async (t) => {
  const { db, sell, giveBack } = setup(t);
  const setPrefix = (invoicePrefix) =>
    db.raw
      .prepare("INSERT OR REPLACE INTO app_config(key,value) VALUES('business_profile', ?)")
      .run(JSON.stringify({ tradeName: 'T', invoicePrefix }));
  assert.match((await sell('CASH')).invoiceNumber, /^CE\/\d\d-\d\d\/0001$/);
  setPrefix('SGS');
  const second = await sell('CASH');
  assert.match(second.invoiceNumber, /^SGS\/\d\d-\d\d\/0002$/);
  const { noteNumber } = await giveBack(second, [1, 0]);
  assert.match(noteNumber, /^SGSCN\/\d\d-\d\d\/0001$/);
  assert.ok(noteNumber.length <= 16);

  // A supplier bill with the next number must not stop billing
  const taken = second.invoiceNumber.replace('0002', '0003');
  db.raw.prepare("UPDATE transactions SET invoice_number = ? WHERE transaction_type = 'RETURN'").run(taken);
  assert.match((await sell('CASH')).invoiceNumber, /0004$/);
});

test('the suggested bill prefix comes from the store name', () => {
  assert.equal(suggestBillPrefix('Sharma General Store'), 'SGS');
  assert.equal(suggestBillPrefix('Choudhary'), 'CHO');
  assert.equal(suggestBillPrefix('Chandra Novelties'), 'CHA');
  assert.equal(suggestBillPrefix('शर्मा स्टोर'), 'CE');
  for (const bad of ['', 'ABCD', 'A-B', 'CN', 'XCN']) assert.equal(isBillPrefix(bad), false);
});
