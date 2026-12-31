const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

const FLAGS = { enableKhataCRM: true, enableStaffPayroll: true, enableCashRegister: true };

test('photos: reading, product photo and supplier bill', async () => {
  const shop = createShop();
  const croppedWith = [];
  /** What the text reader finds in the photo; null means the reader fails */
  let printed = 'APEX RUBBER\nBamboo Top 2 x 300 600\nTotal 600';
  shop.stubs['@react-native-ml-kit/text-recognition'] = {
    default: {
      recognize: async () => {
        if (printed === null) throw new Error('native');
        const blocks = printed.split('\n').map((text, i) => ({ lines: [{ text, frame: { top: i * 40, left: 0 } }] }));
        return { text: printed, blocks };
      },
    },
  };
  Object.assign(shop.stubs['expo-image-manipulator'], {
    SaveFormat: { WEBP: 'webp' },
    manipulateAsync: async (_uri, actions) => {
      croppedWith.push(actions);
      return { uri: 'file:///c.webp', width: 900, height: 1600 };
    },
  });
  Object.assign(shop.stubs['expo-file-system/legacy'], {
    makeDirectoryAsync: async () => {},
    copyAsync: async () => {},
  });

  const { answerPhoto } = shop.load('lib/assistantPhoto');
  const send = (words) => answerPhoto(words, 'file:///x.jpg', shop.db, shop.store);
  const show = (a) =>
    `${a.text} [${(a.actions || []).map((x) => `${x.type}:${x.question || x.label}`)}]${a.confirm ? a.confirm.lines : ''}`;

  assert.match(show(await send('')), /APEX[^]*BAMBOO TOP: ₹300[^]*supplierBill[^]*productPhoto/);

  const productPhoto = await send('use as photo of 3D TOP');
  assert.match(show(productPhoto), /3D TOP\?.*no photo yet/);
  assert.equal(shop.calls.length, 0, 'nothing is saved before the confirmation');
  assert.match(await productPhoto.confirm.run(), /saved/);
  assert.match(
    JSON.stringify(shop.calls.at(-1)) + JSON.stringify(croppedWith),
    /updateProduct.*p1.*media.products.*originY":350.*900.*512/,
  );

  assert.match(show(await send('use as photo of top')), /Which product.*3D-TOP-015/);
  assert.match(show(await send('photo of zzz')), /could not find/);
  assert.match(show(await send('add 10 3D TOP')), /not used/);
  assert.match(show(await send('what is written in this?')), /I can read/);
  printed = null;
  assert.match(show(await send('')), /could not find any text/);

  const { parseDocumentImage } = shop.load('lib/scannerEngine');
  printed = 'Total 600\nBamboo Top 2 300 600';
  assert.match(
    JSON.stringify(await parseDocumentImage('file:///x.jpg')),
    /AUTO_PARSED.*Bamboo Top.*"qty":2,"rate":30000,"lineTotal":60000/,
  );
  printed = null;
  assert.match(JSON.stringify(await parseDocumentImage('u')), /PINNED/);
});

test('mentions: what counts as one, and what the list shows', () => {
  const shop = createShop();
  const { mentionSearch, findMentions } = shop.load('lib/assistantMentions');
  assert.equal(mentionSearch('give @'), '');
  assert.equal(mentionSearch('@ravi k'), 'ravi k');
  assert.equal(mentionSearch('a@b.com'), null);
  assert.equal(mentionSearch('hello'), null);
  assert.equal(mentionSearch('x @a @b'), 'b');

  const list = (search, flags = FLAGS) =>
    findMentions(search, { ...shop.store, staff: [{ name: 'Asha', role: 'Tailor' }] }, flags)
      .map((g) => `${g.title}:${g.options.map((o) => o.label)}`)
      .join(' ; ');
  assert.match(list(''), /Store data.*Customers.*Suppliers.*Labour.*Products/);
  assert.match(list('labour'), /Asha/);
  assert.equal(list('rav'), 'Customers:Ravi Kumar,Ravi Shah');
  assert.doesNotMatch(list('', { ...FLAGS, enableKhataCRM: false }), /Customers|Udhar/);
});

test('mentions: data and names on their own are answered', async (t) => {
  const shop = createShop();
  const { findMentions } = shop.load('lib/assistantMentions');
  const now = Date.now();
  const data = findMentions('', { ...shop.store, staff: [] }, FLAGS).find((g) => g.title === 'Store data');
  const cases = [
    ...data.options.map((o) => [o.insert, /^TEXT (?!I can answer|I could|Which|I did)/]),
    ['Meena', /customer.*Owes you: ₹400.*paid ₹100.*took credit of ₹500/],
    ['3D TOP', /product.*Stock: 50/],
    ['Asha', /Today: not marked.*₹500.00 per day/],
    ['Apex Rubber', /supplier.*You owe/],
    ['ravi', /Which one.*Ravi Kumar,Ravi Shah/],
    ['labour today', /Asha/],
    ['search the web for gst on seat covers', /"gst on seat covers"/],
    ['google helmet price', /"helmet price"/],
    ['what is the weather', /I can answer.*Search the Web/],
    ['give Ravi Kumar 500 credit', /^Give/],
  ];
  shop.db.raw.exec(
    `INSERT INTO ledger_entries(id,contact_id,account_category,entry_type,amount,created_at)
     VALUES('q','c3','RECEIVABLE','DEBIT',50000,${now}),('q2','c3','RECEIVABLE','CREDIT',10000,${now + 1})`,
  );
  for (const [question, expected] of cases) {
    await t.test(question, async () => assert.match((await shop.ask(question)).text, expected));
  }
});

test('chat history keeps no link to a photo or a supplier bill', async () => {
  const shop = createShop();
  const { saveChat, listChats, loadChat } = shop.load('lib/assistantHistory');
  const actions = [
    { type: 'supplierBill', uri: 'u', label: 'l' },
    { type: 'web', query: 'z', label: 'w' },
  ];
  await saveChat(shop.db, 'k', [{ question: '', photo: 'file:///x', answer: { text: 't', actions } }]);
  assert.match(
    JSON.stringify([await listChats(shop.db), await loadChat(shop.db, 'k')]),
    /"title":"Photo".*"question":"Photo".*"actions":\[{"type":"web"/,
  );
});
