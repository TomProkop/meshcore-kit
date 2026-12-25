const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { findArea, isoArea, suggestPlace, slug, nodeName, parsePosition } = require('./name.js');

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

test('area by default', () => {
  assert.equal(isoArea(zdar), null);
  assert.deepEqual(isoArea({ state: 'Hessen', 'ISO3166-2-lvl4': 'DE-HE' }), { code: 'HE', name: 'Hessen' });
  const milan = { county: 'Milano', 'ISO3166-2-lvl6': 'IT-MI', state: 'Lombardia', 'ISO3166-2-lvl4': 'IT-25' };
  assert.deepEqual(isoArea(milan), { code: 'MI', name: 'Milano' });
});

test('place', () => {
  const region = { code: 'VYS', name: 'Kraj Vysočina' };
  assert.equal(suggestPlace(zdar, region), 'Žďár');
  assert.equal(suggestPlace({ town: 'Velké Meziříčí' }, region), 'Velké Meziříčí');
  assert.equal(suggestPlace({ suburb: 'Altstadt', city: 'Frankfurt am Main' }, null), 'Frankfurt');
});

test('place in a city that is its own area', () => {
  const prague = { code: 'PHA', name: 'Praha' };
  assert.equal(suggestPlace({ quarter: 'Klíčov', suburb: 'Praha 9', city: 'Praha' }, prague), 'Klíčov');
  assert.equal(suggestPlace({ suburb: 'Praha 9', city: 'Praha' }, prague), 'Praha');
});

test('countries', () => {
  const dir = path.join(__dirname, '../countries');
  const read = file => JSON.parse(fs.readFileSync(path.join(dir, file)));
  const files = fs.readdirSync(dir).filter(f => !['README.md', 'index.json'].includes(f));
  assert.deepEqual(read('index.json').map(c => `${c}.json`).sort(), files.sort());

  for (const file of files) {
    assert.match(file, /^[a-z]{2}\.json$/);
    const { lang, source, analyzer, center, guides = {}, regions = [], areas = {}, steps = [], ...rest } = read(file);
    assert.deepEqual(rest, {}, file);
    assert.equal(center.length, 2, file);
    assert.match(lang ?? 'en', /^(cs|en)$/, file);
    for (const code of Object.values(areas)) assert.match(code, /^[A-Z0-9-]{1,8}$/, file);
    for (const region of regions) assert.match(region, /^[a-z0-9-]*(\{area\})?( [a-z0-9-]+)?$/, file);
    const links = steps.flatMap(step => step.links ?? []).map(link => link.url);
    for (const url of [source, analyzer, ...Object.values(guides), ...links].filter(Boolean)) assert.match(url, /^https:\/\//, file);
  }
});

test('slug', () => {
  assert.equal(slug('Žďár nad Sázavou'), 'Zdar-nad-Sazavou');
  assert.equal(slug('Łódź / Süd 🐓'), 'Lodz-Sud');
});

test('name', () => {
  const zdar = { country: 'cz', area: 'vys', place: 'Žďár' };
  assert.equal(nodeName(zdar), 'CZ-VYS-Zdar');
  assert.equal(nodeName({ ...zdar, suffix: 'Strojírny' }), 'CZ-VYS-Zdar-Strojirny');
});

test('long names fit an advert and keep the suffix', () => {
  const name = nodeName({ country: 'CZ', area: 'VYS', place: 'Velké Meziříčí', suffix: 'Room' });
  assert.equal(name, 'CZ-VYS-Velke-Mezir-Room');
  assert.equal(name.length, 23);
});

test('position', () => {
  assert.deepEqual(parsePosition('49.0553, 16.6445'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('49.0553N, 16.6445E'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('33.86S 151.2E'), { lat: -33.86, lon: 151.2 });
  assert.equal(parsePosition('Blučina'), null);
  assert.equal(parsePosition('149.0, 16.6'), null);
});
