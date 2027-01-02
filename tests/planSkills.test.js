const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

/** Midnight this many days ago, plus an hour */
const at = (daysAgo, hour = 13) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour).getTime();
};

function createPastShop() {
  const shop = createShop();
  const { raw } = shop.db;
  let n = 0;
  /** Rupees without GST. `cost` is for the whole line. */
  const bill = (daysAgo, sale, cost, { item = 'p1', name = '3D TOP', qty = 1, customer = null, hour } = {}) => {
    const id = `t${++n}`;
    raw
      .prepare(
        `INSERT INTO transactions(id,invoice_number,financial_year,contact_id,transaction_type,total_amount,tax_amount,net_payable,payment_mode,created_at,updated_at)
         VALUES(?,?,'26-27',?,'SALE',?,0,?,'CASH',?,1)`,
      )
      .run(id, id, customer, sale * 100, sale * 100, at(daysAgo, hour));
    raw
      .prepare(
        `INSERT INTO transaction_items(id,transaction_id,item_id,item_name_snapshot,hsn_code_snapshot,unit_cost_snapshot,unit_sold_snapshot,cgst_rate_snapshot,sgst_rate_snapshot,igst_rate_snapshot,quantity,taxable_amount,tax_total,line_total)
         VALUES(?,?,?,?,'1',?,1,0,0,0,?,?,0,1)`,
      )
      .run(`l${n}`, id, item, name, (cost * 100) / qty, qty, sale * 100);
  };
  const spend = (daysAgo, rupees) =>
    raw
      .prepare(
        "INSERT INTO ledger_entries(id,account_category,entry_type,amount,created_at) VALUES(?,'EXPENSE','DEBIT',?,?)",
      )
      .run(`e${++n}`, rupees * 100, at(daysAgo));
  const owes = (contact, rupees, type = 'DEBIT', category = 'RECEIVABLE') =>
    raw
      .prepare(
        'INSERT INTO ledger_entries(id,contact_id,account_category,entry_type,amount,created_at) VALUES(?,?,?,?,?,?)',
      )
      .run(`e${++n}`, contact, category, type, rupees * 100, at(3));
  /** One bill of ₹1,000 a day that cost ₹600, and ₹100 of expenses a day */
  const steady = (days = 56) => {
    for (let d = 1; d <= days; d++) {
      bill(d, 1000, 600);
      spend(d, 100);
    }
  };
  const noStaff = () => raw.exec('UPDATE staff SET is_active = 0');
  const { answerQuestion } = shop.load('lib/storeAssistant');
  const ask = async (question) => {
    const answer = await answerQuestion(question, shop.db, shop.store);
    return { ...answer, labels: (answer.actions || []).map((a) => a.label) };
  };
  return { ...shop, raw, bill, spend, owes, steady, noStaff, ask };
}

const includes = (text, parts) => {
  for (const part of parts) assert.ok(text.includes(part), `missing: ${part}\n\n${text}`);
};

test('planning skills are found by the words people use', () => {
  const { findSkill } = createShop().load('lib/skills');
  const { hindiToHinglish } = createShop().load('lib/hindiVoice');
  const flags = { enableKhataCRM: true, enableStaffPayroll: true };
  const cases = {
    'Plan my month': 'Plan My Month',
    'business planning': 'Plan My Month',
    'agle mahine ka plan banao': 'Plan My Month',
    'can I sell 2 lakh in a month?': 'Test a Target|2 lakh',
    'target 2,00,000': 'Test a Target|2,00,000',
    '2 lakh ka target theek hai kya': 'Test a Target|2 lakh',
    'can I afford 15000 a month?': 'Test a New Cost|15000',
    '15000 ka kharcha utha sakte hain': 'Test a New Cost|15000',
    'should I give 10% discount on 3D TOP': 'Test a Price or Discount|should i give 10% discount on 3d top',
    'test price 3D TOP 400': 'Test a Price or Discount|test price 3d top 400',
    'sales analytics': 'Study My Sales',
    'analyse my business': 'Study My Sales',
    'where am I losing money?': 'Find Weak Spots',
    'dukan ki kamzori batao': 'Find Weak Spots',
  };
  for (const [said, expected] of Object.entries(cases)) {
    const found = findSkill(hindiToHinglish(said), flags);
    assert.equal(found && found.skill.label + (found.about && `|${found.about}`), expected, said);
  }
  for (const said of [
    'price of 3D TOP',
    'sales today',
    'can I sell 2 3D TOP',
    'add expense 150 tea cash',
    'set 3D TOP price to 400',
  ])
    assert.equal(findSkill(said, flags), null, said);
});

