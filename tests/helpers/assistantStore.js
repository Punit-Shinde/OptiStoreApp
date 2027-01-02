/** A small shop for the Store Assistant tests: a database, the app store around it, and a record of every change. */
const crypto = require('crypto');
const { createLoader } = require('./loadModule');
const { createDatabase } = require('./database');

const STORE_ACTIONS = [
  'deleteProduct',
  'deleteCustomer',
  'deleteSupplier',
  'updateProduct',
  'updateCustomer',
  'updateSupplier',
  'adjustStock',
  'addProduct',
  'addCustomer',
  'addSupplier',
  'updateInvoiceStatus',
];
const TABLES = ['items', 'contacts', 'ledger_entries', 'transactions', 'staff', 'staff_attendance', 'cash_shifts'];

function createShop() {
  const db = createDatabase();
  const calls = [];
  const stubs = {
    react: {},
    'react-native': {},
    'expo-crypto': { randomUUID: () => crypto.randomUUID() },
    'expo-image-picker': {},
    'expo-image-manipulator': {},
    'expo-file-system/legacy': { documentDirectory: 'file:///doc/', getInfoAsync: async () => ({ exists: true }) },
  };
  const load = createLoader({
    stubs,
    replace: {
      'lib/db': { generateUUID: () => crypto.randomUUID(), getDatabase: async () => db, logAuditEvent: async () => {} },
    },
  });

  const products = [
    ['p1', '3D TOP', '3D-TOP-015', 360, 200, 50],
    ['p2', 'BAMBOO TOP', 'BMB-TOP-004', 300, 160, 1],
    ['p3', 'Seat and Cover', 'SC-1', 100, 80, 9],
    ['p4', 'Bell', 'BL-1', 0, 5, 9],
  ].map(([id, name, sku, sellingPrice, costPrice, stockQuantity]) => ({
    id,
    name,
    sku,
    sellingPrice,
    costPrice,
    stockQuantity,
    reorderLevel: 5,
    category: 'x',
    supplierId: '',
    supplierName: '',
  }));
  for (const p of products) {
    db.raw
      .prepare(
        "INSERT INTO items(id,name,sku,hsn_code,item_type,cost_price,selling_price,current_stock,created_at,updated_at) VALUES(?,?,?,'1','t',1,1,?,1,1)",
      )
      .run(p.id, p.name, p.sku, p.stockQuantity);
  }

  const addContact = (id, type, name) => {
    db.raw
      .prepare("INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES(?,?,?,'1',1,1)")
      .run(id, type, name);
    return { id, name, phone: '1', creditLimit: 1000, company: name };
  };
  db.raw.exec(
    `INSERT INTO staff VALUES('st','Asha','1','r','DAILY',50000,1,1);
     INSERT INTO cash_shifts(id,opened_at,opening_float,expected_cash) VALUES('sh',${Date.now() - 1000},200000,200000)`,
  );

  const store = {
    products,
    customers: [
      addContact('c1', 'CUSTOMER', 'Ravi Kumar'),
      addContact('c2', 'CUSTOMER', 'Ravi Shah'),
      addContact('c3', 'CUSTOMER', 'Meena'),
    ],
    suppliers: [addContact('s1', 'SUPPLIER', 'Apex Rubber')],
    invoices: [
      { id: 'i1', invoiceNumber: 'CE/26-27/0012', status: 'Pending', totalAmount: 10, customerName: 'x', items: [] },
      {
        id: 'i2',
        invoiceNumber: 'CE/26-27/0013',
        status: 'Paid',
        khataAmount: 5,
        totalAmount: 10,
        customerName: 'x',
        items: [],
      },
    ],
    featureFlags: { enableCashRegister: true, enableKhataCRM: true, enableStaffPayroll: true },
    businessProfile: { stateCode: '27', gstin: '27AAAAA0000A1Z5', defaultGstRate: 18 },
    businessConfig: { deductRawMaterialsOnSale: false },
  };
  for (const name of STORE_ACTIONS) {
    store[name] = async (...args) => {
      calls.push([name, ...args]);
    };
  }

  const { answerQuestion } = load('lib/storeAssistant');
  const snapshot = () => JSON.stringify(TABLES.map((t) => db.raw.prepare(`SELECT * FROM ${t}`).all())) + calls.length;

  /** Asks, and checks that nothing changed before a confirmation. Returns one line that shows the whole answer. */
  const ask = async (question) => {
    const before = snapshot();
    const answer = await answerQuestion(question, db, store);
    if (snapshot() !== before) throw new Error(`"${question}" changed the records before it was confirmed`);
    const text = answer.confirm
      ? [answer.confirm.title, ...answer.confirm.lines].join(' | ')
      : `TEXT ${answer.text.replace(/\n/g, ' / ')}${answer.actions ? ` [${answer.actions.map((a) => a.question || a.label)}]` : ''}`;
    return { text, confirm: answer.confirm };
  };

  return { db, store, calls, stubs, load, ask, addContact };
}

module.exports = { createShop };
