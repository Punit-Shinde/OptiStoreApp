const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

const ALL = { enableCashRegister: true, enableKhataCRM: true, enableStaffPayroll: true };

function createTeam() {
  const shop = createShop();
  const { answerAs } = shop.load('lib/assistantAnswers');
  const team = shop.load('lib/assistants');
  const ask = async (id, question) => {
    const answer = await answerAs(team.assistantOf(id), question, shop.db, shop.store);
    const actions = answer.actions || [];
    return {
      ...answer,
      actions,
      to: actions.length === 1 && actions[0].type === 'switch' ? actions[0].assistant : null,
    };
  };
  return { ...shop, team, ask };
}

test('every menu example is answered by the assistants that list it, and handed over by the others', async (t) => {
  const { ask, team, load, store, db } = createTeam();
  db.raw.exec(
    `INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES('c9','CUSTOMER','Ravi','1',1,1);
     INSERT INTO ledger_entries(id,contact_id,account_category,entry_type,amount,created_at)
     VALUES('q','c9','RECEIVABLE','DEBIT',100,1),('q2',null,'EXPENSE','DEBIT',100,1)`,
  );
  store.customers.push({ id: 'c9', name: 'Ravi', phone: '1', creditLimit: 1000 });
  const { findOptions } = load('lib/assistantOptions');
  const listed = (assistant) =>
    findOptions('', ALL, assistant).flatMap((g) => g.options.map((o) => o.example || o.insert));
  const everything = listed(team.STORE);
  const seen = new Set();
  for (const assistant of team.ASSISTANTS.slice(1)) {
    const own = new Set(listed(assistant));
    assert.ok(own.size > 3 && own.size < everything.length, assistant.id);
    await t.test(assistant.name, async () => {
      for (const message of everything) {
        const { to, text } = await ask(assistant.id, message);
        if (own.has(message)) {
          seen.add(message);
          assert.equal(to, null, `${message} -> ${text}`);
        } else {
          assert.ok(to && to !== assistant.id, `${message} was not handed over: ${text}`);
          // The one it is sent to must take it
          assert.equal((await ask(to, message)).to, null, `${to} sent "${message}" on again`);
        }
      }
    });
  }
  assert.deepEqual(
    everything.filter((message) => !seen.has(message)),
    [],
    'belongs to no assistant',
  );
});

test('the button asks the same question at the right assistant', async () => {
  const { ask, calls } = createTeam();
  const { actions, text, confirm } = await ask('khata', 'add 10 3D TOP');
  assert.match(text, /^Billing and Stock knows this/);
  assert.deepEqual(actions, [
    { label: 'Ask Billing and Stock', type: 'switch', assistant: 'billing', question: 'add 10 3D TOP' },
  ]);
  assert.equal(confirm, undefined);
  assert.equal(calls.length, 0);
  assert.match((await ask('billing', actions[0].question)).confirm.title, /3D TOP/);
});

test('an unclear message offers only what this assistant can do', async () => {
  const { ask, store, db } = createTeam();
  const labels = async (id, q) => (await ask(id, q)).actions.map((a) => a.label);
  assert.deepEqual(await labels('khata', 'Meena 500'), ['Got payment from Meena', 'Gave udhar to Meena']);
  assert.equal((await ask('staff', 'Meena 500')).to, 'khata');
  assert.equal((await ask('khata', 'Asha 500')).to, 'staff');
  // The same name as a customer and as staff
  store.customers.push({ id: 'c8', name: 'Asha', phone: '1', creditLimit: 1000 });
  db.raw.exec("INSERT INTO contacts(id,type,name,phone,created_at,updated_at) VALUES('c8','CUSTOMER','Asha','1',1,1)");
  assert.deepEqual(await labels('khata', 'Asha 500'), ['Got payment from Asha', 'Gave udhar to Asha']);
  assert.deepEqual(await labels('staff', 'Asha 500'), ['Gave advance to Asha']);
  assert.equal((await ask('store', 'Asha 500')).actions.length, 3);
});

test('deleting by name only, follow-up questions, and Hinglish go to the right place', async () => {
  const { ask } = createTeam();
  assert.equal((await ask('khata', 'delete Bell')).to, 'billing');
  assert.match((await ask('billing', 'delete Bell')).confirm.title, /Delete product Bell/);
  assert.equal((await ask('planner', 'Meena ne 200 cash diye')).to, 'khata');
  assert.deepEqual(
    (await ask('khata', 'received 200 from Meena')).actions.map((a) => a.label),
    ['Cash', 'UPI', 'Bank'],
  );
  assert.equal((await ask('billing', 'received 200 from Meena')).to, 'khata');
  assert.equal((await ask('khata', '3D TOP')).to, 'billing');
  assert.match((await ask('khata', 'Meena')).text, /Meena, customer/);
});

