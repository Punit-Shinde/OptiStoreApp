const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

const FLAGS = { enableCashRegister: true, enableKhataCRM: true, enableStaffPayroll: true };
const DAY = 86_400_000;

test('an AI model is told only the newest pairs, and nothing from before its memory was cleared', () => {
  const { remembered } = createShop().load('lib/aiMemory');
  const thread = [undefined, 10, 20, 30].map((at) => ({ question: String(at), answer: { text: '' }, at }));
  const told = (pairs, clearedAt) => remembered(thread, pairs, clearedAt).map((e) => e.question);
  assert.deepEqual(told(0, 0), []);
  assert.deepEqual(told(3, 0), ['10', '20', '30']);
  assert.deepEqual(told(5, 0), ['undefined', '10', '20', '30']);
  assert.deepEqual(told(5, 10), ['20', '30']);
});

test('only chats older than the chosen days are counted and deleted', async () => {
  const { db, load } = createShop();
  const memory = load('lib/aiMemory');
  const now = 100 * DAY;
  for (const age of [1, 8, 40, 95])
    db.raw.exec(
      `INSERT INTO assistant_chats(id,title,entries,updated_at) VALUES('${age}','t','[]',${now - age * DAY})`,
    );
  const counts = [];
  for (const days of memory.KEEP_DAYS) counts.push(await memory.countOldChats(db, days, now));
  assert.deepEqual(counts, [3, 2, 1, 0]);
  await memory.deleteOldChats(db, 0, now);
  assert.equal(await memory.countChats(db), 4);
  await memory.deleteOldChats(db, 30, now);
  assert.equal(await memory.countChats(db), 2);
  await memory.deleteAllChats(db);
  assert.equal(await memory.countChats(db), 0);
});

test('shop notes and five long pairs still fit, and the oldest pairs go first', () => {
  const { load } = createShop();
  const { buildPrompt, estimateTokens } = load('lib/localPrompt');
  const { ASSISTANTS } = load('lib/assistants');
  const long = 'नमस्ते '.repeat(60);
  const past = [1, 2, 3, 4, 5].map((n) => ({ question: `Q${n} ${long}`, answer: long }));
  const notes = 'दुकान नौ बजे खुलती है। '.repeat(20).slice(0, 300);
  for (const style of ['concise', 'simple', 'normal', 'detailed'])
    for (const assistant of ASSISTANTS) {
      const room = 2048 - 560 - 178 - 450;
      const prompt = buildPrompt(FLAGS, past, assistant, { style, notes, room });
      assert.ok(estimateTokens(prompt) <= room, `${assistant.id} ${style} ${estimateTokens(prompt)} of ${room}`);
      assert.match(prompt, /About this shop: दुकान/);
    }
  const prompt = buildPrompt(FLAGS, past, ASSISTANTS[0], { room: 1000 });
  assert.match(prompt, /Q5/);
  assert.doesNotMatch(prompt, /Q1/);
});
