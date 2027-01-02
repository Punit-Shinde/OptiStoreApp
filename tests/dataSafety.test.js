const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');
const { openApp } = require('./helpers/appStore');

test('damaged details do not hide the shop, and are kept aside', async () => {
  const phone = openApp();
  await phone.start();
  await phone.app().addCustomer({ name: 'Ravi', phone: '9', email: 'r@x.com', address: '', status: 'Active' });
  await phone.app().signup('me@shop.com', 'Asha', 'Asha Store', 'secret1');
  for (const key of ['contacts_metadata', 'transactions_metadata', 'business_profile'])
    phone.raw.prepare('UPDATE app_config SET value = ? WHERE key = ?').run('{"broken', key);
  phone.raw.exec("INSERT OR IGNORE INTO app_config VALUES('transactions_metadata', '{\"broken')");

  const { openApp: open } = require('./helpers/appStore');
  const later = open(phone.raw);
  await later.start();
  assert.equal(later.app().isAuthenticated, true);
  assert.deepEqual(
    later.app().customers.map((c) => c.name),
    ['Ravi'],
  );
  assert.deepEqual(later.alerts, ['Some Details Are Damaged']);
  assert.equal(later.config('contacts_metadata_damaged'), '{"broken');
  // Saving works again
  await later.app().addCustomer({ name: 'Meena', phone: '8', email: '', address: '', status: 'Active' });
  assert.equal(later.app().customers.length, 2);
});

test('a start that fails asks to try again, and is not a logged out app', async (t) => {
  t.mock.method(console, 'error', () => {});
  const phone = openApp();
  await phone.start();
  await phone.app().signup('me@shop.com', 'Asha', 'Asha Store', 'secret1');
  const later = openApp(phone.raw);
  const { getAllAsync } = later.db;
  later.db.getAllAsync = async (sql, p) => {
    if (sql.includes('FROM contacts')) throw new Error('disk busy');
    return getAllAsync(sql, p);
  };
  await later.start();
  assert.equal(later.app().startFailed, true);
  later.db.getAllAsync = getAllAsync;
  await later.start();
  assert.equal(later.app().startFailed, false);
  assert.equal(later.app().isAuthenticated, true);
});

test('Delete All Data leaves no names and no photos', async () => {
  const phone = openApp();
  await phone.start();
  await phone.app().signup('me@shop.com', 'Asha', 'Asha Store', 'secret1');
  await phone.app().addCustomer({ name: 'Zubeida', phone: '9', email: '', address: '', status: 'Active' });
  phone.raw.exec(
    "INSERT INTO sync_outbox(mutation_id,table_name,record_id,action,payload,created_at,sync_status) VALUES('1','t','1','INSERT','Zubeida',1,'PENDING');" +
      "INSERT INTO app_config VALUES('contacts_metadata_damaged','Zubeida')",
  );
  await phone.app().clearAllData();
  const tables = phone.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
  for (const { name } of tables)
    assert.ok(!JSON.stringify(phone.raw.prepare(`SELECT * FROM ${name}`).all()).includes('Zubeida'), name);
  assert.deepEqual(phone.removedFiles, ['file:///doc/media/products/a.webp', 'file:///doc/media/receipts/b.webp']);
  // The owner stays logged in with the same account
  assert.ok(phone.config('local_account'));
});

/** Google Drive with real files behind it. `breakAt` makes one step fail. */
function drive(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'optistore-drive-'));
  const local = (uri) => path.join(folder, path.basename(uri));
  const state = { files: [], breakAt: '', folder };
  const db = createDatabase(path.join(folder, 'live.db'));
  t.after(() => {
    db.raw.close();
    fs.rmSync(folder, { recursive: true });
  });
  const json = (body, headers = {}) => ({
    ok: true,
    status: 200,
    json: async () => body,
    headers: new Map(Object.entries(headers)),
  });
  t.mock.method(globalThis, 'fetch', async (url, { method = 'GET', body } = {}) => {
    if (method === 'GET') {
      const name = decodeURIComponent(url).match(/name='(.*?)'/)?.[1];
      const list = state.files.filter((f) => !name || f.name === name);
      return json({
        files: list
          .sort((a, b) => b.at - a.at)
          .map((f) => ({ id: f.id, modifiedTime: new Date(f.at).toISOString(), size: String(f.data.length) })),
      });
    }
    if (!url.includes('/upload/')) {
      // The old way: an empty file first
      const id = `f${state.files.length}`;
      state.files.push({ id, name: JSON.parse(body).name, at: Date.now(), data: Buffer.alloc(0) });
      return json({ id });
    }
    const id = url.match(/files\/(\w+)/)?.[1] ?? '';
    return json({}, { location: `https://upload/${id}|${JSON.parse(body || '{}').name ?? ''}` });
  });
  const load = createLoader({
    stubs: {
      '@react-native-google-signin/google-signin': {
        GoogleSignin: {
          configure() {},
          hasPlayServices: async () => true,
          getCurrentUser: async () => ({}),
          getTokens: async () => ({ accessToken: 'x' }),
        },
      },
      'expo-file-system/legacy': {
        cacheDirectory: `${folder.replace(/\\/g, '/')}/`,
        FileSystemUploadType: { BINARY_CONTENT: 0 },
        deleteAsync: async (uri) => fs.rmSync(local(uri), { force: true }),
        getInfoAsync: async (uri) => ({ exists: fs.existsSync(local(uri)), size: fs.statSync(local(uri)).size }),
        uploadAsync: async (url, uri) => {
          if (state.breakAt === 'upload') throw new Error('no network');
          const data = fs.readFileSync(local(uri));
          const [id, name] = url.startsWith('https://upload/')
            ? url.slice(15).split('|')
            : [url.match(/files\/(\w+)/)[1]];
          const old = state.files.find((f) => f.id === id);
          if (old) Object.assign(old, { data, at: Date.now() });
          else state.files.push({ id: `f${state.files.length}`, name, at: Date.now(), data });
          return { status: 200, body: JSON.stringify({ id, size: String(data.length) }) };
        },
        downloadAsync: async (url, uri) => {
          const file = state.files.find((f) => url.includes(`files/${f.id}?`));
          fs.writeFileSync(local(uri), file.data);
          return { status: 200 };
        },
      },
    },
  });
  return { db, state, ...load('lib/backupEngine') };
}
const addCustomer = (db, name) =>
  db.raw
    .prepare("INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES(?,'CUSTOMER',?,'1',1,1)")
    .run(name, name);

