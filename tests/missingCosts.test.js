const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { createShop } = require('./helpers/assistantStore');

const load = createLoader();
const DAY = 86_400_000;

test('an item without a cost price is not given its selling price as cost', () => {
  const { unitCost } = load('lib/bomEngine');
  const part = (componentProductId, quantity) => ({ componentProductId, quantity });
  const products = [
    { id: 'soap', costPrice: 60, sellingPrice: 100 },
    { id: 'gift', costPrice: 0, sellingPrice: 100 },
    { id: 'milk', costPrice: 50 },
    { id: 'sugar', costPrice: 40 },
    { id: 'mystery', costPrice: 0 },
    { id: 'tea', costPrice: 0, bom: [part('milk', 0.2), part('sugar', 0.05)] },
    { id: 'odd', costPrice: 0, bom: [part('milk', 0.2), part('mystery', 1)] },
  ];
  const cost = (id) =>
    unitCost(
      products.find((p) => p.id === id),
      products,
    );
  assert.equal(cost('soap'), 60);
  assert.equal(cost('gift'), 0);
  assert.equal(cost('tea'), 12);
  // Half a cost would look like a real one
  assert.equal(cost('odd'), 0);
  assert.equal(cost('gone'), 0);
});

test('ingredients of food that sells are not dead stock', () => {
  const { notSelling } = load('lib/deadStock');
  const item = (id, extra = {}) => ({ id, stockQuantity: 5, itemType: 'trading_good', ...extra });
  const bom = (...ids) => ids.map((componentProductId) => ({ componentProductId, quantity: 1 }));
  const products = [
    item('soap'),
    item('old'),
    item('empty', { stockQuantity: 0 }),
    item('tea', { bom: bom('masala'), stockQuantity: 0 }),
    item('masala', { itemType: 'manufactured', bom: bom('spice') }),
    item('spice', { itemType: 'raw_material' }),
    item('cake', { bom: bom('flour'), stockQuantity: 0 }),
    item('flour', { itemType: 'raw_material' }),
    item('bags', { itemType: 'raw_material' }),
  ];
  const sold = new Map([
    ['soap', 3],
    ['tea', 9],
  ]);
  // Flour is only for cake, which nobody buys. Nothing says what the bags are for.
  assert.deepEqual(
    notSelling(products, sold).map((p) => p.id),
    ['old', 'flour'],
  );
});

test('profit says when sales had no cost price', async () => {
  const { db, store, load: loadShop } = createShop();
  const now = Date.now();
  const bill = (id, sale, cost, at) => {
    db.raw
      .prepare(
        `INSERT INTO transactions(id,invoice_number,financial_year,transaction_type,total_amount,tax_amount,net_payable,payment_mode,created_at,updated_at)
         VALUES(?,?,'26','SALE',?,0,?,'CASH',?,1)`,
      )
      .run(id, id, sale, sale, at);
    db.raw
      .prepare(
        `INSERT INTO transaction_items(id,transaction_id,item_id,item_name_snapshot,hsn_code_snapshot,unit_cost_snapshot,unit_sold_snapshot,cgst_rate_snapshot,sgst_rate_snapshot,igst_rate_snapshot,quantity,taxable_amount,tax_total,line_total)
         VALUES(?,?,'p1','3D TOP','1',?,?,0,0,0,1,?,0,?)`,
      )
      .run(`l${id}`, id, cost, sale, sale, sale);
  };
  bill('a', 10000, 6000, now - 1000);
  const { readReports } = loadShop('lib/reports');
  const { getPeriod } = loadShop('lib/salesSeries');
  const { readAccounts } = loadShop('screens/Accounting/readAccounts');
  const { answerQuestion } = loadShop('lib/storeAssistant');
  const reports = async () => (await readReports(db, getPeriod('7D'))).metrics.noCostPaise;
  const profit = async () => (await answerQuestion('profit today', db, store)).text;
  assert.equal(await reports(), 0);
  assert.doesNotMatch(await profit(), /no cost price/);

  bill('b', 30000, 0, now - 500);
  bill('c', 90000, 0, now - 40 * DAY);
  assert.equal(await reports(), 30000);
  assert.equal((await readAccounts(db, 'all')).noCostPaise, 120000);
  assert.match(await profit(), /₹300\.00 of sales had no cost price/);
  assert.match((await answerQuestion('check my business', db, store)).text, /₹300\.00 of sales had no cost price/);
});
