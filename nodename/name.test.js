const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { findArea, suggestPlace, slug, nodeName, parsePosition } = require('./name.js');

const zdar = {
  suburb: 'Žďár nad Sázavou 6', town: 'Žďár nad Sázavou',
  district: 'okres Žďár nad Sázavou', 'ISO3166-2-lvl5': 'CZ-635',
  region: 'Kraj Vysočina', 'ISO3166-2-lvl4': 'CZ-63',
};

test('area by ISO code or by name', () => {
  assert.deepEqual(findArea(zdar, { 'CZ-63': 'VYS' }), { code: 'VYS', name: 'Kraj Vysočina' });
  assert.deepEqual(findArea(zdar, { 'okres Žďár nad Sázavou': 'ZR' }), { code: 'ZR', name: 'okres Žďár nad Sázavou' });
  assert.equal(findArea(zdar, { 'CZ-64': 'JMK' }), null);
  assert.equal(findArea(zdar), null);
});

test('place does not repeat the town from the code', () => {
  const region = { code: 'VYS', name: 'Kraj Vysočina' };
  const district = { code: 'ZR', name: 'okres Žďár nad Sázavou' };
  assert.equal(suggestPlace(zdar, [region]), 'Žďár nad Sázavou');
  assert.equal(suggestPlace(zdar, [region, district]), '');
  assert.equal(suggestPlace({ ...zdar, quarter: 'Stalingrad' }, [region, district]), 'Stalingrad');
  assert.equal(suggestPlace({ village: 'Sázava' }, [region, district]), 'Sázava');
});

test('countries', () => {
  const dir = path.join(__dirname, '../countries');
  const read = file => JSON.parse(fs.readFileSync(path.join(dir, file)));
  const files = fs.readdirSync(dir).filter(f => !['README.md', 'index.json'].includes(f));
  assert.deepEqual(read('index.json').map(c => `${c}.json`).sort(), files.sort());

  for (const file of files) {
    assert.match(file, /^[a-z]{2}\.json$/);
    const { source, analyzer, center, regions = [], areas, districts = {}, steps = [], ...rest } = read(file);
    assert.deepEqual(rest, {}, file);
    assert.equal(center.length, 2, file);
    for (const code of Object.values({ ...areas, ...districts })) assert.match(code, /^[A-Z0-9-]{1,8}$/, file);
    for (const region of regions) assert.match(region, /^[a-z0-9-]*(\{area\})?( [a-z0-9-]+)?$/, file);
    const links = steps.flatMap(step => step.links ?? []).map(link => link.url);
    for (const url of [source, analyzer, ...links].filter(Boolean)) assert.match(url, /^https:\/\//, file);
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
  const name = nodeName({ country: 'CZ', area: 'VYS-ZR', place: 'Velké Meziříčí', key: 'a1b2' });
  assert.equal(name, 'CZ-VYS-ZR-Velke-Me-A1B2');
  assert.equal(name.length, 23);
});

test('position', () => {
  assert.deepEqual(parsePosition('49.0553, 16.6445'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('49.0553N, 16.6445E'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('33.86S 151.2E'), { lat: -33.86, lon: 151.2 });
  assert.equal(parsePosition('Blučina'), null);
  assert.equal(parsePosition('149.0, 16.6'), null);
});
