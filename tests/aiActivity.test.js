const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');

function createActivity() {
  const db = createDatabase();
  let next = 0;
  const add = (payload, at, type = 'ASSISTANT_CHANGE') =>
    db.raw.prepare('INSERT INTO audit_events VALUES(?,?,?,?)').run(`e${next++}`, type, payload, at);
  const load = createLoader({
    replace: { 'lib/db': { logAuditEvent: async (type, payload) => add(JSON.stringify(payload), 5000, type) } },
  });
  return { db, add, activity: load('lib/aiActivity') };
}

test('a confirmed change is listed with its result and assistant', async () => {
  const { db, activity } = createActivity();
  assert.deepEqual(await activity.listAiChanges(db), []);
  await activity.logAiChange('add 10 3D TOP', `Saved. ${'x'.repeat(500)}`, 'billing');
  const [change] = await activity.listAiChanges(db);
  assert.equal(change.command, 'add 10 3D TOP');
  assert.equal(change.assistant, 'billing');
  assert.equal(change.at, 5000);
  assert.equal(change.result.length, 300);
});

test('old and damaged rows do not break the list', async () => {
  const { db, add, activity } = createActivity();
  add('{"command":"delete Bell"}', 1);
  add('{broken', 2);
  add('null', 3);
  add('"text"', 4);
  add('{"command":7,"result":{"a":1},"assistant":"gone"}', 5);
  add('{"command":"other"}', 6, 'USER_LOGIN');
  const rows = await activity.listAiChanges(db);
  assert.deepEqual(
    rows.map((row) => row.at),
    [5, 4, 3, 2, 1],
  );
  for (const row of rows.slice(0, 4)) assert.deepEqual([row.result, row.command, row.assistant], ['', '', undefined]);
  assert.equal(rows[4].command, 'delete Bell');
});

test('the newest 100 are listed, also when saved at the same moment', async () => {
  const { db, add, activity } = createActivity();
  for (let i = 0; i < 105; i++) add(JSON.stringify({ command: `c${i}` }), 1);
  const rows = await activity.listAiChanges(db);
  assert.equal(rows.length, 100);
  assert.deepEqual([rows[0].command, rows[99].command], ['c104', 'c5']);
});
