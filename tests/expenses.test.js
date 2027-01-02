const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');

const { loadExpenses, EXPENSES_PAGE } = createLoader()('lib/expenses');

test('the expense count covers the whole period, not only the rows shown', async (t) => {
  const db = createDatabase();
  t.after(() => db.raw.close());
  const add = db.raw.prepare(
    "INSERT INTO ledger_entries(id,account_category,entry_type,amount,is_deleted,created_at) VALUES(?,?,'DEBIT',100,?,?)",
  );
  for (let i = 0; i < 20; i++) add.run(`e${i}`, i % 2 ? 'EXPENSE' : 'SALARY', 0, 1000 + i);
  add.run('deleted', 'EXPENSE', 1, 2000);
  add.run('old', 'EXPENSE', 0, 10);
  add.run('float', 'CASH_FLOAT', 0, 2000);

  const first = await loadExpenses(db, 1000, EXPENSES_PAGE);
  assert.deepEqual([first.total, first.rows.length, first.rows[0].id], [20, 15, 'e19']);
  const all = await loadExpenses(db, 1000, 30);
  assert.deepEqual([all.total, all.rows.length], [20, 20]);
});
