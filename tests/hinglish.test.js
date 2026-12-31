const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { collect } = require('./helpers/uiText');

const load = createLoader({ stubs: { react: { createContext: () => ({}), useContext: () => 'hinglish' } } });
const { inHinglish, useTranslate } = load('lib/translate');
const { HINGLISH } = load('lib/hinglish');

/** Said the same way in Hinglish */
const SAME = new Set(require('./helpers/sameInHinglish.json'));

test('every text on screen has Hinglish', () => {
  const missing = [...collect()].filter(([text]) => !SAME.has(text) && inHinglish(text) === text);
  assert.deepEqual(
    missing.map(([text, place]) => `${place}  ${text}`),
    [],
    'Add these to src/lib/hinglish.ts, or to tests/helpers/sameInHinglish.json when Hinglish says the same',
  );
});

test('each Hinglish text keeps every value', () => {
  for (const [english, hinglish] of Object.entries(HINGLISH)) {
    const values = (english.match(/\{\}/g) ?? []).length;
    const used = hinglish.match(/\{\d?\}/g) ?? [];
    assert.equal(used.length, values, english);
    if (hinglish.includes('{1}')) assert.equal(new Set(used).size, values, english);
  }
});

test('puts names and amounts in the right place', () => {
  assert.equal(inHinglish('₹500.00 received from Ravi Auto.'), 'Ravi Auto se ₹500.00 mila.');
  assert.equal(inHinglish('Low (3)'), 'Kam (3)');
  assert.equal(inHinglish('Add Stock\nProfit'), 'Stock Jodein\nMunafa');
  assert.equal(
    inHinglish('You made 3 bills today worth ₹90.00 (with GST):'),
    'Aaj 3 bill bane, total ₹90.00 (GST ke saath):',
  );
  // A $ in a name is not a command
  assert.equal(inHinglish('Delete A$&B?'), 'A$&B ko delete karein?');
});

test('leaves names and numbers alone', () => {
  for (const text of ['3D TOP', 'Ravi Auto Parts', '₹1,200.00', 'constructor', ''])
    assert.equal(inHinglish(text), text);
  assert.equal(useTranslate()(undefined), undefined);
});
