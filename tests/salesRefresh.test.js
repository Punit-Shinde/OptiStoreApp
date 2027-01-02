const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./helpers/appStore');

const line = { itemId: 'p1', name: 'Soap', hsn: '1', costPrice: 100, sellingPrice: 200, cgstRate: 0, sgstRate: 0 };

async function openShop() {
  const phone = openApp();
  await phone.start();
  phone.raw.exec(
    `INSERT INTO items(id,name,sku,item_type,cost_price,selling_price,current_stock,created_at,updated_at) VALUES('p1','Soap','S','trading_good',100,200,50,1,1);
     INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES('c1','CUSTOMER','Asha','1',1,1);`,
  );
  const { executeBulletproofCheckout: checkout } = phone.load('lib/checkoutEngine');
  const sell = async (who, at, upiRef) =>
    (
      await checkout(
        phone.db,
        {
          customerId: 'c1',
          isInterState: false,
          mode: upiRef ? 'UPI' : 'CASH',
          cashPaid: upiRef ? 0 : 400,
          upiPaid: upiRef ? 400 : 0,
          upiRef,
          khataAdded: 0,
          items: [{ ...line, igstRate: 0, qty: 2 }],
          meta: { customerName: who, channel: 'wholesale' },
          at: new Date(at),
        },
        { enableCashRegister: false },
      )
    ).transactionId;
  for (let i = 1; i <= 4; i++) await sell(`Old ${i}`, i * 1000);
  await phone.app().reloadFromDatabase();

  const reads = { lines: 0 };
  const { getAllAsync } = phone.db;
  phone.db.getAllAsync = async (sql, params) => {
    const rows = await getAllAsync(sql, params);
    if (/FROM transaction_items/.test(sql)) reads.lines += rows.length;
    return rows;
  };
  /** The same as reading everything again */
  const checkSame = async () => {
    const { invoices, products, customers } = phone.app();
    const quick = JSON.stringify({ invoices, products, customers });
    await phone.app().reloadFromDatabase();
    const full = phone.app();
    assert.deepEqual(
      JSON.parse(quick),
      JSON.parse(JSON.stringify({ invoices: full.invoices, products: full.products, customers: full.customers })),
    );
  };
  return { phone, sell, reads, checkSame };
}

test('after a sale only the new bill is read, and nothing is missed', async () => {
  const { phone, sell, reads, checkSame } = await openShop();
  const id = await sell('Meena', 9000);
  await phone.app().refreshAfterSave([id]);
  assert.equal(reads.lines, 1);
  const { invoices, products, customers } = phone.app();
  assert.deepEqual([invoices.length, invoices[0].id, invoices[0].customerName], [5, id, 'Meena']);
  assert.equal(invoices[1].customerName, 'Old 4');
  assert.equal(products[0].stockQuantity, 40);
  assert.equal(customers[0].totalOrders, 5);
  await checkSame();
});

test('a return, a cancelled bill and a khata payment show at once too', async () => {
  const { phone, sell, reads, checkSame } = await openShop();
  const old = phone.app().invoices[2];
  const { loadReturnLines } = phone.load('lib/returnEngine');
  const [item] = await loadReturnLines(phone.db, old.id);
  reads.lines = 0;
  const request = { billId: old.id, items: [{ lineId: item.lineId, qty: 1 }], refundMode: 'CASH', restock: true };
  await phone.app().returnItems({ ...request, needsOpenShift: false });
  assert.equal(phone.app().invoices[2].status, 'Partially Returned');
  await checkSame();

  const unpaid = await sell('Late', 9500, 'PENDING');
  await phone.app().refreshAfterSave([unpaid]);
  assert.equal(phone.app().invoices[0].status, 'Pending');
  await phone.app().cancelBill(unpaid);
  assert.equal(phone.app().invoices[0].status, 'Cancelled');
  await checkSame();

  reads.lines = 0;
  await phone.app().refreshAfterSave([]);
  assert.equal(reads.lines, 0);
  assert.equal(phone.app().invoices.length, 5);
});

test('a slow full read cannot hide a bill saved while it ran', async () => {
  const { phone, sell } = await openShop();
  const { getAllAsync } = phone.db;
  let release;
  const held = new Promise((done) => (release = done));
  let isFirst = true;
  phone.db.getAllAsync = async (sql, params) => {
    const rows = await getAllAsync(sql, params);
    if (isFirst && /FROM transaction_items/.test(sql)) {
      isFirst = false;
      await held;
    }
    return rows;
  };
  const full = phone.app().reloadFromDatabase();
  await new Promise((done) => setTimeout(done, 50));
  const id = await sell('Quick', 9900);
  const quick = phone.app().refreshAfterSave([id]);
  release();
  await Promise.all([full, quick]);
  assert.equal(phone.app().invoices[0].id, id);
});

test('when the short read fails, everything is read instead', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { phone, sell } = await openShop();
  const id = await sell('Meena', 9000);
  phone.raw.exec("UPDATE app_config SET value = '{broken' WHERE key = 'transactions_metadata'");
  await phone.app().refreshAfterSave([id]);
  assert.equal(phone.app().invoices[0].id, id);
});
