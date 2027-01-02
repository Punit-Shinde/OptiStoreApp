const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');

/** Reads a printed bill, one text line for each row */
async function read(printed) {
  const blocks = printed.split('\n').map((text, i) => ({ lines: [{ text, frame: { top: i * 40, left: 0 } }] }));
  const load = createLoader({
    stubs: {
      '@react-native-ml-kit/text-recognition': { default: { recognize: async () => ({ text: printed, blocks }) } },
    },
    replace: { 'lib/mediaEngine': { compressAndStoreMedia: async () => 'r.webp', getAbsoluteMediaPath: (p) => p } },
  });
  return load('lib/scannerEngine').parseDocumentImage('file:///x.jpg');
}
const rows = async (printed) =>
  (await read(printed)).data.items.map((i) => [i.description, i.qty, i.rate / 100, i.lineTotal / 100]);

test('reads amounts with commas', async () => {
  assert.deepEqual(await rows('Seat Cover 2 1,125.00 2,250.00\nChain Set 10 12,500.50 1,25,005.00'), [
    ['Seat Cover', 2, 1125, 2250],
    ['Chain Set', 10, 12500.5, 125005],
  ]);
});

test('a number in the name is not the quantity', async () => {
  assert.deepEqual(
    await rows('3D TOP 2 300 600\nMotor Oil 4T 1L 2 450 900\n1 Spark Plug 10 x 85 = 850\nSugar 2.5 40 100'),
    [
      ['3D TOP', 2, 300, 600],
      ['Motor Oil 4T 1L', 2, 450, 900],
      ['Spark Plug', 10, 85, 850],
      ['Sugar', 2.5, 40, 100],
    ],
  );
});

test('reads the final total, not the one before GST', async () => {
  const total = async (text) => (await read(`Bell 2 50 100\n${text}`)).data.detectedTotal;
  assert.equal(await total('Grand Total: Rs. 2,655.00'), 265500);
  assert.equal(await total('Sub Total 2,250.00\nGrand Total 2,655.00'), 265500);
  assert.equal(await total('Thank you'), undefined);
});

function shop() {
  const db = createDatabase();
  db.raw.exec(
    `INSERT INTO items(id,name,sku,item_type,cost_price,selling_price,current_stock,created_at,updated_at)
       VALUES('p1','Bell','B','trading_good',100,500,5,1,1);
     INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES('s1','SUPPLIER','Apex','1',1,1)`,
  );
  const load = createLoader({
    stubs: { 'expo-crypto': { randomUUID: () => crypto.randomUUID() } },
    replace: { 'lib/db': { getCurrentFinancialYear: () => '26-27' } },
  });
  return { db, ...load('lib/supplierBill') };
}
const LINES = [
  { description: 'Bell', qty: 10, lineTotal: 100000, matchedItemId: 'p1' },
  { description: 'Horn', qty: 2, lineTotal: 50000 },
];

test('GST on a supplier bill reaches the due, the GST paid and the cost', async () => {
  const { db, workOutBill, saveSupplierBill } = shop();
  const save = (billNumber, options) =>
    saveSupplierBill(db, {
      supplierId: 's1',
      billNumber,
      billTime: 5000,
      photo: 'r.webp',
      bill: workOutBill(LINES, 27000, { gstIncluded: false, canClaimGst: true, ...options }),
    });
  const look = (billNumber) => {
    const t = db.raw.prepare('SELECT * FROM transactions WHERE invoice_number = ?').get(billNumber);
    const due = db.raw.prepare('SELECT amount FROM ledger_entries WHERE transaction_id = ?').get(t.id).amount;
    const cost = db.raw.prepare("SELECT cost_price FROM items WHERE id = 'p1'").get().cost_price;
    return [t.total_amount, t.tax_amount, t.net_payable, due, cost];
  };

  assert.equal(await save('A1'), true);
  assert.deepEqual(look('A1'), [150000, 27000, 177000, 177000, 10000]);
  const horn = db.raw.prepare("SELECT * FROM items WHERE name = 'Horn'").get();
  assert.deepEqual([horn.cost_price, horn.current_stock], [25000, 2]);

  // The same bill twice would add the stock twice
  assert.equal(await save('A1'), false);
  assert.equal(db.raw.prepare("SELECT current_stock FROM items WHERE id = 'p1'").get().current_stock, 15);

  await save('A2', { gstIncluded: true });
  assert.deepEqual(look('A2'), [123000, 27000, 150000, 150000, 8200]);

  // Without a GSTIN the GST cannot be claimed back, so it is part of the cost
  await save('A3', { canClaimGst: false });
  assert.deepEqual(look('A3'), [177000, 0, 177000, 177000, 11800]);
});

test('GST parts add up, and wrong GST is refused', () => {
  const { workOutBill, gstProblem } = shop();
  const three = [1, 2, 3].map((n) => ({ description: `Item ${n}`, qty: 1, lineTotal: 3333 }));
  const bill = workOutBill(three, 1000, { gstIncluded: false, canClaimGst: true });
  assert.equal(
    bill.lines.reduce((sum, l) => sum + l.gst, 0),
    1000,
  );
  assert.equal(gstProblem('', 10000, false), '');
  assert.equal(gstProblem('18', 10000, false), '');
  assert.equal(gstProblem('40', 10000, false), '');
  assert.match(gstProblem('18%', 10000, false), /amount/);
  assert.match(gstProblem('-5', 10000, false), /amount/);
  assert.match(gstProblem('100', 10000, false), /40%/);
  assert.match(gstProblem('100', 10000, true), /40%/);
});
