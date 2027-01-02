/** The app's own store on a real database, started like the app does. */
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { createLoader } = require('./loadModule');
const { wrap } = require('./database');

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

function openApp(raw = new DatabaseSync(':memory:')) {
  const db = wrap(raw);
  const alerts = [];
  const removedFiles = [];
  const files = { products: ['a.webp'], receipts: ['b.webp'] };
  const load = createLoader({
    stubs: {
      react: { useEffect: () => {}, useState: (init) => [typeof init === 'function' ? init() : init, () => {}] },
      'react-native': {
        Platform: { OS: 'android', select: (o) => o.android ?? o.default },
        useColorScheme: () => 'light',
        Appearance: { getColorScheme: () => 'light' },
        StyleSheet: { create: (s) => s },
      },
      zustand: { ...require('zustand/vanilla'), useStore: (store, pick = (s) => s) => pick(store.getState()) },
      'zustand/react/shallow': { useShallow: (pick) => pick },
      'expo-sqlite': { openDatabaseAsync: async () => db },
      'expo-crypto': {
        randomUUID: () => crypto.randomUUID(),
        getRandomBytes: (n) => crypto.randomBytes(n),
        CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
        digestStringAsync: async (_, text) => sha256(text),
      },
      '@react-native-async-storage/async-storage': {
        default: { getItem: async () => null, multiRemove: async () => {} },
      },
      'expo-file-system/legacy': {
        documentDirectory: 'file:///doc/',
        getInfoAsync: async () => ({ exists: true }),
        readDirectoryAsync: async (uri) => files[uri.split('/').at(-2)] ?? [],
        deleteAsync: async (uri) => removedFiles.push(uri),
      },
    },
    replace: {
      'devTools/flags': { TEST_TOOLS_ALLOWED: false },
      'devTools/practiceData': {},
      'lib/customAlert': {
        customAlert: { alert: (title) => alerts.push(title), show: (a) => alerts.push(a.title) },
      },
    },
  });
  const { useAppStore: readApp } = load('lib/store');
  const config = (key) => raw.prepare('SELECT value FROM app_config WHERE key = ?').get(key)?.value;
  return {
    db,
    raw,
    load,
    alerts,
    removedFiles,
    config,
    app: () => readApp(),
    start: () => readApp().openStore(),
  };
}

/** The same phone after the app was closed and opened again */
const reopen = (phone) => openApp(phone.raw);

module.exports = { openApp, reopen, sha256 };
