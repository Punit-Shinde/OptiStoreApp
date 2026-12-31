const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { backupReminderTime, describeAlerts, planAlerts } = createLoader()('lib/storeAlerts');

const needs = { lowStock: ['Chain', 'Seat', 'Mirror', 'Horn'], pendingBills: 1, backupOverdue: true };

test('each kind of alert says what is wrong and counts on the app icon', () => {
  const alerts = describeAlerts(needs);
  assert.deepEqual(
    alerts.map((a) => [a.title, a.count]),
    [
      ['4 items are low on stock', 4],
      ['1 UPI bill is not marked paid', 1],
      ['Backup is overdue', 1],
    ],
  );
  assert.equal(alerts[0].body, 'Chain, Seat, Mirror and 1 more');
  assert.deepEqual(describeAlerts({ lowStock: [], pendingBills: 0, backupOverdue: false }), []);
});

test('an alert shows again only when it changes or on a new day, and goes when it is solved', () => {
  const alerts = describeAlerts(needs);
  const first = planAlerts(null, alerts, '2026-12-31');
  assert.equal(first.show.length, 3);
  assert.equal(planAlerts(first.next, alerts, '2026-12-31').show.length, 0);
  assert.equal(planAlerts(first.next, alerts, '2027-01-01').show.length, 3);
  const later = planAlerts(first.next, describeAlerts({ ...needs, pendingBills: 2, lowStock: [] }), '2026-12-31');
  assert.deepEqual(
    later.show.map((a) => a.id),
    ['alert-upi'],
  );
  assert.deepEqual(later.remove, ['alert-stock']);
});

test('the backup reminder never rings at night', () => {
  const at = (hour) => backupReminderTime(new Date(2026, 11, 30, hour, 30).getTime());
  assert.deepEqual([at(3).getDate(), at(3).getHours()], [30, 10]);
  assert.deepEqual([at(14).getDate(), at(14).getHours()], [30, 14]);
  assert.deepEqual([at(23).getDate(), at(23).getHours()], [31, 10]);
});
