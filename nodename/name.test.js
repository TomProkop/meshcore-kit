const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { findArea, slug, nodeName, parsePosition } = require('./name.js');

test('area comes from the first matching key', () => {
  const address = { district: 'okres Teplice', 'ISO3166-2-lvl4': 'CZ-42' };
  assert.equal(findArea(address, { 'CZ-42': 'ULK' }), 'ULK');
  assert.equal(findArea(address, { 'okres Teplice': 'TP', 'CZ-42': 'ULK' }), 'TP');
  assert.equal(findArea(address, {}), '');
});

test('territories', () => {
  const dir = path.join(__dirname, '../territories');
  for (const file of fs.readdirSync(dir).filter(f => f !== 'README.md')) {
    assert.match(file, /^[a-z]{2}\.json$/);
    const { source, analyzer, regions = [], areas, ...rest } = JSON.parse(fs.readFileSync(path.join(dir, file)));
    assert.deepEqual(rest, {}, file);
    for (const url of [source, analyzer].filter(Boolean)) assert.match(url, /^https:\/\//, file);
    for (const region of regions) assert.match(region, /^[a-z0-9-]*(\{area\})?( [a-z0-9-]+)?$/, file);
    for (const area of Object.values(areas)) assert.match(area, /^[A-Z0-9-]{1,8}$/, file);
  }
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
