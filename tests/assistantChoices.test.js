const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

test('an unclear message offers choices, and each choice works', async (t) => {
  const shop = createShop();
  const { answerQuestion } = shop.load('lib/storeAssistant');
  const asks = async (question) => {
    const answer = await answerQuestion(question, shop.db, shop.store);
    return { ...answer, asks: (answer.actions || []).filter((a) => a.type === 'ask') };
  };
  const cases = [
    ['Meena 500', ['Got payment from Meena', 'Gave udhar to Meena']],
    ['500 meena cash', ['Got payment from Meena', 'Gave udhar to Meena']],
    ['asha ko 500 diye', ['Gave advance to Asha']],
    ['apex 1000', ['Paid supplier Apex Rubber']],
    ['bamboo 5', ['Add 5 BAMBOO TOP', 'Sell 5 BAMBOO TOP']],
    ['Mina ko 500 diye', ['Meena']],
    ['received 200 from Mina cash', ['Meena']],
    ['add 5 bambu', ['BAMBOO TOP']],
  ];
  for (const [question, labels] of cases) {
    await t.test(question, async () => {
      const answer = await asks(question);
      assert.deepEqual(
        answer.asks.map((a) => a.label),
        labels,
      );
      assert.ok(!answer.isUnsure);
      for (const a of answer.asks) {
        const next = await asks(a.question);
        assert.ok(next.confirm || next.asks.length || /has only|Only 1/.test(next.text), `${a.question}: ${next.text}`);
      }
    });
  }

  await t.test('no subject: what can be asked', async () => {
    const answer = await asks('hello');
    assert.equal(answer.text, 'What would you like to know?');
    assert.ok(answer.isUnsure);
    assert.deepEqual(
      answer.asks.map((a) => a.label),
      ['Sales today', 'Low stock', 'Udhar to get', 'Profit this month', 'Cash in drawer'],
    );
    for (const a of answer.asks) assert.ok(!(await asks(a.question)).isUnsure, a.question);
  });

  await t.test('clear messages and phone numbers get no choices', async () => {
    for (const q of ['show bill 12', 'bill 12', 'top 5', 'meena 9876543210', 'how much does Meena owe'])
      assert.doesNotMatch((await asks(q)).text, /What do you want to save/, q);
  });
});
