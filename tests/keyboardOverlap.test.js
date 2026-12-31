const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { keyboardOverlap } = createLoader()('lib/keyboardOverlap');

test('the search box is lifted only by what the keyboard covers', () => {
  // Sizes read from a Motorola Edge 60 Stylus
  assert.equal(keyboardOverlap(964, 594), 370, 'the keyboard lies over the window');
  assert.equal(keyboardOverlap(594, 594), 0, 'the phone shrank the window');
  assert.equal(keyboardOverlap(570, 594), 0, 'never pulls the box down');
});