test('amounts as people write them', () => {
  const { readAmount } = createShop().load('lib/skills/history');
  const cases = { '2 lakh': 2e7, '1.5 lakh': 1.5e7, '50k': 5e6, '₹1,50,000': 1.5e7, 'rs 900': 9e4, '20 hazaar': 2e6 };
  for (const [said, paise] of Object.entries(cases)) assert.equal(readAmount(said), paise, said);
  for (const said of ['', '0', 'ravi', '2 bells']) assert.equal(readAmount(said), null, said);
});

test('too little history is refused, not guessed', async () => {
  const { ask, bill } = createPastShop();
  const questions = [
    'plan my month',
    'can I sell 2 lakh',
    'can I afford 500',
    'study my sales',
    'find weak spots',
    'test discount 10',
  ];
  for (const q of questions) assert.match((await ask(q)).text, /I will not guess.*I can see 0/, q);
  for (let d = 1; d <= 10; d++) bill(d, 1000, 600);
  for (const q of questions) assert.match((await ask(q)).text, /I will not guess.*I can see 1/, q);
});

test('plan my month: figures, unpaid salaries, and break-even', async () => {
  const { ask, steady, noStaff, owes, bill } = createPastShop();
  steady();
  // A huge bill today is not a whole day yet, so it must not tip the plan
  bill(0, 99999, 1);
  // Asha costs 26 x ₹500 a month though nothing was paid: 12,000 - 3,000 - 13,000
  const withStaff = await ask('plan my month');
  includes(withStaff.text, [
    'Sales: about ₹30,000',
    'Left after paying for goods: ₹12,000 (40%)',
    'Expenses and salaries: ₹16,000',
    'Likely loss: ₹4,000',
    'No profit, no loss at ₹1,333 of sales a day. You make ₹1,000.',
    'This is not working',
    'Salaries count as ₹13,000 a month, as agreed with staff. Only ₹0 a month is saved as paid',
    'Based on 8 full weeks and 56 bills',
    'Wrong if:',
  ]);
  noStaff();
  owes('c1', 700);
  const without = await ask('plan my month');
  includes(without.text, ['Likely profit: ₹9,000', 'This holds even if', 'Customers owe you: ₹700']);
  assert.doesNotMatch(without.text, /Salaries count/);
  assert.deepEqual(without.labels, ['Test a Target', 'Find Weak Spots', 'Share Plan']);
});

test('plan my month: weak weeks and missing records lower the trust', async () => {
  const { ask, bill, noStaff } = createPastShop();
  noStaff();
  for (let d = 1; d <= 7; d++) bill(d, 1000, 600);
  for (let d = 15; d <= 21; d++) bill(d, 1000, 0);
  const { text } = await ask('plan my month');
  includes(text, [
    'Only 3 weeks of bills',
    'Weeks with no sales: 1',
    '50% of sales are items with no cost price',
    'No expenses are saved',
  ]);
});

test('goods sold at cost: no plan is made', async () => {
  const { ask, bill } = createPastShop();
  for (let d = 1; d <= 21; d++) bill(d, 500, 600);
  for (const q of ['plan my month', 'can I sell 2 lakh', 'can I afford 500', 'test discount 10'])
    assert.match((await ask(q)).text, /at or below cost/, q);
});

test('test a target: too easy, possible, and never seen before', async () => {
  const { ask, steady, noStaff, bill } = createPastShop();
  steady();
  noStaff();
  bill(50, 3500, 2100); // One better week: ₹10,500, so ₹45,000 in 30 days
  assert.match((await ask('can I sell 25000')).text, /Too easy/);
  const hard = await ask('can I sell 42000 in a month?');
  includes(hard.text, ['Possible, but hard', 'Needed each day: ₹1,400', 'Growth needed: 40%', 'Below ₹9,800 of sales']);
  const dream = await ask('can I sell 2 lakh');
  includes(dream.text, ['do not support this', 'In 8 weeks you never', 'Profit if you reach it: ₹77,000']);
  assert.match((await ask('can I sell')).text, /How much do you want to sell/);
  assert.deepEqual((await ask('target')).labels, ['Type the Target']);
});

