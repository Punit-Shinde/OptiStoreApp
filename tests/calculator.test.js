const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

const { calculate } = createShop().load('lib/calculator');

test('sums have exact answers in Indian digits', () => {
  const sums = {
    '2500 + 18%': '2,500 + 18% = 2,950',
    '2500 - 10%': '2,500 - 10% = 2,250',
    '2500+18%': '2,500 + 18% = 2,950',
    '18% of 2500': '18% of 2,500 = 450',
    '18 percent of 2500': '18% of 2,500 = 450',
    '2500 ka 18%': '18% of 2,500 = 450',
    '100 + 18% of 200': '100 + 18% of 200 = 136',
    '10% of 20% of 500': '10% of 20% of 500 = 10',
    '100 + 10% + 10%': '100 + 10% + 10% = 121',
    '10% + 5%': '10% + 5% = 15%',
    '200 * 10%': '200 × 10% = 20',
    '0.1 + 0.2': '0.1 + 0.2 = 0.3',
    '1.1 * 3': '1.1 × 3 = 3.3',
    '1,25,000 * 2': '1,25,000 × 2 = 2,50,000',
    '125,000 + 1': '1,25,000 + 1 = 1,25,001',
    '₹1,500 + rs. 500': '1,500 + 500 = 2,000',
    '500/- + 18%': '500 + 18% = 590',
    '2 + 3 * 4': '2 + 3 × 4 = 14',
    '(2 + 3) × 4': '(2 + 3) × 4 = 20',
    '100 - 30 - 20': '100 - 30 - 20 = 50',
    '100 ÷ 8': '100 ÷ 8 = 12.5',
    '5 - 8': '5 - 8 = -3',
    '5 * -2': '5 × -2 = -10',
    '5 / -2': '5 ÷ -2 = -2.5',
    '3x4': '3 × 4 = 12',
    '12 X 250': '12 × 250 = 3,000',
    '1.5 lakh + 18%': '1,50,000 + 18% = 1,77,000',
    '5k * 3': '5,000 × 3 = 15,000',
    '2 hazaar + 500': '2,000 + 500 = 2,500',
    '5 plus 3': '5 + 3 = 8',
    '12 into 5': '12 × 5 = 60',
    '100 divided by 4': '100 ÷ 4 = 25',
    'calculate 250 * 12': '250 × 12 = 3,000',
    'What is 2500 + 18%?': '2,500 + 18% = 2,950',
    '= 5 + 5': '5 + 5 = 10',
    '5 + 5 =': '5 + 5 = 10',
    '5+5=?': '5 + 5 = 10',
    '2500 + 18% kitna hota hai': '2,500 + 18% = 2,950',
    'kitna hota hai 12 * 12': '12 × 12 = 144',
    '12 * 12 kitna hai?': '12 × 12 = 144',
    '100/4': '100 ÷ 4 = 25',
    '500-200': '500 - 200 = 300',
    '70000-50000': '70,000 - 50,000 = 20,000',
    'calculate 12-10': '12 - 10 = 2',
    '12 - 10': '12 - 10 = 2',
  };
  for (const [sum, answer] of Object.entries(sums)) assert.equal(calculate(sum), answer, sum);
  assert.match(calculate('99999999999999999999 + 1').replace(/,/g, ''), /= 100000000000000000000$/);
});

test('an answer without an end is rounded, and says so', () => {
  assert.equal(calculate('10 / 3'), '10 ÷ 3 = 3.33 (rounded)');
  assert.equal(calculate('20 / 3'), '20 ÷ 3 = 6.67 (rounded)');
  assert.equal(calculate('-20 / 3 + 0'), '-20 ÷ 3 + 0 = -6.67 (rounded)');
  assert.equal(calculate('1 / 3000'), '1 ÷ 3,000 = 0.0003333 (rounded)');
  assert.equal(calculate('10 / 3 * 3'), '10 ÷ 3 × 3 = 10');
  assert.equal(calculate('2.999 * 1.001'), '2.999 × 1.001 = 3.001999');
});

