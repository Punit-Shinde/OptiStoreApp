const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { openApp, reopen } = require('./helpers/appStore');

const signUp = (phone, name = 'Asha Store') => phone.app().signup('me@shop.com', 'Asha', name, 'secret1');

test('Welcome knows if this phone has an account', async () => {
  const phone = openApp();
  await phone.start();
  assert.equal(phone.app().hasAccount, false);
  await signUp(phone);
  assert.equal(phone.app().hasAccount, true);
  await phone.app().logout();

  const later = reopen(phone);
  await later.start();
  assert.deepEqual([later.app().isAuthenticated, later.app().hasAccount], [false, true]);
});

test('sign up after a restore keeps the store as it was, without setup', async () => {
  const phone = openApp();
  await phone.start();
  assert.equal(phone.app().hasStore, false);
  // What a restore leaves on a new phone: the store, and no login
  const profile = { tradeName: 'Old Shop', gstin: '24AAPFU0939F1ZV', stateCode: '24', invoicePrefix: 'OLD' };
  const save = phone.raw.prepare('INSERT OR REPLACE INTO app_config VALUES(?, ?)');
  save.run('business_profile', JSON.stringify(profile));
  save.run('business_type', 'wholesale');
  await phone.app().reopenStore();
  assert.deepEqual([phone.app().hasStore, phone.app().hasAccount], [true, false]);

  await signUp(phone, 'Old Shop');
  assert.equal(phone.app().needsSetup, false);
  const later = reopen(phone);
  await later.start();
  const { businessProfile, businessType, needsSetup, isAuthenticated } = later.app();
  assert.deepEqual([businessType, needsSetup, isAuthenticated], ['wholesale', false, true]);
  for (const key of Object.keys(profile)) assert.equal(businessProfile[key], profile[key], key);
});

test('a new phone still goes through setup', async () => {
  const phone = openApp();
  await phone.start();
  await signUp(phone);
  assert.equal(phone.app().needsSetup, true);
});

test('a password reset without an account says so', async () => {
  const phone = openApp();
  await phone.start();
  await assert.rejects(
    phone.app().resetPassword('me@shop.com', 'AAAA-BBBB-CCCC', 'secret1'),
    /no account on this phone/,
  );
});

test('each form names the field that is wrong, from the top down', () => {
  const { loginProblem, resetProblem, signupProblem } = createLoader({ stubs: { 'expo-crypto': {} } })(
    'lib/accountForms',
  );
  const good = {
    fullName: 'Asha',
    storeName: 'Asha Store',
    email: 'me@shop.com',
    password: 'secret1',
    recoveryCode: 'AAAA-BBBB-CCCC',
    hasAgreed: true,
  };
  const first = (check, change = {}) => check({ ...good, ...change })?.field;
  for (const check of [loginProblem, resetProblem, signupProblem]) assert.equal(first(check), undefined);
  // An empty password must not use up one of the five tries
  assert.equal(first(loginProblem, { password: '' }), 'password');
  assert.equal(first(loginProblem, { email: ' ', password: '' }), 'email');
  assert.equal(first(resetProblem, { recoveryCode: '' }), 'recoveryCode');
  assert.equal(first(resetProblem, { recoveryCode: 'AAAA' }), 'recoveryCode');
  assert.equal(first(resetProblem, { recoveryCode: 'aaaa bbbb cccc' }), undefined);
  assert.equal(first(resetProblem, { password: 'abc' }), 'password');
  assert.equal(first(signupProblem, { fullName: '', storeName: '' }), 'fullName');
  assert.equal(first(signupProblem, { storeName: ' ' }), 'storeName');
  assert.equal(first(signupProblem, { email: 'me@shop' }), 'email');
  assert.equal(first(signupProblem, { password: 'abc', hasAgreed: false }), 'password');
  assert.equal(first(signupProblem, { hasAgreed: false }), 'terms');
});

test('the guide talks about the page that is already open', () => {
  const { guideSteps } = createLoader()('lib/guideSteps');
  assert.deepEqual(
    guideSteps(true).map((step) => step.tab),
    ['Inventory', 'Home', 'POS'],
  );
  assert.deepEqual(
    guideSteps(false).map((step) => step.tab),
    ['Inventory', 'POS'],
  );
  for (const { text } of guideSteps(true)) assert.doesNotMatch(text, /choose Stock|Choose Billing/);
});
