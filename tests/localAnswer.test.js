const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

/** A shop whose Local AI replies with the given value, or throws it when it is an error */
function createChat(thread = [], localMemory = 3) {
  const shop = createShop();
  shop.stubs['react-native'].Platform = { OS: 'android' };
  shop.stubs.expo = { requireOptionalNativeModule: () => null };
  const local = shop.load('lib/localAI');
  const { answerWithLocal } = shop.load('lib/localAnswer');
  const { answerAs } = shop.load('lib/assistantAnswers');
  const { assistantOf } = shop.load('lib/assistants');
  const asked = [];
  const ask = (question, reply, id = 'store') => {
    local.localReply = async (request) => {
      asked.push(request);
      if (reply instanceof Error) throw reply;
      return { isStopped: false, ...reply };
    };
    return answerWithLocal({
      question,
      model: { name: 'Lite' },
      chatId: 'c',
      thread,
      settings: { localMemory, memoryClearedAt: 0 },
      flags: shop.store.featureFlags,
      assistant: assistantOf(id),
      answerFor: (text) => answerAs(assistantOf(id), text, shop.db, shop.store),
      onText: () => {},
    });
  };
  return { ...shop, ask, asked };
}
const broken = new Error('out of memory');

test('a sum or a known change never reaches the model', async () => {
  const { ask, asked } = createChat();
  for (const id of ['store', 'khata', 'planner'])
    assert.equal((await ask('2500 + 18%', broken, id)).answer.text, '2,500 + 18% = 2,950');
  const change = await ask('add five 3D TOP', broken);
  assert.ok(change.answer.confirm);
  assert.equal(change.command, 'add 5 3D TOP');
  assert.equal(asked.length, 0);
});

test('when the model fails the Store Assistant answers, and says so', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { ask, asked, calls } = createChat();
  const found = await ask('price of 3D TOP', broken);
  assert.equal(asked.length, 1);
  assert.match(
    found.answer.text,
    /^Local AI could not answer, so this is from the Store Assistant\.\n\n.*3D TOP: ₹360/,
  );
  assert.match(found.answer.source, /products/);
  assert.equal(found.command, 'price of 3D TOP');

  const lost = await ask('blorp', broken);
  assert.match(lost.answer.text, /the Store Assistant did not understand this/);
  assert.ok(lost.answer.actions.some((a) => a.label === 'Sales today'));
  assert.equal(lost.answer.confirm, undefined);
  assert.equal(calls.length, 0);
});

test('a change the model understood still waits for a yes', async () => {
  const { ask, calls } = createChat();
  const { answer, command } = await ask('please put ten more 3D TOP in', { text: '', command: 'add 10 3D TOP' });
  assert.match(answer.text, /^Understood as: add 10 3D TOP/);
  assert.ok(answer.confirm);
  assert.equal(command, 'add 10 3D TOP');
  assert.equal(calls.length, 0);
});

test('only advice that was cut short is marked, and the model is then told its end', async () => {
  const { ask } = createChat();
  const cut = await ask('how to get more buyers', { text: 'Give a gift and', isCut: true });
  assert.equal(cut.answer.isCut, true);
  assert.ok(!('isCut' in (await ask('how to get more buyers', { text: 'Give a gift.' })).answer));
  const stopped = await ask('how to get more buyers', { text: 'Give', isStopped: true, isCut: true });
  assert.ok(!('isCut' in stopped.answer));

  const long = `START ${'word '.repeat(200)}THE END`;
  const thread = [true, undefined].map((isCut) => ({ question: 'q', answer: { text: long, isCut } }));
  const next = createChat(thread);
  await next.ask('please go on with that advice', { text: 'ok' });
  const [first, second] = next.asked[0].past.map((turn) => turn.answer);
  assert.match(first, /^\.\.\.[^S]*THE END$/);
  const { estimateTokens } = next.load('lib/localPrompt');
  assert.ok(estimateTokens(first) <= 60, 'it is not clipped again');
  assert.equal(second, long);
});
