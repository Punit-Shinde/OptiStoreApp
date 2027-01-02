const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');
const { createShop } = require('./helpers/assistantStore');

test('every GST rate can be chosen, and editing keeps the saved one', () => {
  const { TAX_SLABS, slabOf, ratesOf } = createLoader()('screens/Inventory/types');
  assert.deepEqual([...TAX_SLABS], ['0%', '0.25%', '3%', '5%', '12%', '18%', '28%', '40%']);
  for (const igstRate of [0, 25, 300, 500, 1200, 1800, 2800, 4000, 750]) {
    const rates = ratesOf(slabOf(igstRate));
    assert.equal(rates.igstRate, igstRate);
    assert.equal(rates.cgstRate + rates.sgstRate, igstRate);
  }
  assert.equal(slabOf(undefined), '18%');
});

test('the assistant takes the same rates', async () => {
  const shop = createShop();
  assert.match((await shop.ask('add product Ring price 80 cost 50 gst 3')).text, /GST: 3%/);
  assert.match((await shop.ask('add product Cola price 80 cost 50 gst 40')).text, /GST: 40%/);
  assert.match((await shop.ask('add product Cola price 80 cost 50 gst 7')).text, /^TEXT GST must be/);
});

test('assistant bills follow the counter in a wholesale shop', async () => {
  const shop = createShop();
  Object.assign(shop.store.products[0], { wholesalePrice: 250, wholesaleMinQty: 10 });
  assert.match((await shop.ask('sell 2 3D TOP cash')).text, /2 x 3D TOP at ₹360/);

  Object.assign(shop.store.businessConfig, { defaultChannel: 'wholesale', requireCustomerForCheckout: true });
  assert.match((await shop.ask('sell 2 3D TOP cash')).text, /^TEXT Wholesale bills need a customer/);
  const { text, confirm } = await shop.ask('sell 2 3D TOP to Meena cash');
  assert.match(text, /2 x 3D TOP at ₹250.*wholesale/i);
  await confirm.run();
  const bill = shop.db.raw.prepare("SELECT total_amount FROM transactions WHERE transaction_type = 'SALE'").get();
  assert.equal(bill.total_amount, 50000);
  const meta = shop.db.raw.prepare("SELECT value FROM app_config WHERE value LIKE '%channel%'").get();
  assert.match(meta.value, /"channel":"wholesale"/);
});
