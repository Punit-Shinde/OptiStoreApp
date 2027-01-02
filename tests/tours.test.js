const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { openApp } = require('./helpers/appStore');

const load = createLoader();
const { placeTour, holeFor, scrollFor } = load('lib/tourLayout');

const ON = {
  enableCashRegister: true,
  enableInventoryBOM: true,
  enableKhataCRM: true,
  enableStaffPayroll: true,
  enableGSTEngine: true,
};
const SMALL = { width: 320, height: 568 };
const SAFE = { top: 24, bottom: 16 };
const area = ({ width, height }) => width * height;
const overlap = (a, b) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** Buttons all over a small phone */
const TARGETS = {
  header: { x: 260, y: 30, width: 48, height: 48 },
  middle: { x: 16, y: 256, width: 288, height: 56 },
  corner: { x: 248, y: 484, width: 56, height: 56 },
  'over the edge': { x: -20, y: 540.5, width: 80.4, height: 60 },
};

test('the card is always on a small screen, with room to read, and beside the button', () => {
  for (const [name, target] of Object.entries(TARGETS)) {
    const { card, hole } = placeTour(target, SMALL, SAFE);
    assert.ok(card.x >= 0 && card.x + card.width <= SMALL.width, name);
    assert.ok(card.y >= SAFE.top && card.y + card.height <= SMALL.height - SAFE.bottom, name);
    assert.ok(card.height >= 180, name);
    assert.equal(overlap(card, hole), 0, name);
  }
  assert.equal(placeTour(TARGETS.header, SMALL, SAFE).align, 'flex-start');
  assert.equal(placeTour(TARGETS.corner, SMALL, SAFE).align, 'flex-end');
});

test('the dim parts cover everything but the button, and never twice', () => {
  for (const [name, target] of Object.entries(TARGETS)) {
    const { shade, hole } = placeTour(target, SMALL, SAFE);
    const parts = [hole, ...shade];
    assert.equal(shade.length, 4, name);
    assert.equal(
      parts.reduce((sum, part) => sum + area(part), 0),
      area(SMALL),
      name,
    );
    parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => assert.equal(overlap(a, b), 0, name)));
    for (const part of parts) assert.ok(part.width >= 0 && part.height >= 0, name);
  }
});

test('a missing button puts the card in the centre of a dim screen', () => {
  const away = { x: 20, y: 900, width: 100, height: 40 };
  for (const target of [null, away]) {
    const { hole, shade, card, align } = placeTour(target, SMALL, SAFE);
    assert.equal(hole, null);
    assert.equal(align, 'center');
    assert.deepEqual(shade, [{ x: 0, y: 0, ...SMALL }]);
    assert.ok(card.height > 400);
  }
  assert.equal(holeFor(away, SMALL), null);
});

test('a button that fills the screen still leaves the whole card on it', () => {
  const { card, align } = placeTour({ x: 0, y: 60, width: 320, height: 480 }, SMALL, SAFE);
  assert.equal(align, 'flex-end');
  assert.ok(card.y >= SAFE.top && card.y + card.height <= SMALL.height - SAFE.bottom);
});

test('scrolls only to a button that is out of view', () => {
  const view = { x: 0, y: 80, width: 320, height: 488 };
  const button = (y) => ({ x: 16, y, width: 288, height: 60 });
  assert.equal(scrollFor(button(200), view, 120, 88), null);
  // Below the view, and behind the corner buttons
  const y = scrollFor(button(980), view, 900, 88);
  assert.ok(900 - y >= 0 && 900 - y + 60 <= 488 - 88);
  assert.notEqual(scrollFor(button(500), view, 420, 88), null);
  // Scrolled past it
  assert.equal(scrollFor(button(-100), view, 10, 88), 0);
  // In the fixed header, which does not scroll
  assert.equal(scrollFor(button(10), view, -70, 88), null);
});

const firstDay = (flags = {}, isDrawerOpen = false) =>
  load('lib/tours')
    .toursFor({ flags: { ...ON, ...flags }, isDrawerOpen })
    .find((tour) => tour.id === 'firstDay')
    .steps.map((step) => step.target);

test('First Day goes from the welcome to where to see it again', () => {
  assert.deepEqual(firstDay(), [
    undefined,
    'corner.menu',
    'stock.add',
    'home.drawer',
    'billing.quick',
    'corner.search',
    'corner.assistant',
    'header.account',
  ]);
});

test('First Day leaves out the drawer when it is turned off or already open', () => {
  assert.ok(!firstDay({ enableCashRegister: false }).includes('home.drawer'));
  assert.ok(!firstDay({}, true).includes('home.drawer'));
  assert.equal(firstDay({}, true).length, firstDay().length - 1);
});

test('a tour without steps for this store is left out', () => {
  const { toursFor } = load('lib/tours');
  const tours = toursFor({ flags: { ...ON, enableKhataCRM: false }, isDrawerOpen: false });
  assert.ok(!tours.some((tour) => tour.id === 'khata'));
  for (const tour of tours) assert.ok(tour.steps.length, tour.id);
});

test('damaged notes about seen tours count as none', () => {
  const { parseSeen } = openApp().load('lib/tourProgress');
  for (const saved of [null, '', '{oops', 'null', '5', '{"firstDay":1}', '"firstDay"'])
    assert.deepEqual(parseSeen(saved), []);
  assert.deepEqual(parseSeen('["stock", 7, null, "gone", "stock"]'), ['stock']);
});

test('First Day is offered once, to a store without bills, and counts as seen when it ends', async () => {
  const phone = openApp();
  await phone.start();
  const { beginTour, endTour, isFirstDayDue, readSeenTours } = phone.load('lib/tourProgress');
  const { runningTour } = phone.load('lib/tours');
  assert.deepEqual([await isFirstDayDue(0), await isFirstDayDue(3)], [true, false]);

  await beginTour('firstDay', ON, () => false);
  assert.equal(runningTour.getState().tour, null);

  await beginTour('firstDay', ON);
  assert.equal(runningTour.getState().tour.id, 'firstDay');
  assert.deepEqual(await readSeenTours(), ['firstDay']);
  // Closing the app in the middle does not use it up
  assert.equal(await isFirstDayDue(0), true);
  endTour();
  await new Promise((done) => setImmediate(done));
  assert.equal(runningTour.getState().tour, null);
  assert.equal(await isFirstDayDue(0), false);
});

test('a damaged list does not stop a tour, and an open drawer is not explained', async () => {
  const phone = openApp();
  await phone.start();
  phone.raw.prepare('INSERT OR REPLACE INTO app_config VALUES(?, ?)').run('tours_seen', '{oops');
  phone.raw
    .prepare(
      "INSERT INTO cash_shifts (id, opened_at, opening_float, expected_cash, status) VALUES ('s', 1, 0, 0, 'OPEN')",
    )
    .run();
  const { beginTour } = phone.load('lib/tourProgress');
  const { runningTour } = phone.load('lib/tours');
  await beginTour('firstDay', ON);
  assert.ok(!runningTour.getState().tour.steps.some((step) => step.target === 'home.drawer'));
  assert.equal(phone.config('tours_seen'), '["firstDay"]');
});
