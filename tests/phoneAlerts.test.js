const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');

/** A pretend phone: what is in its status bar, what is set for later, and the number on the icon */
function createPhone({ granted = false, allows = true, expoGo = false } = {}) {
  const phone = { shown: new Map(), later: new Map(), badge: 0, asked: 0 };
  const config = {};
  const api = {
    AndroidImportance: { LOW: 4, DEFAULT: 5 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    setNotificationHandler() {},
    setNotificationChannelAsync: async () => null,
    getPermissionsAsync: async () => ({ granted }),
    requestPermissionsAsync: async () => {
      phone.asked++;
      granted = allows;
      return { granted };
    },
    scheduleNotificationAsync: async ({ identifier, content, trigger }) =>
      (trigger.type === 'date' ? phone.later : phone.shown).set(identifier, { ...content, date: trigger.date }),
    cancelScheduledNotificationAsync: async (id) => phone.later.delete(id),
    dismissNotificationAsync: async (id) => phone.shown.delete(id),
    cancelAllScheduledNotificationsAsync: async () => phone.later.clear(),
    dismissAllNotificationsAsync: async () => phone.shown.clear(),
    setBadgeCountAsync: async (n) => (phone.badge = n),
  };
  const lib = createLoader({
    stubs: {
      expo: { isRunningInExpoGo: () => expoGo },
      'react-native': { Platform: { OS: 'android' } },
      'expo-notifications': api,
    },
    replace: {
      'lib/db': { getConfigValue: async (k) => config[k] || null, setConfigValue: async (k, v) => (config[k] = v) },
      'styles/global': { lightColors: {} },
    },
  })('lib/phoneAlerts');
  return { phone, ...lib };
}

const stock = { id: 'alert-stock', title: '2 items are low on stock', body: 'Chain, Seat', count: 2 };
const backup = { id: 'alert-backup', title: 'Backup is overdue', body: '', count: 1 };

test('alerts go to the status bar and the app icon, and leave when solved', async () => {
  const { phone, showPhoneAlerts, clearPhoneAlerts } = createPhone();
  await showPhoneAlerts([stock, backup], null);
  assert.equal(phone.asked, 1);
  assert.deepEqual([...phone.shown.keys()], ['alert-stock', 'alert-backup']);
  assert.equal(phone.badge, 3);

  // The backup is done: its alert goes, and the next reminder is set
  await showPhoneAlerts([stock], Date.now() + 48 * 60 * 60 * 1000);
  assert.deepEqual([...phone.shown.keys()], ['alert-stock']);
  assert.ok(phone.later.has('alert-backup'));
  assert.equal(phone.badge, 2);

  // Swiped away: it stays away until something changes
  phone.shown.clear();
  await showPhoneAlerts([stock], null);
  assert.equal(phone.shown.size, 0);

  await clearPhoneAlerts();
  assert.deepEqual([phone.shown.size, phone.later.size, phone.badge], [0, 0, 0]);
});

test('a phone that says no is asked only once', async () => {
  const { phone, showPhoneAlerts } = createPhone({ allows: false });
  await showPhoneAlerts([stock], null);
  await showPhoneAlerts([stock, backup], null);
  assert.deepEqual([phone.asked, phone.shown.size, phone.badge], [1, 0, 0]);
});

test('Expo Go is left alone, as the package crashes there', async () => {
  const { phone, PHONE_ALERTS_SUPPORTED, showPhoneAlerts } = createPhone({ expoGo: true });
  await showPhoneAlerts([stock], null);
  assert.deepEqual([PHONE_ALERTS_SUPPORTED, phone.asked, phone.shown.size], [false, 0, 0]);
});
