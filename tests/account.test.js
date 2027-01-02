const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp, reopen, sha256 } = require('./helpers/appStore');

const signUp = (phone) => phone.app().signup('Me@shop.com', 'Asha', 'Asha Store', 'secret1');

test('the recovery code stays until the owner has saved it', async () => {
  const phone = openApp();
  await phone.start();
  await signUp(phone);
  const code = phone.app().unsavedCode;
  assert.match(code, /^\w{4}-\w{4}-\w{4}$/);

  // Closed while the code was on the screen
  const later = reopen(phone);
  await later.start();
  assert.equal(later.app().unsavedCode, code);
  await later.app().recoveryCodeSaved();

  const last = reopen(later);
  await last.start();
  assert.equal(last.app().unsavedCode, '');
  assert.ok(!JSON.stringify(last.raw.prepare('SELECT * FROM app_config').all()).includes(code));

  await last.app().logout();
  await last.app().resetPassword('me@shop.com', code.toLowerCase(), 'another1');
  assert.notEqual(last.app().unsavedCode, code);
  assert.match(last.app().unsavedCode, /^\w{4}-\w{4}-\w{4}$/);
});

test('a sign up that fails halfway leaves nothing behind', async () => {
  const phone = openApp();
  await phone.start();
  phone.raw.exec(
    "CREATE TRIGGER full BEFORE INSERT ON app_config WHEN NEW.key = 'setup_pending' BEGIN SELECT RAISE(ABORT, 'disk full'); END",
  );
  await assert.rejects(signUp(phone), /disk full/);
  assert.equal(phone.config('local_account'), undefined);
  assert.equal(phone.app().isAuthenticated, false);
  assert.equal(phone.app().unsavedCode, '');

  phone.raw.exec('DROP TRIGGER full');
  await signUp(phone);
  assert.equal(phone.app().isAuthenticated, true);
  assert.equal(phone.app().needsSetup, true);
  assert.equal(phone.app().businessProfile.tradeName, 'Asha Store');
});

test('five wrong passwords bring a wait, also after closing the app', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  const phone = openApp();
  await phone.start();
  await signUp(phone);
  await phone.app().logout();
  const wrong = () => phone.app().login('me@shop.com', 'nope');
  for (let i = 0; i < 5; i++) await assert.rejects(wrong(), /not correct/);
  await assert.rejects(phone.app().login('me@shop.com', 'secret1'), /wait 30 seconds/);

  const again = reopen(phone);
  await again.start();
  await assert.rejects(again.app().login('me@shop.com', 'secret1'), /wait 30 seconds/);
  await assert.rejects(again.app().resetPassword('me@shop.com', 'AAAA', 'secret2'), /wait 30 seconds/);

  t.mock.timers.tick(31_000);
  await assert.rejects(again.app().login('me@shop.com', 'nope'), /not correct/);
  await assert.rejects(again.app().login('me@shop.com', 'secret1'), /wait 1 minute/);

  // A phone clock that was set back must not lock the owner out for days
  t.mock.timers.setTime(1_700_000_000_000);
  await assert.rejects(again.app().login('me@shop.com', 'secret1'), /wait 1 minute/);
  t.mock.timers.tick(61_000);
  await again.app().login('me@shop.com', 'secret1');
  assert.equal(again.app().isAuthenticated, true);
  assert.equal(again.config('login_tries'), '');
});

test('an account from before still logs in, and gets the stronger hash', async () => {
  const phone = openApp();
  await phone.start();
  let old = 'salt:secret1';
  for (let i = 0; i < 500; i++) old = sha256(`salt:${old}`);
  const account = {
    email: 'me@shop.com',
    name: 'Asha',
    role: 'Owner',
    salt: 'salt',
    passwordHash: old,
    recoveryHash: 'x',
  };
  phone.raw.prepare("INSERT INTO app_config VALUES('local_account', ?)").run(JSON.stringify(account));
  await phone.app().login('me@shop.com', 'secret1');
  assert.notEqual(JSON.parse(phone.config('local_account')).passwordHash, old);
  await phone.app().logout();
  await phone.app().login('me@shop.com', 'secret1');
  await phone.app().logout();
  await assert.rejects(phone.app().login('me@shop.com', 'secret2'), /not correct/);
});
