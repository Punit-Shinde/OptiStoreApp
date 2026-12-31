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