test('dividing by zero and broken sums get a plain message', () => {
  for (const sum of ['5 / 0', '5 ÷ (3 - 3)', 'calculate 1/0', '0 / 0'])
    assert.equal(calculate(sum), 'A number cannot be divided by 0.', sum);
  for (const sum of ['5 + * 4', '(5 + 4', '5 + 4)', 'calculate 5 +', '1,2 + 3', '2500 + 18%%'])
    assert.match(calculate(sum), /^I could not work out this sum/, sum);
});

test('numbers that are not sums are left alone', () => {
  const others = [
    ...['', '5', '18%', '-500', '2,500', '1.5 lakh', '5k', 'what is 5', '= 5', '3D TOP', '10 3D TOP', 'Ravi 500'],
    ...['add 10 3D TOP', '12/10/2026', '12-10-2026', '12.10.2026', '12-10-26', '12/10', '12-10', '2026-10-12'],
    ...['what is 12/10/2026', '9876543210', '+919876543210', '+91 98765 43210', '98765-43210', '+91-98765-43210'],
    ...['022-23456789', '(022) 23456789', '1800-123-4567', 'CE/26-27/0012', '26-27/0012', '26-27', '2026-27', 'top 5'],
    ...['bill 12', 'what is my profit', 'calculate profit', '10:30', 'a + b', '5 x bell', 'sell 2 Bell + 1 Seat cash'],
    ...['0012-0013', '1 2 3', `${'1+'.repeat(200)}1`],
  ];
  for (const text of others) assert.equal(calculate(text), null, text);
});

test('a product or bill with such a name comes first, unless asked to calculate', () => {
  const names = ['10x20', 'Mat 12 x 18 black', 'B/100-200'];
  for (const text of ['10x20', '12 x 18', '100-200']) assert.equal(calculate(text, names), null, text);
  assert.equal(calculate('calculate 10x20', names), '10 × 20 = 200');
  assert.equal(calculate('0x20 + 5', names), '0 × 20 + 5 = 5');
  assert.equal(calculate('2 x 18', names), '2 × 18 = 36');
});

test('every assistant answers a sum itself, and nothing else changes', async () => {
  const { load, db, store, ask } = createShop();
  const { answerAs } = load('lib/assistantAnswers');
  for (const assistant of load('lib/assistants').ASSISTANTS) {
    const answer = await answerAs(assistant, '2500 + 18%', db, store);
    assert.equal(answer.text, '2,500 + 18% = 2,950', assistant.id);
    assert.equal(answer.isSum, true);
    assert.equal(answer.actions, undefined);
  }
  assert.ok((await ask('add 10 3D TOP')).confirm);
  assert.match((await ask('3D TOP')).text, /3D TOP, product/);
  assert.match((await ask('Meena 500')).text, /What do you want to save/);
  store.products.push({ ...store.products[0], id: 'p9', name: '10x20', sku: 'M-1' });
  assert.match((await ask('10x20')).text, /10x20, product/);
});

test('it is in the "/" menu of every assistant, but Local AI is not told about it', () => {
  const { load, store } = createShop();
  const { findOptions } = load('lib/assistantOptions');
  const { buildPrompt } = load('lib/localPrompt');
  for (const assistant of load('lib/assistants').ASSISTANTS) {
    assert.equal(findOptions('calc', store.featureFlags, assistant)[0].options[0].label, 'Work out a sum');
    assert.doesNotMatch(buildPrompt(store.featureFlags, [], assistant), /calculate|18%/);
  }
});

test('in Hinglish the figures stay in their places', () => {
  const { inHinglish } = createShop().load('lib/translate');
  assert.equal(inHinglish('18% of 2,500 = 450'), '18% of 2,500 = 450');
  assert.equal(inHinglish('100 + 18% of 200 = 136'), '100 + 18% of 200 = 136');
  assert.equal(inHinglish('10 ÷ 3 = 3.33 (rounded)'), '10 ÷ 3 = 3.33 (lagbhag)');
});
