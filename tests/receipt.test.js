const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');

const anything = new Proxy({}, { get: () => () => {} });
const { generateReceiptText, DEFAULT_PRINTER_CONFIG } = createLoader({
  stubs: { 'react-native': anything, 'expo-sharing': anything, 'expo-file-system/legacy': anything },
  replace: { 'lib/db': anything, 'lib/customAlert': anything },
})('lib/printerEngine');

const item = (name, quantity, price) => ({ name, quantity, price, total: quantity * price, hsnCode: '87149990' });
const BILL = {
  invoiceNumber: '26-27/0001',
  date: '2026-12-31',
  customerName: 'A',
  items: [item('ACTIVA IMPORTED SEAT COVER', 1, 299), item('Bell', 1250, 12345.5), item('Bolt', 2.5, 8)],
  subtotal: 1,
  discount: 5,
  tax: 1,
  totalAmount: 2,
  paymentMethod: 'Cash',
};

for (const [paper, columnWidth] of [
  ['58mm', 32],
  ['80mm', 48],
]) {
  for (const rupeeSymbolMode of ['fallback_rs', 'wpc1252']) {
    test(`every line fits ${paper} paper (${rupeeSymbolMode})`, () => {
      const receipt = generateReceiptText(
        BILL,
        { tradeName: 'T' },
        { ...DEFAULT_PRINTER_CONFIG, columnWidth, rupeeSymbolMode },
      );
      assert.ok(receipt.includes('Bell'));
      assert.deepEqual(
        receipt.split('\n').filter((line) => line.length > columnWidth),
        [],
      );
    });
  }
}

test('a store without a GSTIN prints a plain bill', () => {
  const print = (bill, profile) =>
    generateReceiptText({ ...BILL, ...bill }, { tradeName: 'T', ...profile }, DEFAULT_PRINTER_CONFIG);
  const plain = print({ tax: 0, sellerGstin: '' }, {});
  assert.ok(plain.includes('Computer Generated Bill'));
  assert.ok(!/TAX|GSTIN/i.test(plain));
  // Registering later does not change a bill that was made before
  const gstin = '27AAAAA0000A1Z5';
  assert.ok(!print({ tax: 0, sellerGstin: '' }, { gstin }).includes(gstin));
  assert.ok(print({ tax: 0, sellerGstin: gstin }, { gstin }).includes('Computer Generated Tax Invoice'));
  // A bill that did charge GST still says so
  assert.ok(print({ tax: 1, sellerGstin: '' }, {}).includes('Computer Generated Tax Invoice'));
});
