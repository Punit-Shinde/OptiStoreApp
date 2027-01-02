const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');

test('units sold take returns off, and leave out old and deleted bills', async (t) => {
  const db = createDatabase();
  t.after(() => db.raw.close());
  db.raw.exec('PRAGMA foreign_keys = OFF');
  const { getUnitsSold } = createLoader({ replace: { 'lib/db': { getDatabase: async () => db } } })('lib/counterData');
  const insert = (table, row) => {
    // Fill every other required column with something harmless
    for (const col of db.raw.prepare(`PRAGMA table_info(${table})`).all()) {
      if (col.notnull && col.dflt_value === null && !(col.name in row)) row[col.name] = 0;
    }
    const names = Object.keys(row);
    db.raw.prepare(`INSERT INTO ${table}(${names}) VALUES(${names.map(() => '?')})`).run(...Object.values(row));
  };
  const bill = (id, type, status, created_at, quantity, is_deleted = 0) => {
    insert('transactions', { id, transaction_type: type, status, created_at, is_deleted, invoice_number: id });
    insert('transaction_items', { id: `${id}-1`, transaction_id: id, item_id: 'top', quantity });
  };
  bill('b1', 'SALE', 'COMPLETED', 200, 5);
  bill('b2', 'SALE', 'PENDING_UPI', 200, 2);
  bill('r1', 'RETURN', 'COMPLETED', 200, -1);
  bill('old', 'SALE', 'COMPLETED', 50, 100);
  bill('gone', 'SALE', 'COMPLETED', 200, 100, 1);
  assert.deepEqual([...(await getUnitsSold(100))], [['top', 6]]);
});

test('quick items are the best sellers that are in stock', () => {
  const { pickQuickItems, QUICK_ITEMS } = createLoader()('lib/quickItems');
  const item = (id, stockQuantity, itemType = 'trading') => ({ id, stockQuantity, itemType });
  const products = [
    item('full', 90),
    item('sells', 3),
    item('empty', 0),
    item('raw', 99, 'raw_material'),
    item('some', 5),
  ];
  const sold = new Map([
    ['sells', 8],
    ['empty', 50],
    ['raw', 70],
  ]);
  assert.deepEqual(
    pickQuickItems(products, sold).map((p) => p.id),
    ['sells', 'full', 'some', 'empty'],
  );
  const many = Array.from({ length: 30 }, (_, i) => item(`p${i}`, i));
  assert.equal(pickQuickItems(many, new Map()).length, QUICK_ITEMS);
});
