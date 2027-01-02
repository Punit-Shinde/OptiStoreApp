const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');

const item = (id, unit, stockQuantity, extra = {}) => ({
  id,
  name: id,
  sku: id,
  unit,
  stockQuantity,
  reorderLevel: 1,
  costPrice: 50,
  sellingPrice: 100,
  itemType: 'trading_good',
  ...extra,
});

/** The counter's own hooks, drawn again each time they are read */
function openCounter(products, deductRawMaterialsOnSale = false) {
  const alerts = [];
  const kept = [];
  let at = 0;
  const keep = (init) => (kept[at++] ??= { value: init() }).value;
  const store = {
    products,
    customers: [],
    invoices: [],
    businessProfile: {},
    businessConfig: { deductRawMaterialsOnSale, defaultChannel: 'retail' },
  };
  const load = createLoader({
    stubs: {
      react: {
        useEffect: () => {},
        useRef: (current) => keep(() => ({ current })),
        useState: (init) => [keep(() => (typeof init === 'function' ? init() : init)), () => {}],
        useMemo: (work) => work(),
        useCallback: (work) => work,
      },
      'react-native': { Vibration: { vibrate() {} } },
      'expo-camera': { useCameraPermissions: () => [{ granted: true }, async () => ({ granted: true })] },
      zustand: { ...require('zustand/vanilla'), useStore: (s, pick = (v) => v) => pick(s.getState()) },
    },
    replace: {
      'lib/store': { useAppStore: () => store },
      'lib/customAlert': { customAlert: { alert: (title, text) => alerts.push(`${title}: ${text}`) } },
      'lib/counterData': { getUnitsSold: async () => new Map() },
    },
  });
  const { useBill: readBill } = load('screens/Billing/hooks/useBill');
  const { useProductSearch: readSearch } = load('screens/Billing/hooks/useProductSearch');
  const draw = () => {
    at = 0;
    const bill = readBill();
    return { bill, search: readSearch(bill) };
  };
  return {
    alerts,
    bill: () => draw().bill,
    search: () => draw().search,
    cart: () => Object.fromEntries(draw().bill.cart.map((c) => [c.productId, c.quantity])),
  };
}

test('a weight can be typed, and the total follows it', () => {
  const counter = openCounter([item('rice', 'KG', 10)]);
  counter.bill().addToCart(item('rice', 'KG', 10));
  counter.bill().setQuantity('rice', 0.5);
  assert.deepEqual(counter.cart(), { rice: 0.5 });
  assert.equal(counter.bill().subtotal, 50);
  counter.bill().updateQuantity('rice', 1);
  counter.bill().setQuantity('rice', 1.2);
  counter.bill().updateQuantity('rice', -1);
  assert.deepEqual(counter.cart(), { rice: 0.2 });
});

test('a typed quantity cannot be more than the stock, and pieces stay whole', () => {
  const counter = openCounter([item('soap', 'PCS', 30)]);
  counter.bill().addToCart(item('soap', 'PCS', 30));
  assert.equal(counter.bill().setQuantity('soap', 25), true);
  assert.equal(counter.bill().setQuantity('soap', 31), false);
  assert.equal(counter.bill().setQuantity('soap', 2.5), false);
  assert.equal(counter.bill().setQuantity('soap', 0), false);
  assert.deepEqual(counter.cart(), { soap: 25 });
  assert.match(counter.alerts[0], /only 30/);
});

test('the last half kilo can be sold', () => {
  const rice = item('rice', 'KG', 0.5);
  const counter = openCounter([rice]);
  counter.bill().addToCart(rice);
  assert.deepEqual(counter.cart(), { rice: 0.5 });
});

test('a barcode says Item Added only when it was added', () => {
  const counter = openCounter([item('soap', 'PCS', 1), item('gone', 'PCS', 0)]);
  const scan = (data) => {
    counter.search().handleOpenBarcodeScanner();
    counter.search().setIsScanningActive?.(true);
    counter.alerts.length = 0;
    counter.search().handleBarcodeScanned({ data });
    return counter.alerts.map((a) => a.split(':')[0]);
  };
  assert.deepEqual(scan('gone'), ['Out of Stock']);
  const again = openCounter([item('soap', 'PCS', 1)]);
  again.search().handleBarcodeScanned({ data: 'soap' });
  assert.match(again.alerts[0], /^Item Added/);
  again.bill().addToCart(item('soap', 'PCS', 1));
  assert.match(again.alerts[1], /^Not Enough Stock/);
  assert.deepEqual(again.cart(), { soap: 1 });
});

test('food made to order is sold by its ingredients, shared by the whole bill', () => {
  const recipe = (quantity) => ({ bom: [{ componentProductId: 'milk', quantity }] });
  const tea = item('tea', 'PCS', 0, recipe(0.2));
  const coffee = item('coffee', 'PCS', 0, recipe(0.5));
  const products = [tea, coffee, item('milk', 'LTR', 1, { itemType: 'raw_material' })];
  const cafe = openCounter(products, true);
  cafe.bill().addToCart(tea);
  cafe.bill().setQuantity('tea', 3);
  assert.deepEqual(cafe.cart(), { tea: 3 });
  // 0.6 is used already, so there is no 0.5 left
  assert.equal(cafe.bill().addToCart(coffee), false);
  assert.match(cafe.alerts[0], /milk/);
  assert.equal(cafe.bill().setQuantity('tea', 5), true);

  // A shop that keeps finished goods still goes by their own stock
  const shop = openCounter(products, false);
  assert.equal(shop.bill().addToCart(tea), false);
});

test('an item without a cost price is billed with no cost, not with its selling price', () => {
  const gift = item('gift', 'PCS', 5, { costPrice: 0 });
  const counter = openCounter([gift]);
  counter.bill().addToCart(gift);
  assert.equal(counter.bill().checkoutItems[0].costPrice, 0);
});
