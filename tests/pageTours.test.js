const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createLoader, SRC } = require('./helpers/loadModule');

const { TOURS, toursFor } = createLoader()('lib/tours');

const ON = {
  enableCashRegister: true,
  enableInventoryBOM: true,
  enableKhataCRM: true,
  enableStaffPayroll: true,
  enableGSTEngine: true,
};
const PAGES = ['home', 'billing', 'stock', 'khata', 'cash', 'staff', 'accounts', 'reports'];
const pageTours = TOURS.filter((tour) => PAGES.includes(tour.id));
const pageSteps = pageTours.flatMap((tour) => tour.steps);
/** The targets of one tour, as a store with these features sees it */
const targetsOf = (id, flags = {}, isDrawerOpen = true) =>
  toursFor({ flags: { ...ON, ...flags }, isDrawerOpen })
    .find((tour) => tour.id === id)
    ?.steps.map((step) => step.target);

const source = fs
  .readdirSync(SRC, { recursive: true })
  .filter((file) => /\.tsx$/.test(file))
  .map((file) => fs.readFileSync(path.join(SRC, file), 'utf8'))
  .join('\n');
const isMarked = (id) => source.includes(`tourRef('${id}')`);
const hasScroller = (page) => source.includes(`tourScrollRef('${page}.scroll')`);

test('every page tour has steps, and each one has its page and button', () => {
  assert.deepEqual(
    pageTours.map((tour) => tour.id),
    PAGES,
  );
  for (const tour of pageTours) assert.ok(tour.steps.length, tour.id);
  for (const step of pageSteps) {
    assert.ok(step.tab, step.title);
    assert.ok(step.target, step.title);
  }
});

test('every button in the page tours is marked on a page', () => {
  assert.deepEqual(
    pageSteps.map((step) => step.target).filter((id) => !isMarked(id)),
    [],
  );
});

test('every page in the tours can scroll to its buttons', () => {
  const pages = new Set(pageSteps.map((step) => step.target.split('.')[0]));
  // The corner buttons stay in place
  pages.delete('corner');
  assert.deepEqual(
    [...pages].filter((page) => !hasScroller(page)),
    [],
  );
});

test('steps are short and have no long dashes', () => {
  for (const { title, text } of pageSteps) {
    assert.ok(title.length <= 30, title);
    assert.doesNotMatch(title + text, /[\u2013\u2014]/);
  }
});

test('features that are turned off are left out', () => {
  assert.ok(targetsOf('home').includes('home.drawer'));
  assert.ok(!targetsOf('home', { enableCashRegister: false }).includes('home.drawer'));
  assert.ok(targetsOf('home').includes('home.udhar'));
  assert.ok(!targetsOf('home', { enableKhataCRM: false }).includes('home.udhar'));
  assert.equal(targetsOf('khata', { enableKhataCRM: false }), undefined);
  assert.equal(targetsOf('cash', { enableCashRegister: false }), undefined);
  assert.equal(targetsOf('staff', { enableStaffPayroll: false }), undefined);
});

test('the Stock tabs are explained once, with raw materials only when they are on', () => {
  const tabsText = (enableInventoryBOM) => {
    const stock = toursFor({ flags: { ...ON, enableInventoryBOM }, isDrawerOpen: true }).find((x) => x.id === 'stock');
    const steps = stock.steps.filter((step) => step.target === 'stock.tabs');
    assert.equal(steps.length, 1);
    return steps[0].text;
  };
  assert.match(tabsText(true), /raw materials/);
  assert.doesNotMatch(tabsText(false), /raw materials/);
});

test('Cash shows how to open a closed drawer, and how to use an open one', () => {
  assert.deepEqual(targetsOf('cash', {}, false), ['cash.open']);
  assert.deepEqual(targetsOf('cash', {}, true), ['cash.in', 'cash.out', 'cash.count']);
});
