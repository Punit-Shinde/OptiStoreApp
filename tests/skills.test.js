const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

const DAY = 86_400_000;
const NOW = Date.now();

function createBusyShop() {
  const shop = createShop();
  const { raw } = shop.db;
  let n = 0;
  const entry = (who, category, type, rupees, daysAgo = 0, extra = {}) =>
    raw
      .prepare(
        `INSERT INTO ledger_entries(id,contact_id,staff_id,account_category,entry_type,amount,created_at,transaction_id,notes)
         VALUES(?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        `e${++n}`,
        who,
        extra.staff ?? null,
        category,
        type,
        rupees * 100,
        NOW - daysAgo * DAY,
        extra.bill ?? null,
        extra.notes ?? null,
      );
  /** One line of one product. `sale` without GST, `cost` for one piece, in rupees. */
  const bill = (item, name, quantity, sale, cost, daysAgo, paid = {}) => {
    const id = `t${++n}`;
    raw
      .prepare(
        `INSERT INTO transactions(id,invoice_number,financial_year,transaction_type,total_amount,tax_amount,net_payable,payment_mode,cash_paid,upi_paid,khata_added,created_at,updated_at)
         VALUES(?,?,'26-27','SALE',?,0,?,'CASH',?,?,?,?,1)`,
      )
      .run(
        id,
        id,
        sale * 100,
        sale * 100,
        (paid.cash ?? 0) * 100,
        (paid.upi ?? 0) * 100,
        (paid.khata ?? 0) * 100,
        NOW - daysAgo * DAY,
      );
    raw
      .prepare(
        `INSERT INTO transaction_items(id,transaction_id,item_id,item_name_snapshot,hsn_code_snapshot,unit_cost_snapshot,unit_sold_snapshot,cgst_rate_snapshot,sgst_rate_snapshot,igst_rate_snapshot,quantity,taxable_amount,tax_total,line_total)
         VALUES(?,?,?,?,'1',?,1,0,0,0,?,1,0,1)`,
      )
      .run(`l${n}`, id, item, name, cost * 100, quantity);
    return id;
  };
  const { answerQuestion } = shop.load('lib/storeAssistant');
  const ask = async (question) => {
    const answer = await answerQuestion(question, shop.db, shop.store);
    const labels = (answer.actions || []).map((a) => a.label);
    return { ...answer, actions: answer.actions || [], labels };
  };
  return { ...shop, raw, entry, bill, ask };
}

test('skills are found by the words people use', () => {
  const { findSkill } = createShop().load('lib/skills');
  const flags = { enableKhataCRM: true, enableStaffPayroll: true };
  const { hindiToHinglish } = createShop().load('lib/hindiVoice');
  const cases = {
    'Close my day': 'Close My Day',
    '/close my day': 'Close My Day',
    'dukan band karo': 'Close My Day',
    'दुकान बंद करो': 'Close My Day',
    'collect udhar': 'Collect Udhar',
    '/collect udhar @Ravi Kumar': 'Collect Udhar|ravi kumar',
    'ravi se udhar vasool karo': 'Collect Udhar|ravi',
    'Order stock': 'Order Stock',
    'order stock from Apex': 'Order Stock|apex',
    'maal mangao': 'Order Stock',
    "how's my business doing?": 'Check My Business',
    'dhandha kaisa chal raha hai': 'Check My Business',
    'check customer meena': 'Check a Customer|meena',
    'meena ko udhar de sakte hain kya': 'Check a Customer|meena',
    'salary day last month': 'Salary Day|last month',
    'pay salaries': 'Salary Day',
  };
  for (const [said, expected] of Object.entries(cases)) {
    const found = findSkill(hindiToHinglish(said), flags);
    assert.equal(found && found.skill.label + (found.about && `|${found.about}`), expected, said);
  }
  // Messages that only look like one
  for (const said of [
    'check stock of bell',
    'pay supplier apex 1000 upi',
    'order 5 bell',
    'udhar',
    'how much is the day',
  ])
    assert.equal(findSkill(said, flags), null, said);
  assert.equal(findSkill('collect udhar', { ...flags, enableKhataCRM: false }), null);
});

test('close my day: totals of today only, and what is left to do', async () => {
  const { ask, entry, bill, raw, store } = createBusyShop();
  bill('p1', '3D TOP', 2, 720, 200, 0, { cash: 500, khata: 220 });
  bill('p1', '3D TOP', 1, 360, 200, 2, { cash: 360 });
  entry('c3', 'RECEIVABLE', 'DEBIT', 220, 0, { bill: 't1' });
  entry('c3', 'RECEIVABLE', 'DEBIT', 100);
  entry('c3', 'RECEIVABLE', 'DEBIT', 900, 0, { notes: 'Opening Khata Balance' });
  entry('c3', 'RECEIVABLE', 'CREDIT', 50);
  entry(null, 'EXPENSE', 'DEBIT', 40);
  const { text, labels } = await ask('close my day');
  for (const part of [
    'Sales with GST: ₹720.00 (1 bills)',
    'Cash: ₹500.00',
    'New udhar: ₹320.00',
    'Old udhar received: ₹50.00',
    'Expenses: ₹40.00',
    'UPI bills not marked paid: 1',
    'Staff not marked today: Asha',
    'Make a backup',
  ])
    assert.ok(text.includes(part), `${part}\n${text}`);
  assert.deepEqual(labels, ['Close Cash Drawer', 'See Bills', 'Mark Attendance', 'Open Backup', 'Share Summary']);

  raw.exec(`UPDATE cash_shifts SET status = 'CLOSED'; UPDATE staff SET is_active = 0;
    INSERT INTO app_config(key, value) VALUES('last_backup_timestamp', '${NOW}')`);
  store.invoices = [];
  const done = await ask('close my day');
  assert.match(done.text, /Nothing is left to do/);
  assert.deepEqual(done.labels, ['Share Summary']);
});

test('collect udhar: biggest first, last payment, and only numbers that work', async () => {
  const { ask, entry, raw } = createBusyShop();
  assert.match((await ask('collect udhar')).text, /No customer has udhar/);
  raw.exec("UPDATE contacts SET phone = '+91 98765 43210' WHERE id = 'c3'");
  raw.exec("UPDATE contacts SET phone = '+91 00000 00000' WHERE id = 'c1'");
  entry('c1', 'RECEIVABLE', 'DEBIT', 300, 9);
  entry('c3', 'RECEIVABLE', 'DEBIT', 900, 9);
  entry('c3', 'RECEIVABLE', 'CREDIT', 100, 3);
  entry('c1', 'RECEIVABLE', 'CREDIT', 10, 1, { bill: 'return' });
  const all = await ask('collect udhar');
  assert.match(
    all.text,
    /To collect: ₹1,090\.00.*\n• Meena: ₹800\.00, last paid .*\n• Ravi Kumar: ₹290\.00, no payment yet/,
  );
  assert.match(all.text, /No phone number saved: Ravi Kumar/);
  assert.deepEqual(all.labels, ['Remind Meena', 'Open Khata']);
  assert.equal(all.actions[0].amountRupees, 800);

  const one = await ask('/collect udhar @Meena');
  assert.deepEqual(one.labels, ['Remind Meena', 'Got Payment', 'Open Khata']);
  assert.match((await ask(`${one.actions[1].insert}200 cash`)).confirm.title, /₹200\.00 received from Meena/);
  assert.deepEqual((await ask('collect udhar ravi')).labels, ['Ravi Kumar', 'Ravi Shah']);
  assert.deepEqual((await ask('collect udhar Mina')).labels, ['Meena']);
  assert.match((await ask('collect udhar Ravi Shah')).text, /owes nothing/);
});

test('order stock: by supplier, with enough for a month', async () => {
  const { ask, bill, store } = createBusyShop();
  store.products[1].supplierId = 's1'; // BAMBOO TOP: 1 left, low at 5
  store.products[0].supplierId = 's1'; // 3D TOP: 50 left, selling fast
  bill('p1', '3D TOP', 300, 1, 1, 5);
  const { text, labels, actions } = await ask('order stock');
  assert.match(
    text,
    /Apex Rubber:\n• 3D TOP: order 250 pcs \(50 left, 300 sold.*\n• BAMBOO TOP: order 9 pcs \(1 left, 0 sold/,
  );
  assert.deepEqual(labels, ['Send Order to Apex Rubber', 'View Stock']);
  assert.match(actions[0].text, /Namaste Apex Rubber[^]*• 3D TOP: 250 pcs\n• BAMBOO TOP: 9 pcs/);

  store.products[1].supplierId = 'gone';
  assert.deepEqual((await ask('order stock')).labels, ['Send Order to Apex Rubber', 'Share List', 'View Stock']);
  assert.deepEqual((await ask('order stock from apex')).labels, ['Send Order to Apex Rubber', 'View Stock']);
  assert.match((await ask('order stock from nobody')).text, /could not find a supplier/);
  store.products = store.products.slice(2);
  assert.match((await ask('order stock')).text, /Nothing to order/);
});

test('check my business: this period against the one before', async () => {
  const { ask, bill, entry, raw } = createBusyShop();
  bill('p1', '3D TOP', 2, 1000, 200, 3);
  bill('p1', '3D TOP', 1, 500, 200, 35);
  entry(null, 'EXPENSE', 'DEBIT', 100, 2);
  const { text } = await ask('check my business');
  for (const part of [
    'Sales without GST: ₹1,000.00, up 100%',
    'Cost of goods sold: ₹400.00, up 100%',
    'Expenses and salaries: ₹100.00, nothing to compare yet',
    'Profit: ₹500.00, up 67%',
    '3D TOP: 2 sold',
    'Not sold in 30 days: 3 items, ₹925.00 of stock\n• Seat and Cover: 9 pcs, ₹720.00',
  ])
    assert.ok(text.includes(part), `${part}\n${text}`);
  entry(null, 'EXPENSE', 'DEBIT', 400, 40);
  assert.match((await ask('check my business')).text, /Profit: ₹500\.00, it was a loss of ₹100\.00 before/);
  // A product added now had no time to sell
  raw.exec(`UPDATE items SET created_at = ${NOW}`);
  assert.doesNotMatch((await ask('check my business')).text, /Not sold/);
  entry(null, 'EXPENSE', 'DEBIT', 5000, 1);
  assert.match((await ask('check my business')).text, /Loss: ₹4,500\.00[^]*You spent more/);
});

test('check a customer: when more udhar is safe', async () => {
  const { ask, entry } = createBusyShop();
  assert.match((await ask('check customer meena')).text, /Owes you: ₹0\.00[^]*No udhar before.*₹1,000\.00/);
  entry('c3', 'RECEIVABLE', 'DEBIT', 400, 5);
  const fine = await ask('can I give udhar to Meena?');
  assert.match(fine.text, /More udhar looks fine, up to ₹600\.00/);
  const give = fine.actions.find((a) => a.label === 'Give Udhar');
  assert.match((await ask(`${give.insert}250`)).confirm.title, /Give ₹250\.00 credit to Meena/);
  entry('c3', 'RECEIVABLE', 'DEBIT', 700, 5);
  const over = await ask('check customer meena');
  assert.match(over.text, /Do not give more udhar/);
  assert.ok(!over.labels.includes('Give Udhar'));
  entry('c1', 'RECEIVABLE', 'DEBIT', 100, 45);
  assert.match((await ask('check customer Ravi Kumar')).text, /Nothing was paid for 45 days/);
  assert.deepEqual((await ask('check customer')).labels, ['Pick a Customer']);
});

test('salary day: what is left, and paying it once', async () => {
  const { ask, raw, db } = createBusyShop();
  const { salaryDate } = createShop().load('lib/skills/paySalaries');
  const last = salaryDate(true).slice(0, 7);
  raw.exec(
    `INSERT INTO staff_attendance VALUES('a1','st','${last}-01','PRESENT'),('a2','st','${last}-02','PRESENT'),('a3','st','${last}-03','HALF_DAY')`,
  );
  const due = await ask('salary day last month');
  assert.match(due.text, /Asha: 2\.5 days, earned ₹1,250\.00, paid ₹0\.00, left ₹1,250\.00/);
  const [pay] = due.actions;
  assert.equal(pay.question, 'pay salary 1250 to Asha for last month');
  const mode = await ask(pay.question);
  assert.deepEqual(mode.labels, ['Cash', 'UPI', 'Bank']);
  const { confirm } = await ask(mode.actions[0].question);
  assert.match(confirm.title, /Pay ₹1,250\.00 salary to Asha/);
  assert.match(await confirm.run(), /is recorded/);
  const saved = raw.prepare("SELECT * FROM ledger_entries WHERE account_category = 'SALARY'").get();
  assert.deepEqual(
    [saved.amount, saved.salary_month, saved.payment_mode, saved.staff_id],
    [125000, last, 'CASH', 'st'],
  );
  assert.equal((await db.getFirstAsync('SELECT expected_cash AS cash FROM cash_shifts')).cash, 75000);

  assert.match((await ask('salary day last month')).text, /nothing left/);
  // Tapping the old button again warns
  assert.match((await ask(mode.actions[1].question)).confirm.lines.join(), /more than what is left to pay: ₹0\.00/);
  assert.match((await ask('salary day')).text, /Asha: 0 days/);
});

test('skill answers are read in Hinglish, row by row', () => {
  const { inHinglish } = createShop().load('lib/translate');
  assert.equal(inHinglish('• Profit: ₹500.00, up 67%'), '• Munafa: ₹500.00, 67% zyada');
  assert.equal(inHinglish('• Ravi Kumar'), '• Ravi Kumar');
});