test('help and unknown messages show what this assistant knows', async () => {
  const { ask } = createTeam();
  const help = (await ask('staff', 'help')).text;
  assert.match(help, /• Mark attendance/);
  assert.doesNotMatch(help, /udhar|stock/i);
  const lost = await ask('khata', 'blorp');
  assert.match(lost.text, /I know about: Udhar/);
  assert.deepEqual(
    lost.actions.map((a) => a.label),
    ['Udhar to get', 'Supplier dues', 'Search the Web'],
  );
  assert.ok(lost.isUnsure);
  // A backup concerns everyone
  assert.match((await ask('planner', 'When was my last backup?')).text, /backup/);
});

test('a next step for another assistant becomes a switch button', async () => {
  const { team, load } = createTeam();
  const { answerAs } = load('lib/assistantAnswers');
  const { db, store } = createTeam();
  const day = (d) => Date.now() - d * 86_400_000;
  for (let d = 1; d <= 20; d++) {
    db.raw
      .prepare(
        `INSERT INTO transactions(id,invoice_number,financial_year,transaction_type,total_amount,tax_amount,net_payable,payment_mode,created_at,updated_at)
         VALUES(?,?,'x','SALE',100000,0,100000,'CASH',?,1)`,
      )
      .run(`t${d}`, `t${d}`, day(d));
  }
  db.raw.exec(
    `INSERT INTO ledger_entries(id,contact_id,account_category,entry_type,amount,created_at) VALUES('u','c3','RECEIVABLE','DEBIT',9000000,1)`,
  );
  const { actions } = await answerAs(team.assistantOf('planner'), 'find weak spots', db, store);
  const collect = actions.find((a) => a.label === 'Collect Udhar');
  assert.deepEqual([collect.type, collect.assistant], ['switch', 'khata']);
});

test('pages, switched off features, and names', () => {
  const { team, load } = createTeam();
  const ids = (flags) => team.openAssistants(flags).map((a) => a.id);
  assert.deepEqual(ids(ALL), ['store', 'billing', 'khata', 'staff', 'planner']);
  assert.ok(!ids({ ...ALL, enableKhataCRM: false }).includes('khata'));
  assert.equal(team.assistantFor(['khata'], { ...ALL, enableKhataCRM: false }).id, 'store');
  assert.equal(team.assistantOnPage('Khata', ALL).id, 'khata');
  assert.equal(team.assistantOnPage('Khata', { ...ALL, enableKhataCRM: false }), null);
  assert.equal(team.assistantOnPage('Home', ALL), null);
  assert.equal(team.assistantOf('gone').id, 'store');

  const { findMentions } = load('lib/assistantMentions');
  const from = {
    customers: [{ name: 'A', phone: '1' }],
    suppliers: [{ name: 'B', company: 'B', phone: '1' }],
    products: [{ name: 'C', stockQuantity: 1 }],
    staff: [{ name: 'D', role: 'x' }],
  };
  const titles = (id) => findMentions('', from, ALL, team.assistantOf(id)).map((g) => g.title);
  assert.deepEqual(titles('billing'), ['Products', 'Customers', 'Suppliers']);
  assert.deepEqual(titles('staff'), ['Staff']);
});

test('each assistant keeps its own chats, and old chats belong to the Store Assistant', async () => {
  const { db, load } = createTeam();
  const { listChats, saveChat } = load('lib/assistantHistory');
  db.raw.exec("INSERT INTO assistant_chats(id,title,entries,updated_at) VALUES('old','Old','[]',1)");
  const entry = [{ question: 'q', answer: { text: 'a' } }];
  await saveChat(db, 'k', entry, 'khata');
  for (let i = 0; i < 52; i++) await saveChat(db, `s${i}`, entry, 'staff');
  assert.deepEqual(
    (await listChats(db, 'khata')).map((c) => c.id),
    ['k'],
  );
  assert.deepEqual(
    (await listChats(db, 'store')).map((c) => c.id),
    ['old'],
  );
  // A busy assistant must not push out the chats of a quiet one
  assert.equal((await listChats(db, 'staff')).length, 50);
  assert.equal((await listChats(db)).length, 52);
});

test('Local AI is told only about its own part, and still fits', () => {
  const { team, load } = createTeam();
  const { buildPrompt, estimateTokens } = load('lib/localPrompt');
  const long = 'नमस्ते '.repeat(60);
  const past = Array(5).fill({ question: long, answer: long });
  const size = (id, turns = []) => estimateTokens(buildPrompt(ALL, turns, team.assistantOf(id)));
  for (const { id } of team.ASSISTANTS.slice(1)) {
    assert.ok(size(id) < size('store'), `${id} ${size(id)} ${size('store')}`);
    assert.ok(size(id, past) + estimateTokens('क'.repeat(300)) < 1628, id);
  }
  console.log('prompt tokens:', team.ASSISTANTS.map(({ id }) => `${id} ${size(id)}`).join(', '));
  const khata = buildPrompt(ALL, [], team.assistantOf('khata'));
  assert.match(khata, /You are the Khata Assistant/);
  assert.match(khata, /give credit 500 to Ravi/);
  assert.doesNotMatch(khata, /add product Bell/);
});
