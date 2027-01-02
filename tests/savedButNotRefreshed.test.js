const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');

/** Runs a hook without drawing anything. Fields keep the values they start with. */
function runHook(file, name, start, store) {
  const alerts = [];
  const load = createLoader({
    stubs: { react: { useEffect: () => {}, useRef: (current) => ({ current }) }, 'react-native': {} },
    replace: {
      'stores/useFields': {
        typed: (v) => v,
        useFields: (init) => {
          const values = { ...init() };
          for (const key of Object.keys(values)) if (key in start) values[key] = start[key];
          return [values, Object.fromEntries(Object.keys(values).map((key) => [key, () => {}]))];
        },
      },
      'lib/store': {
        useAppStore: () => ({
          reloadFromDatabase: async () => {
            throw new Error('disk busy');
          },
          refreshAfterSave: async () => {},
          ...store,
        }),
      },
      'lib/customAlert': { customAlert: { alert: (title) => alerts.push(title) } },
      'lib/db': { getDatabase: async () => ({}) },
      'lib/khataEngine': { recordKhataPayment: async () => {}, recordKhataCredit: async () => {} },
      'lib/messaging': {},
      'stores/useMutation': { useMutation: () => ({ busy: false, submit: (work) => work() }) },
      'lib/printerEngine': {},
    },
  });
  return { hook: load(file)[name]({}), alerts };
}

test('a khata payment that was saved is not called a failure', async () => {
  const { hook, alerts } = runHook('screens/Customers/hooks/useKhataEntry', 'useKhataEntry', {
    selectedContactForPay: { id: 'c1', name: 'Ravi' },
    paymentAmount: '50',
  });
  await hook.handleRecordPayment();
  assert.deepEqual(alerts, ['Payment Saved']);
});

test('a bill marked as paid is not called a failure', async () => {
  const { hook, alerts } = runHook(
    'screens/Invoices/hooks/useBillActions',
    'useBillActions',
    {},
    { updateInvoiceStatus: async () => {}, invoices: [] },
  );
  await hook.handleMarkAsPaid({ id: 'i1', invoiceNumber: '1' });
  assert.deepEqual(alerts, ['Payment Saved']);
});

test('nothing that saves waits on a reload that can fail', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { SRC } = require('./helpers/loadModule');
  const users = fs
    .readdirSync(SRC, { recursive: true })
    .filter((f) => /\.tsx?$/.test(f) && !/store\.tsx$/.test(f))
    .filter((f) => fs.readFileSync(path.join(SRC, f), 'utf8').includes('reloadFromDatabase'));
  assert.deepEqual(users, [], 'use refreshAfterSave, which never fails');
});