test('test a new cost: yes, risky and no', async () => {
  const { ask, steady, noStaff, raw } = createPastShop();
  steady();
  noStaff();
  includes((await ask('can I afford 2000')).text, [
    'Yes, by your records',
    'profit of ₹7,000',
    '₹5,000 a month, ₹167 a day',
  ]);
  includes((await ask('can I afford 10000 a month')).text, ['No, not at the present sales', 'loss of ₹1,000']);
  raw.exec(`DELETE FROM transactions WHERE created_at >= ${at(41, 0)} AND created_at < ${at(37, 0)}`);
  assert.match((await ask('can I afford 4000')).text, /Risky/);
  raw.exec('UPDATE staff SET is_active = 1');
  assert.match((await ask('can I afford 100')).text, /already runs at a loss/);
});

test('test a price or discount', async () => {
  const { ask, steady, bill, load } = createPastShop();
  const { volumeNeeded } = load('lib/skills/testPrice');
  assert.equal(volumeNeeded(100, 60, 80), 1);
  assert.equal(volumeNeeded(100, 60, 60), null);
  steady();
  // 40% margin: 10% off leaves 30 of 90
  includes((await ask('test discount 10')).text, [
    'You keep 40% of each sale now, and 33%',
    '₹3,000 a month',
    '33% more items',
  ]);
  assert.match((await ask('test discount 40')).text, /Do not do this/);

  // 3D TOP sells at ₹360 and costs ₹200. 29 whole days fall in the last 30 days, today is the 30th.
  const item = await ask('should I give 10% discount on 3D TOP?');
  includes(item.text, [
    '₹360 to ₹324',
    'Profit on each: ₹160 now, ₹124 after',
    'Sold in 30 days: 29 pcs',
    'You must sell 38 pcs',
    '29% more',
  ]);
  assert.match((await ask(item.actions[0].question)).confirm.title, /3D TOP/);
  includes((await ask('test price 3D TOP 400')).text, ['even if sales drop to 24 pcs, 20% less', 'Try it for 2 weeks']);
  assert.match((await ask('test price 3D TOP 200')).text, /Do not do this/);
  assert.match((await ask('test discount 5 on BAMBOO')).text, /did not sell in 30 days/);
  assert.match((await ask('test discount 5 on Bell')).text, /no selling price/);
  assert.deepEqual((await ask('test discount 5 on top')).labels, ['3D TOP', 'BAMBOO TOP']);
  assert.match((await ask('test discount')).text, /Say the discount/);
  assert.match((await ask('test discount 100')).text, /below 100%/);
  bill(1, 360, 200);
});

test('study my sales: trend, days and hours only when they are clear', async () => {
  const flat = createPastShop();
  flat.steady(28);
  includes((await flat.ask('study my sales')).text, [
    'Sales are flat: last 2 weeks',
    'No day is clearly better',
    'Busiest time: 12 noon to 4 pm, 100% of bills',
    '3D TOP: ₹11,200 profit',
  ]);

  const shop = createPastShop();
  const day = new Date(at(1)).toLocaleDateString('en-IN', { weekday: 'long' });
  for (let d = 1; d <= 56; d++) shop.bill(d, (d % 7 === 1 ? 3000 : 1000) * (d <= 28 ? 1 : 2), 100, { hour: 18 });
  includes((await shop.ask('study my sales')).text, [
    'Sales are down 50%: last 4 weeks',
    `Best day: ${day}, ₹4,500`,
    'Busiest time: 4 pm to 8 pm',
    'Sales are falling',
  ]);

  const young = createPastShop();
  young.steady(20);
  assert.match((await young.ask('study my sales')).text, /Best days need 4 weeks/);
});

test('find weak spots: biggest first, with what is strong', async () => {
  const { ask, steady, noStaff, bill, owes } = createPastShop();
  steady();
  noStaff();
  for (let d = 1; d <= 10; d++) bill(d, 100, 150, { item: 'p3', name: 'Seat and Cover' });
  bill(20, 40000, 24000, { customer: 'c3' });
  owes('c3', 40000);
  const { text, labels } = await ask('find weak spots');
  includes(text, [
    'Customers owe you ₹40,000',
    'Sold below cost: Seat and Cover. Lost ₹500',
    'of your profit comes from 3D TOP',
    'Meena makes 41% of your sales',
    'Even your weakest week covers your costs',
    'I cannot see your bank',
  ]);
  assert.ok(text.indexOf('owe you') < text.indexOf('Sold below cost'));
  assert.ok(labels.includes('Collect Udhar'));

  const losing = createPastShop();
  losing.steady();
  assert.match((await losing.ask('find weak spots')).text, /^Biggest first:\n• You lose about ₹4,000 a month/);
});
