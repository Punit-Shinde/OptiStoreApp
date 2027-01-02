const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');

const load = createLoader({ stubs: { react: {} } });
const { resource, sessionResource, resetSession } = load('stores/resource');
const { createFields } = load('stores/useFields');

/** A read that finishes when told to */
function held() {
  let finish, fail;
  const promise = new Promise((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });
  return { work: () => promise, finish, fail };
}

test('a slow read of the last period cannot replace the newer one', async () => {
  const accounts = resource();
  const month = held();
  const year = held();
  const first = accounts.run(month.work);
  const second = accounts.run(year.work);
  year.finish('year');
  assert.equal(await second, true);
  month.finish('month');
  assert.equal(await first, false);
  assert.deepEqual([accounts.getState().status, accounts.getState().data], ['success', 'year']);
});

test('a late failure does not hide numbers that were read after it', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const accounts = resource();
  const slow = held();
  const first = accounts.run(slow.work);
  await accounts.run(async () => 5);
  slow.fail(new Error('late'));
  assert.equal(await first, false);
  assert.equal(accounts.getState().status, 'success');
});

test('reading again keeps the last data, and a failure says so', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const list = resource((rows) => rows.length === 0);
  const read = list.run(async () => []);
  assert.equal(list.getState().status, 'loading');
  await read;
  assert.equal(list.getState().status, 'empty');
  const again = list.run(async () => {
    throw new Error('disk');
  });
  assert.equal(list.getState().status, 'refreshing');
  assert.equal(await again, false);
  assert.deepEqual([list.getState().status, list.getState().error, list.getState().data], ['error', 'disk', []]);
});

test('a tap shown at once is not undone by a read that started before it', async () => {
  const roster = resource();
  const old = held();
  const reading = roster.run(old.work);
  roster.publish(['PRESENT']);
  old.finish(['UNMARKED']);
  await reading;
  assert.deepEqual(roster.getState().data, ['PRESENT']);
});

test('only one exclusive save runs, and a quiet read shows no loading status', async () => {
  const save = resource();
  const one = held();
  const first = save.run(one.work, { exclusive: true });
  assert.equal(await save.run(async () => 'second', { exclusive: true }), false);
  one.finish('first');
  await first;
  assert.equal(save.getState().data, 'first');
  const quiet = save.run(async () => 'quiet', { quiet: true });
  assert.equal(save.getState().status, 'success');
  await quiet;
  assert.equal(save.getState().data, 'quiet');
});

test('logging out forgets session data, and a read from before cannot bring it back', async () => {
  const dues = sessionResource();
  await dues.run(async () => 100);
  const late = held();
  const reading = dues.run(late.work);
  resetSession();
  late.finish(200);
  assert.equal(await reading, false);
  assert.deepEqual([dues.getState().status, dues.getState().data], ['idle', null]);
});

test('fields take a value or a change, and do not redraw for the same value', () => {
  const { store, setters } = createFields({ count: 1, name: '' });
  let draws = 0;
  store.subscribe(() => draws++);
  setters.count((n) => n + 1);
  setters.count((n) => n + 1);
  setters.name('');
  assert.deepEqual([store.getState().count, draws], [3, 2]);
});