test('a backup that fails halfway leaves no empty file, and never holds the password', async (t) => {
  const { db, state, executeSafeCloudBackup } = drive(t);
  db.raw.exec("INSERT INTO app_config VALUES('local_account','SECRETHASH'),('recovery_code_unsaved','SECRETCODE')");
  state.breakAt = 'upload';
  await assert.rejects(executeSafeCloudBackup(db), /no network/);
  assert.deepEqual(state.files, []);

  state.breakAt = '';
  await executeSafeCloudBackup(db);
  assert.equal(state.files.length, 1);
  assert.ok(state.files[0].data.length > 1000);
  assert.ok(!state.files[0].data.includes('SECRETHASH') && !state.files[0].data.includes('SECRETCODE'));
  // This phone still has its password, and a second backup that day takes the place of the first
  assert.equal(db.raw.prepare("SELECT value FROM app_config WHERE key='local_account'").get().value, 'SECRETHASH');
  await executeSafeCloudBackup(db);
  assert.equal(state.files.length, 1);
});

test('restore skips empty and damaged backups', async (t) => {
  const { db, state, executeSafeCloudBackup, restoreLatestCloudBackup } = drive(t);
  addCustomer(db, 'Ravi');
  await executeSafeCloudBackup(db);
  const good = state.files[0];
  good.at = 1000;
  state.files.push({ id: 'junk', name: 'x', at: 2000, data: Buffer.from('not a database') });
  state.files.push({ id: 'empty', name: 'y', at: 3000, data: Buffer.alloc(0) });
  db.raw.exec("UPDATE contacts SET name = 'Changed'");

  const result = await restoreLatestCloudBackup(db);
  assert.equal(db.raw.prepare('SELECT name FROM contacts').get().name, 'Ravi');
  assert.equal(result.madeAt.getTime(), 1000);
  assert.equal(result.skippedNewer, true);

  state.files = state.files.filter((f) => f !== good);
  await assert.rejects(restoreLatestCloudBackup(db), /None of the backups/);
  state.files = [];
  await assert.rejects(restoreLatestCloudBackup(db), /No backup was found/);
});

test('store details that would spoil a bill are refused', () => {
  const { storeDetailProblem } = createLoader()('lib/storeDetails');
  const ok = { phone: '', gstin: '', upiId: '', stateCode: '27' };
  const wrong = (change, saved) => storeDetailProblem({ ...ok, ...change }, saved)?.field;
  assert.equal(wrong({}), undefined);
  for (const phone of ['9876543210', '+91 98765 43210', '098765-43210', '022 2345 6789', '1800 123 4567'])
    assert.equal(wrong({ phone }), undefined, phone);
  for (const phone of ['12', '98765', '98765432109876']) assert.equal(wrong({ phone }), 'phone', phone);
  for (const upiId of ['shop@upi', 'a.b-c_1@okhdfcbank', '9876543210@ybl']) assert.equal(wrong({ upiId }), undefined);
  for (const upiId of ['nonsense', 'shop@', '@upi', 'shop@gmail.com', 'my shop@upi'])
    assert.equal(wrong({ upiId }), 'upiId');
  assert.equal(wrong({ gstin: '27AAPFU0939F1ZV' }), undefined);
  assert.equal(wrong({ gstin: '27AAPFU0939F1ZV', stateCode: '24' }), 'stateCode');
  assert.equal(wrong({ gstin: '12' }), 'gstin');
  // Details saved by an older version do not stop other changes
  assert.equal(wrong({ phone: '12' }, { phone: '12' }), undefined);
});
