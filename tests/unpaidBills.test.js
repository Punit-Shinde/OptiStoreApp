const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');

const load = createLoader({
  stubs: { 'expo-sqlite': {}, 'expo-crypto': { randomUUID: () => crypto.randomUUID() } },
});
const { executeBulletproofCheckout: checkout } = load('lib/checkoutEngine');
const { getDrawerCash } = load('lib/drawer');
const { getContactBalances } = load('lib/khataEngine');
const unpaid = (name, ...args) => load('lib/unpaidBill')[name](...args);

/** A 300 rupee bill waiting for UPI, with parts of it paid in cash or put on udhar */
async function setup(t, { cash = 0, khata = 0 } = {}) {
  const db = createDatabase();
  t.after(() => db.raw.close());
  db.raw.exec(`
    INSERT INTO items(id,name,sku,item_type,cost_price,selling_price,current_stock,created_at,updated_at)
      VALUES('a','Soap','S1','trading_good',6000,10000,10,1,1),('tea','Tea','T1','manufactured',0,10000,0,1,1),
            ('milk','Milk','M1','raw_material',5000,0,10,1,1);
    INSERT INTO bill_of_materials(id,parent_item_id,raw_item_id,quantity_required,created_at) VALUES('b','tea','milk',0.2,1);
    INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES('c1','CUSTOMER','Asha','1',1,1);
  `);
  const openDrawer = (at) =>
    db.raw
      .prepare("INSERT INTO cash_shifts(id,opened_at,opening_float,expected_cash,status) VALUES(?,?,0,0,'OPEN')")
      .run(`s${at}`, at);
  const sell = async (itemId = 'a', at = new Date()) => {
    const line = { itemId, name: itemId, hsn: '1', costPrice: 0, sellingPrice: 10000, qty: 3 };
    const { transactionId } = await checkout(
      db,
      {
        customerId: 'c1',
        isInterState: false,
        mode: cash || khata ? 'SPLIT' : 'UPI',
        cashPaid: cash,
        khataAdded: khata,
        upiPaid: 30000 - cash - khata,
        upiRef: 'PENDING',
        items: [{ ...line, cgstRate: 0, sgstRate: 0, igstRate: 0 }],
        rawMaterials: itemId === 'tea' ? [{ itemId: 'milk', qty: 0.6 }] : [],
        at,
      },
      { enableCashRegister: false },
    );
    return transactionId;
  };
  const row = (id) => db.raw.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
  const stock = (id) => db.raw.prepare('SELECT current_stock AS n FROM items WHERE id = ?').get(id).n;
  const due = async () => (await getContactBalances(db, 'CUSTOMER'))[0].calculatedBalance;
  const drawer = async () => (await getDrawerCash(db)).expected;
  return { db, sell, row, stock, due, drawer, openDrawer };
}
const SHOP = { needsOpenShift: true, madeToOrder: false };

test('an unpaid UPI bill can be paid in cash, and the cash is in the drawer', async (t) => {
  const { db, sell, row, drawer, openDrawer } = await setup(t);
  const bill = await sell();
  await assert.rejects(unpaid('payUnpaidInCash', db, bill, SHOP), /drawer/);
  assert.equal(row(bill).status, 'PENDING_UPI');

  // The drawer was opened after the bill was made
  openDrawer(Date.now() + 1);
  await new Promise((done) => setTimeout(done, 5));
  await unpaid('payUnpaidInCash', db, bill, SHOP);
  const { status, cash_paid, upi_paid, payment_mode } = row(bill);
  assert.deepEqual([status, cash_paid, upi_paid, payment_mode], ['COMPLETED', 30000, 0, 'CASH']);
  assert.equal(await drawer(), 30000);
  await assert.rejects(unpaid('payUnpaidInCash', db, bill, SHOP), /not waiting/);
  assert.equal(await drawer(), 30000);
});

test('cash for a bill made in this shift is counted once', async (t) => {
  const { db, sell, drawer, openDrawer } = await setup(t, { cash: 10000 });
  openDrawer(1);
  const bill = await sell();
  assert.equal(await drawer(), 10000);
  await unpaid('payUnpaidInCash', db, bill, SHOP);
  assert.equal(await drawer(), 30000);
});

test('a cancelled bill gives back stock, udhar and cash, once', async (t) => {
  const { db, sell, row, stock, due, drawer, openDrawer } = await setup(t, { cash: 10000, khata: 5000 });
  openDrawer(1);
  const bill = await sell();
  assert.deepEqual([stock('a'), await due(), await drawer()], [7, 5000, 10000]);
  const { cashBackPaise } = await unpaid('cancelUnpaidBill', db, bill, SHOP);
  assert.equal(cashBackPaise, 10000);
  assert.equal(row(bill).status, 'Cancelled');
  assert.deepEqual([stock('a'), await due(), await drawer()], [10, 0, 0]);
  await assert.rejects(unpaid('cancelUnpaidBill', db, bill, SHOP), /not waiting/);
  assert.deepEqual([stock('a'), await due(), await drawer()], [10, 0, 0]);
});

test('cash given back for an older bill leaves the drawer that is open now', async (t) => {
  const { db, sell, drawer, openDrawer } = await setup(t, { cash: 10000 });
  const bill = await sell('a', new Date(1000));
  await assert.rejects(unpaid('cancelUnpaidBill', db, bill, SHOP), /drawer/);
  openDrawer(2000);
  await unpaid('cancelUnpaidBill', db, bill, SHOP);
  assert.equal(await drawer(), -10000);
});

test('food made to order does not go back in stock when its bill is cancelled', async (t) => {
  const { db, sell, stock } = await setup(t);
  const bill = await sell('tea');
  await unpaid('cancelUnpaidBill', db, bill, { needsOpenShift: false, madeToOrder: true });
  assert.deepEqual([stock('tea'), stock('milk')], [0, 9.4]);
});

test('a paid bill cannot be cancelled', async (t) => {
  const { db, sell } = await setup(t);
  const bill = await sell();
  db.raw.exec("UPDATE transactions SET status = 'COMPLETED'");
  await assert.rejects(unpaid('cancelUnpaidBill', db, bill, SHOP), /not waiting/);
});
