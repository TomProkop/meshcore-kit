const test = require('node:test');
const assert = require('node:assert');
const { areaFromIso, slug, nodeName, parsePosition } = require('./name.js');

test('area codes', () => {
  assert.equal(areaFromIso('CZ-64'), 'JMK');
  assert.equal(areaFromIso('DE-HE'), 'HE');
  assert.equal(areaFromIso('AT-5'), '');
});

test('slug', () => {
  assert.equal(slug('Žďár nad Sázavou'), 'Zdar-nad-Sazavou');
  assert.equal(slug('Łódź / Süd 🐓'), 'Lodz-Sud');
});

test('name', () => {
  const blucina = { country: 'cz', area: 'jmk', place: 'Blučina' };
  assert.equal(nodeName(blucina), 'CZ-JMK-Blucina');
  assert.equal(nodeName({ ...blucina, key: 'a1b2c3d4' }), 'CZ-JMK-Blucina-A1B2');
});

test('long names fit an advert and keep the key', () => {
  const name = nodeName({ country: 'CZ', area: 'VYS', place: 'Žďár nad Sázavou', key: 'a1b2' });
  assert.equal(name, 'CZ-VYS-Zdar-nad-Sa-A1B2');
  assert.equal(name.length, 23);
});

test('position', () => {
  assert.deepEqual(parsePosition('49.0553, 16.6445'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('49.0553N, 16.6445E'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('33.86S 151.2E'), { lat: -33.86, lon: 151.2 });
  assert.equal(parsePosition('Blučina'), null);
  assert.equal(parsePosition('149.0, 16.6'), null);
});
