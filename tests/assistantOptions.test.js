const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

test('every example in the "/" menu works', async (t) => {
  const shop = createShop();
  shop.store.customers = [shop.addContact('c9', 'CUSTOMER', 'Ravi')];
  shop.db.raw.exec(
    `INSERT INTO ledger_entries(id,contact_id,account_category,entry_type,amount,created_at)
     VALUES('q','c9','RECEIVABLE','DEBIT',100,1),('q2',null,'EXPENSE','DEBIT',100,1)`,
  );
  for (const option of shop.load('lib/assistantOptions').ASSISTANT_OPTIONS.flatMap((group) => group.options)) {
    const message = option.example || option.insert;
    // Bell is already in the test shop
    if (message.startsWith('add product Bell')) continue;
    await t.test(message, async () => {
      const isQuestion = option.detail || /^(how|which|what|who|when|price|show)/i.test(message);
      const { text } = await shop.ask(message);
      assert.match(text, isQuestion ? /^TEXT (?!I (did not|could not find a|can answer|can make))/ : /\?/);
    });
  }
});

test('spoken numbers become digits', () => {
  const { spokenNumbersToDigits } = createShop().load('lib/voiceInput');
  const cases = {
    'add twenty five bells': 'add 25 bells',
    'give Ravi one hundred fifty credit': 'give Ravi 150 credit',
    'add expense two thousand five hundred rent cash': 'add expense 2500 rent cash',
    'received 5 thousand from Ravi': 'received 5000 from Ravi',
    'mark Asha present': 'mark Asha present',
    'sell two Bell and three Seat': 'sell 2 Bell and 3 Seat',
    'add customer Ravi nine eight seven': 'add customer Ravi 9 8 7',
  };
  for (const [spoken, expected] of Object.entries(cases)) assert.equal(spokenNumbersToDigits(spoken), expected);
});
