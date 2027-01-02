const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');

const { arrangeContacts } = createLoader()('lib/contactList');

const people = [
  { id: '1', name: 'Ravi Auto', phone: '+91 98765 43210', gstin: '27AAAAA0000A1Z5', due: 500 },
  { id: '2', name: 'asha Traders', phone: '', company: 'Asha and Sons', due: 0 },
  { id: '3', name: 'Meena', phone: '90000 11111', due: 90000 },
  { id: '4', name: 'Binod', phone: '90000 22222', due: -200 },
];
const ids = (view) =>
  arrangeContacts(people, (p) => p.due, { query: '', filter: 'all', sort: 'newest', ...view })
    .map((p) => p.id)
    .join('');

test('contacts are found by name, company, GSTIN and phone however it is spaced', () => {
  assert.equal(ids({ query: ' RAVI ' }), '1');
  assert.equal(ids({ query: 'sons' }), '2');
  assert.equal(ids({ query: '27aaaaa' }), '1');
  assert.equal(ids({ query: '9876543210' }), '1');
  assert.equal(ids({ query: '90000 1' }), '3');
  assert.equal(ids({ query: 'zzz' }), '');
});

test('the due filter leaves out people who owe nothing or paid in advance', () => {
  assert.equal(ids({ filter: 'due' }), '13');
  assert.equal(ids({ filter: 'due', query: 'meena' }), '3');
});

test('sorting does not change the list it was given', () => {
  assert.equal(ids({ sort: 'due' }), '3124');
  assert.equal(ids({ sort: 'name' }), '2431');
  assert.equal(people.map((p) => p.id).join(''), '1234');
});
