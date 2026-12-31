const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createLoader } = require('./helpers/loadModule');
const { createDatabase } = require('./helpers/database');

const LEDGER = [
  ['tea', null, 'EXPENSE', 'DEBIT', 'Tea for staff'],
  ['upi', null, 'EXPENSE', 'DEBIT', 'Rent: cash box [UPI]'],
  ['cr', 'c', 'RECEIVABLE', 'DEBIT', 'will pay cash'],
  ['pay', 'c', 'RECEIVABLE', 'CREDIT', 'Khata clearance via CASH'],
  ['k1', 's', 'PAYABLE', 'DEBIT', 'Kaccha Slip Memo #1 (Unpaid/Due)'],
  ['k2', 's', 'EXPENSE', 'DEBIT', 'Kaccha Slip Memo #2 (Paid from Till Cash)'],
  ['v', null, 'EXPENSE', 'DEBIT', 'Cash Drawer Shortage Variance (Shift Audit)'],
];

/** A backup made by an old version of the app, with the mistakes that version saved. */
function writeOldBackup(file) {
  const old = createDatabase(file, { isOldVersion: true }).raw;
  old
    .prepare(
      "INSERT INTO items(id,name,sku,hsn_code,item_type,cost_price,selling_price,image_path,created_at,updated_at) VALUES('a','a','RICE-5KG','1006','t',1,1,?,1,1)",
    )
    .run(`meta:${JSON.stringify({ imageUrl: 'media/products/keep.webp' })}`);
  old.exec(`
    INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES('s','SUPPLIER','Sup','1',1,1),('c','CUSTOMER','Cus','1',1,1);
    INSERT INTO transactions(id,invoice_number,financial_year,transaction_type,total_amount,tax_amount,net_payable,payment_mode,created_at,updated_at)
      VALUES('t','OLD/1','26','SALE',1,0,1,'CASH',1,1);
    INSERT INTO transaction_items VALUES('ti','t','a','a','RICE-5KG',1,1,0,0,0,1,1,0,1);
    INSERT INTO app_config VALUES('local_account','OLDPASS'),('business_profile','shop');
  `);
  const addEntry = old.prepare(
    'INSERT INTO ledger_entries(id,contact_id,account_category,entry_type,amount,notes,created_at) VALUES(?,?,?,?,100,?,1)',
  );
  for (const entry of LEDGER) addEntry.run(...entry);
  old.close();
}

test('restoring a backup, repairing old records, and selling afterwards', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'optistore-test-'));
  const deletedFiles = [];
  const load = createLoader({
    stubs: {
      'expo-crypto': { randomUUID: () => crypto.randomUUID() },
      'expo-file-system/legacy': {
        documentDirectory: 'file:///doc/',
        getInfoAsync: async () => ({ exists: true }),
        readDirectoryAsync: async (uri) => (uri.includes('products') ? ['keep.webp', 'orphan.webp'] : []),
        deleteAsync: async (uri) => {
          deletedFiles.push(uri);
        },
      },
    },
  });
  const db = createDatabase(path.join(folder, 'live.db'));
  t.after(() => {
    db.raw.close();
    fs.rmSync(folder, { recursive: true });
  });
  db.raw.exec(`
    INSERT INTO app_config VALUES('local_account','MYPASS'),('data_fixes_v1','1');
    INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES('z','CUSTOMER','Gone','1',1,1);
    INSERT INTO ledger_entries(id,contact_id,account_category,entry_type,amount,created_at) VALUES('zz','z','RECEIVABLE','DEBIT',1,1);
  `);
  const all = (sql) =>
    db.raw
      .prepare(sql)
      .all()
      .map((row) => ({ ...row }));
  const { restoreFromDatabaseFile } = load('lib/restoreEngine');
  const uri = (name) => `file://${encodeURI(path.join(folder, name).replace(/\\/g, '/'))}`;

  await t.test('a file that is not a backup is refused and changes nothing', async () => {
    fs.writeFileSync(path.join(folder, 'junk.db'), 'not a database at all');
    await assert.rejects(restoreFromDatabaseFile(db, uri('junk.db')), {
      message: 'This file is not a valid OptiStore backup.',
    });
    assert.deepEqual(all('SELECT name FROM contacts'), [{ name: 'Gone' }]);
  });

  await t.test('an old backup is restored, but this phone keeps its password', async () => {
    writeOldBackup(path.join(folder, 'old.db'));
    await restoreFromDatabaseFile(db, uri('old.db'));
    assert.deepEqual(all('SELECT name FROM contacts ORDER BY name'), [{ name: 'Cus' }, { name: 'Sup' }]);
    assert.deepEqual(
      all("SELECT value FROM app_config WHERE key IN('local_account','business_profile') ORDER BY key"),
      [{ value: 'shop' }, { value: 'MYPASS' }],
    );
    assert.deepEqual(all('PRAGMA foreign_keys'), [{ foreign_keys: 1 }]);
    assert.deepEqual(all('PRAGMA foreign_key_check'), []);
  });

  await t.test('mistakes from old versions are repaired', async () => {
    assert.deepEqual(all('SELECT hsn_code_snapshot h FROM transaction_items'), [{ h: '1006' }]);
    assert.deepEqual(all("SELECT id FROM ledger_entries WHERE payment_mode='CASH' ORDER BY id"), [
      { id: 'k2' },
      { id: 'pay' },
      { id: 'tea' },
    ]);
    assert.deepEqual(all("SELECT entry_type e FROM ledger_entries WHERE id='k1'"), [{ e: 'CREDIT' }]);
    assert.equal((await load('lib/khataEngine').getContactBalances(db, 'SUPPLIER'))[0].calculatedBalance, 100);
  });

  await t.test('only photos that no product uses are removed', async () => {
    await load('lib/mediaEngine').purgeOrphanMediaFiles(db);
    assert.deepEqual(deletedFiles, ['file:///doc/media/products/orphan.webp']);
  });

  await t.test('a discounted split sale is saved as pending and uses up ingredients', async () => {
    db.raw.exec('UPDATE items SET current_stock=10');
    const line = {
      itemId: 'a',
      name: 'a',
      hsn: '1006',
      costPrice: 1,
      sellingPrice: 36000,
      cgstRate: 900,
      sgstRate: 900,
      igstRate: 1800,
      qty: 1,
    };
    const sale = {
      isInterState: false,
      mode: 'SPLIT',
      cashPaid: 20000,
      upiPaid: 21300,
      khataAdded: 0,
      upiRef: 'PENDING',
      items: [line],
      discount: 1000,
      rawMaterials: [{ itemId: 'a', qty: 2 }],
      meta: { customerName: 'Neha' },
    };
    await load('lib/checkoutEngine').executeBulletproofCheckout(db, sale, { enableCashRegister: false });
    assert.deepEqual(all("SELECT status,net_payable n FROM transactions WHERE id!='t'"), [
      { status: 'PENDING_UPI', n: 41300 },
    ]);
    assert.deepEqual(all('SELECT current_stock c FROM items'), [{ c: 7 }]);
  });
});
