const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');

const { calculateCartTotals } = createLoader()('lib/cartTotals');
const random = (max) => 1 + Math.floor(Math.random() * max);

test('₹360 less ₹10 at 18% GST is ₹413', () => {
  const line = { sellingPrice: 36000, qty: 1, cgstRate: 900, sgstRate: 900, igstRate: 1800 };
  assert.equal(calculateCartTotals([line], 1000, false).netPayable, 41300);
});

test('20,000 random carts add up to the paisa', () => {
  for (let run = 0; run < 20000; run++) {
    const items = Array.from({ length: 1 + (run % 6) }, () => ({
      sellingPrice: random(99999),
      qty: random(9),
      cgstRate: 250,
      sgstRate: 250,
      igstRate: 500,
    }));
    const totals = calculateCartTotals(items, Math.random() * 200000, run % 2 > 0);
    const sum = (key) => totals.lines.reduce((n, line) => n + line[key], 0);
    assert.equal(sum('taxableAmount'), totals.taxable);
    assert.equal(sum('lineTotal'), totals.netPayable);
    assert.ok(totals.netPayable >= 0 && totals.lines.every((line) => line.taxableAmount >= 0));
  }
});
