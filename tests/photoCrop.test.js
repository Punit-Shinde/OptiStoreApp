const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./helpers/loadModule');

const { cropSquare, keepCovered } = createLoader({ stubs: { 'expo-image-manipulator': { SaveFormat: {} } } })(
  'lib/photoCrop',
);
const PHOTO = { uri: '', width: 1200, height: 800 };
const crop = (zoom, x, y) => cropSquare(PHOTO, 300, { zoom, x, y });

test('the crop matches what the circle shows', () => {
  assert.deepEqual(crop(1, 0, 0), { originX: 200, originY: 0, width: 800, height: 800 });
  assert.deepEqual(crop(1, 9999, 0), { originX: 0, originY: 0, width: 800, height: 800 });
  assert.deepEqual(crop(1, -9999, 0), { originX: 400, originY: 0, width: 800, height: 800 });
  assert.deepEqual(crop(2, 0, 0), { originX: 400, originY: 200, width: 400, height: 400 });
  assert.deepEqual(crop(2, 9999, 9999), { originX: 0, originY: 0, width: 400, height: 400 });
});

test('zoom stays between 1 and 4', () => {
  assert.equal(keepCovered(PHOTO, 300, { zoom: 0.2, x: 0, y: 0 }).zoom, 1);
  assert.equal(keepCovered(PHOTO, 300, { zoom: 99, x: 0, y: 0 }).zoom, 4);
});

test('20,000 random crops stay inside the photo', () => {
  const size = () => Math.max(1, Math.floor(1 + Math.random() * 2000));
  const offset = () => (Math.random() - 0.5) * 9000;
  for (let run = 0; run < 20000; run++) {
    const photo = { uri: '', width: size(), height: size() };
    const c = cropSquare(photo, 200 + Math.random() * 120, { zoom: Math.random() * 5, x: offset(), y: offset() });
    assert.ok(c.originX >= 0 && c.originY >= 0 && c.width >= 1, JSON.stringify({ photo, c }));
    assert.ok(c.originX + c.width <= photo.width && c.originY + c.height <= photo.height, JSON.stringify({ photo, c }));
  }
});
