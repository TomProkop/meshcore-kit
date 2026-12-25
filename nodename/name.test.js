const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { findArea, isoArea, suggestNames, slug, nodeName, parsePosition } = require('./name.js');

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
  const vienna = { suburb: 'Wieden', city: 'Wien', 'ISO3166-2-lvl4': 'AT-9', postcode: '1040' };
  assert.deepEqual(findArea(vienna, { 1040: 'W04', 'AT-9': 'W' }), { code: 'W04', name: 'Wien' });
});

test('area by default', () => {
  assert.equal(isoArea(zdar), null);
  assert.deepEqual(isoArea({ state: 'Hessen', 'ISO3166-2-lvl4': 'DE-HE' }), { code: 'HE', name: 'Hessen' });
  const milan = { county: 'Milano', 'ISO3166-2-lvl6': 'IT-MI', state: 'Lombardia', 'ISO3166-2-lvl4': 'IT-25' };
  assert.deepEqual(isoArea(milan), { code: 'MI', name: 'Milano' });
});

const vysocina = { code: 'VYS', name: 'Kraj Vysočina' };
const prague = { code: 'PHA', name: 'Praha' };
const names = (...args) => suggestNames(...args).map(n => slug(`${n.place} ${n.suffix}`));

test('town', () => {
  assert.deepEqual(names(zdar, vysocina), ['Zdar']);
  assert.deepEqual(names({ town: 'Beroun', suburb: 'Zavadilka' }, { code: 'STC' }), ['Beroun-Zavadilka', 'Beroun']);
});

test('hill', () => {
  const hill = (distance, below) => [{ type: 'peak', name: 'Harusův kopec', distance, below }];
  assert.deepEqual(names(zdar, vysocina, hill(90, 12)), ['Harusuv-Kopec', 'Zdar']);
  assert.deepEqual(names(zdar, vysocina, hill(90, 35)), ['Zdar']);
  assert.deepEqual(names({ village: 'Blučina' }, { code: 'JMK' }, hill(400, 5)), ['Blucina']);
  assert.deepEqual(names(zdar, vysocina, hill(3000)), ['Zdar']);
});

test('village that belongs to a town', () => {
  assert.deepEqual(names({ neighbourhood: 'Sychotín', village: 'Rudka', town: 'Kunštát' }, { code: 'JMK' }),
    ['Kunstat-Rudka', 'Rudka', 'Rudka-Sychotin']);
});

test('city', () => {
  const brno = { road: 'Úvoz', suburb: 'Staré Brno', borough: 'Brno-střed', city: 'Brno' };
  assert.deepEqual(names(brno, { code: 'JMK' }), ['Stare-Brno', 'Brno-Stred', 'Brno-Uvoz', 'Brno']);
  assert.deepEqual(names({ road: '2031', village: 'Plzeň 5-Křimice', city: 'Plzeň' }, { code: 'PLZ' }), ['Plzen-Krimice', 'Plzen']);
});

test('city with a long name', () => {
  assert.deepEqual(names({ suburb: 'Kukleny', city: 'Hradec Králové' }, { code: 'HKK' }), ['HK-Kukleny', 'Hradec-Kralove']);
  assert.deepEqual(names({ road: 'Gen. Janka', suburb: 'Mariánské Hory', city: 'Ostrava' }, { code: 'MSK' }), ['Marianske-Hory', 'Ostrava']);
  assert.deepEqual(names({ suburb: 'Altstadt', city: 'Frankfurt am Main' }, { code: 'HE' }), ['Altstadt', 'Frankfurt']);
});

test('city that is its own area', () => {
  const satalice = { road: 'Za Kapličkou', suburb: 'Praha-Satalice', city_district: 'obvod Praha 9', city: 'Praha' };
  assert.deepEqual(names(satalice, prague), ['Satalice']);
  assert.deepEqual(names(satalice, prague, [{ type: 'spot', name: 'Praha-Satalice', distance: 300 }]), ['Satalice']);
  assert.deepEqual(names({ road: 'Pod Hybšmankou', suburb: 'Smíchov', city: 'Praha' }, prague), ['Smichov']);
  assert.deepEqual(names({ suburb: 'Praha 9', city: 'Praha' }, prague), ['Praha']);
});

