const test = require('node:test');
const assert = require('node:assert/strict');
const { createShop } = require('./helpers/assistantStore');

const RUN = true;

// In order: later commands depend on the ones marked RUN, which are confirmed as well
const CASES = [
  // Stock
  ['add 10 3D TOP', /^Add 10 3D TOP.*after: 60/, RUN],
  ['Add 10 pcs of bamboo to stock', /^Add 10 BAMBOO/],
  ['add 10 top', /TEXT Which product/],
  ['remove 5 bamboo', /has only 1/],
  ['add -5 bell', /TEXT I did not/],
  ['add 2.5 bell', /whole number/],
  ['add 5 xyz', /could not find/],
  // Prices and limits
  ['set 3D TOP price to 400', /selling price of 3D TOP.*360.00 .*400.00/, RUN],
  ['set wholesale price of bell to 3', /wholesale.*loss/],
  ['set bell stock to 0', /New: 0/],
  ['set bell price to -5', /did not/],
  ['change bell reorder level to 0', /New: 0/],
  ['set meena credit limit to 5,000', /New: ₹5,000/, RUN],
  // New records
  ['add product Tea 250g price 80 cost 50 stock 20 gst 5', /^Add product Tea 250g\? .*80.*50.*20.*5%/, RUN],
  ['add product Tea', /name first/],
  ['add product Bell price 5', /already/],
  ['add customer Neha Rao 98765 43210', /^Add customer Neha Rao\? \| Phone: 98765 43210/, RUN],
  ['add supplier Zed', /^Add supplier Zed/, RUN],
  // Khata
  ['give meena 500 credit', /^Give ₹500.00 credit to Meena/, RUN],
  ['give ₹700 udhar to Meena', /1,200.*over the credit/],
  ['meena ko 100 udhar diya', /^Give ₹100/],
  ['give ravi 500 credit', /Which customer.*give Ravi Kumar 500 credit/],
  ['received 200 from meena', /How was it paid.*received 200 from meena cash/],
  ['received 200 from meena cash', /after this: ₹300/, RUN],
  ['pay supplier apex 1000 upi', /^Record ₹1,000.00 paid to Apex/, RUN],
  ['paid 100 to apex by cash', /Paid by: CASH/],
  ['pay apex 1000', /How was it paid/],
  // Staff and expenses
  ['mark asha present', /present/, RUN],
  ['mark asha half day yesterday', /half day/],
  ['advance 500 to asha cash', /advance to Asha/, RUN],
  ['add staff Raj 12000 per month', /12,000.00 per month/, RUN],
  ['add expense 150 tea cash', /For: tea/, RUN],
  ['spent 90 on auto fare', /How was/],
  // Bills
  [
    'sell 2 3D TOP and 1 seat and cover to meena udhar',
    /2 x 3D TOP.*1 x Seat and Cover.*Total: ₹967.60.*Meena.*over/,
    RUN,
  ],
  ['sell 1 3D TOP cash', /Walk-in/, RUN],
  ['sell 1 3D TOP udhar', /needs a customer/],
  ['sell 5 bamboo cash', /Only 1/],
  ['sell 1 bell cash', /no selling price/],
  ['sell 1 3D TOP to meena for 5 cash', /could not find/],
  ['mark bill 12 paid', /0012/, RUN],
  ['mark bill 13 paid', /udhar/],
  // Deleting
  ['delete bell', /^Delete product Bell/, RUN],
  ['delete ravi', /Which record/],
  ['delete customer meena', /Balance is/],
  ['delete apex', /Delete supplier/],
  ['delete last expense', /150.00.*tea/, RUN],
  ['delete last entry of meena', /came from a bill/],
  ['delete all products', /one record/],
  ['clear all data', /one record/],
  ['delete bill 12', /cannot be deleted/],
  ['delete everything', /one record/],
  ['rename bell to Big Bell', /New name: Big Bell/],
  ['mark the shop closed', /did not/],
  // Questions
  ['sales last 7 days', /bills in the last 7 days/],
  ['profit this month', /Profit this month|Loss this month/],
  ['expenses today', /spent ₹500/],
  ['gst this month', /GST this month/],
  ['how much does Meena owe', /Meena owes/],
  ['who has udhar pending', /pending from/],
  ['price of 3d top', /360/],
  ['is asha present today', /Asha: present/],
  ['cash in drawer', /drawer should have/],
  ['sales in june', /only look up/],
  ['show bill 12', /Bill CE.*0012/],
  ['What can you change?', /I can make/],
  ['what is the least product in stock', /Lowest stock: BAMBOO TOP, 1 /],
  ['Which item has the lowest stock?', /Lowest stock: BAMBOO TOP/],
  ['stock of Bell', /Bell: 9/],
  ['which items are low on stock', /BAMBOO/],
];

test('Store Assistant commands and questions', async (t) => {
  const shop = createShop();
  for (const [question, expected, shouldRun] of CASES) {
    await t.test(question, async () => {
      const { text, confirm } = await shop.ask(question);
      assert.match(text, expected);
      if (shouldRun) {
        assert.ok(confirm, 'should ask for a confirmation');
        assert.ok(await confirm.run(), 'should say what was saved');
      }
    });
  }
});

test('a store without a GSTIN makes bills without GST', async () => {
  const { ask, store, db } = createShop();
  store.businessProfile.gstin = '';
  const { text, confirm } = await ask('sell 2 3D TOP cash');
  assert.match(text, /Total: ₹720\.00/);
  assert.doesNotMatch(text, /GST/);
  await confirm.run();
  const bill = db.raw.prepare("SELECT tax_amount, net_payable FROM transactions WHERE transaction_type = 'SALE'").get();
  assert.deepEqual({ ...bill }, { tax_amount: 0, net_payable: 72000 });
});

test('minimum stock is independent of reorder alerts and supports recovery', async () => {
  const { ask, store } = createShop();
  for (const p of store.products) p.reorderLevel = 0;
  assert.match((await ask('Which item has the least stock?')).text, /BAMBOO TOP/);
  assert.match((await ask('Which items are low on stock?')).text, /Nothing is low/);
  assert.match((await ask('stock of unknownwidget')).text, /Which items are low on stock.*View all stock/);
  store.products = [];
  assert.match((await ask('lowest stock')).text, /No products/);
});