test('spots without the town are only for cities', () => {
  const brewery = [{ type: 'spot', name: 'Pivovar', distance: 90 }];
  assert.deepEqual(names({ town: 'Lanškroun' }, { code: 'PAK' }, brewery), ['Lanskroun']);
  assert.deepEqual(names({ suburb: 'Mariánské Hory', city: 'Ostrava' }, { code: 'MSK' }, [{ type: 'spot', name: 'Dolní Vítkovice', distance: 90 }]),
    ['Dolni-Vitkovice', 'Marianske-Hory', 'Ostrava']);
});

test('room for "-Room"', () => {
  const spots = [{ type: 'spot', name: 'náměstí Svobody', distance: 30 }, { type: 'spot', name: 'Česká', distance: 200 }];
  assert.equal(names({ city: 'Brno' }, { code: 'JMK' }, spots)[0], 'Brno-Nam-Svobody');
  assert.equal(names({ city: 'Brno' }, { code: 'JMK' }, spots, 5)[0], 'Brno-Ceska');
});

test('nearest spot goes before the quarter', () => {
  const spot = (name, distance) => ({ type: 'spot', name, distance });
  const vysocany = { suburb: 'Vysočany', city: 'Praha' };
  assert.deepEqual(names(vysocany, prague, [spot('Praha-Kolbenova', 90), spot('náměstí OSN', 150), spot('Letňany', 900)]),
    ['Kolbenova', 'Nam-OSN', 'Vysocany']);
  const brno = { suburb: 'Líšeň', city: 'Brno' };
  assert.deepEqual(names(brno, { code: 'JMK' }, [spot('Univerzitní kampus', 50), spot('Jírova', 120)]), ['Brno-Jirova', 'Brno-Lisen', 'Brno']);
  assert.deepEqual(names({ town: 'Vyškov' }, { code: 'JMK' }, [spot('Vyškov, Palánek', 190), spot('Pivovar Vyškov, a.s.', 210)]),
    ['Vyskov-Palanek', 'Pivovar-Vyskov', 'Vyskov']);
  assert.deepEqual(names({ village: 'Blučina' }, { code: 'JMK' }, [spot('Blučina, náves', 50)]), ['Blucina', 'Blucina-Naves']);
});

test('countries', () => {
  const dir = path.join(__dirname, '../countries');
  const read = file => JSON.parse(fs.readFileSync(path.join(dir, file)));
  const files = fs.readdirSync(dir).filter(f => !['README.md', 'index.json'].includes(f));
  assert.deepEqual(read('index.json').map(c => `${c}.json`).sort(), files.sort());

  for (const file of files) {
    assert.match(file, /^[a-z]{2}\.json$/);
    const {
      status, checked, source, center, lang, example, area, areas = {},
      analyzer, guides = {}, regions = [], steps = [], ...rest
    } = read(file);
    assert.deepEqual(rest, {}, file);
    assert.match(status, /^(agreed|common|proposed)$/, file);
    assert.match(checked, /^\d{4}-\d\d-\d\d$/, file);
    assert.match(area ?? 'ask', /^(ask|postcode)$/, file);
    assert.equal(center.length, 2, file);
    assert.match(lang ?? 'en', /^(cs|en)$/, file);
    for (const code of Object.values(areas)) assert.match(code, /^[A-Z0-9-]{1,8}$/, file);
    for (const region of regions) assert.match(region, /^[a-z0-9-]*(\{area\})?( [a-z0-9-]+)?$/, file);
    const links = steps.flatMap(step => step.links ?? []).map(link => link.url);
    for (const url of [source, analyzer, ...Object.values(guides), ...links].filter(Boolean)) assert.match(url, /^https:\/\//, file);
  }
});

test('slug', () => {
  assert.equal(slug('Žďár nad Sázavou'), 'Zdar-Nad-Sazavou');
  assert.equal(slug('Łódź / Süd 🐓'), 'Lodz-Sud');
  assert.equal(slug('BLUCINA'), slug('blucina'));
  assert.equal(slug('VUT fsi 2'), 'VUT-Fsi-2');
});

test('name', () => {
  const zdar = { country: 'cz', area: 'vys', place: 'Žďár' };
  assert.equal(nodeName(zdar), 'CZ-VYS-Zdar');
  assert.equal(nodeName({ ...zdar, suffix: 'Strojírny' }), 'CZ-VYS-Zdar-Strojirny');
  assert.equal(nodeName({ ...zdar, place: 'VELKÉ meziříčí', suffix: 'a1b2' }), 'CZ-VYS-Velke-Mezir-A1B2');
  assert.equal(nodeName({ ...zdar, place: 'Vrch svatého Kříže' }), 'CZ-VYS-Vrch-Svateho');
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
