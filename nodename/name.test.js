const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { findArea, isoArea, suggestNames, slug, label, nodeName, parsePosition } = require('./name.js');
const { KINDS, readLandmarks, countNamesakes } = require('./landmarks.js');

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
const names = (...args) => suggestNames(...args).map(label);

test('town', () => {
  assert.deepEqual(names(zdar, vysocina), ['Zdar']);
  assert.deepEqual(names(zdar, vysocina, [spot('place', 'Klub Žďár nad Sázavou', 90), spot('place', 'Gymnázium ve Žďáru nad Sázavou', 95), spot('place', 'Žďár VIII', 99)]).filter(n => /Saz|Vii/.test(n)), []);
  assert.deepEqual(names({ town: 'Beroun', suburb: 'Zavadilka' }, { code: 'STC' }), ['Beroun-Zavadilka', 'Beroun']);
});

test('hill', () => {
  const hill = (distance, below) => [{ type: 'peak', name: 'Harusův kopec', distance, below }];
  assert.deepEqual(names(zdar, vysocina, hill(90, 12)), ['HarusuvKopec', 'Zdar']);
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
  assert.deepEqual(names(brno, { code: 'JMK' }), ['Brno-Stare', 'Brno-Stred', 'Brno-Uvoz', 'Brno']);
  assert.deepEqual(names({ road: '2031', village: 'Plzeň 5-Křimice', city: 'Plzeň' }, { code: 'PLZ' }), ['Plzen-Krimice', 'Plzen']);
});

test('city with a long name', () => {
  assert.deepEqual(names({ suburb: 'Kukleny', city: 'Hradec Králové' }, { code: 'HKK' }), ['HK-Kukleny', 'HradecKralove']);
  assert.deepEqual(names({ road: 'Gen. Janka', suburb: 'Mariánské Hory', city: 'Ostrava' }, { code: 'MSK' }), ['Ostrava-MarHory', 'Ostrava-GenJanka', 'Ostrava']);
  assert.deepEqual(names({ suburb: 'Altstadt', city: 'Frankfurt am Main' }, { code: 'HE' }), ['Frankfur-Altstadt', 'Frankfurt']);
  assert.deepEqual(names({ town: 'Pardubice' }, { code: 'PAK' }, [spot('place', 'Zámek', 90), spot('place', 'Aquapark', 200)]), ['Pardubic-Zamek', 'Pardubic-Aquapar', 'Pardubice']);
});

test('city that is its own area', () => {
  const satalice = { road: 'Za Kapličkou', suburb: 'Praha-Satalice', city_district: 'obvod Praha 9', city: 'Praha' };
  assert.deepEqual(names(satalice, prague), ['Satalice']);
  assert.deepEqual(names(satalice, prague, [{ type: 'spot', name: 'Praha-Satalice', distance: 300 }]), ['Satalice']);
  assert.deepEqual(names({ road: 'Pod Hybšmankou', suburb: 'Smíchov', city: 'Praha' }, prague), ['Smichov']);
  assert.deepEqual(names({ suburb: 'Praha 9', city: 'Praha' }, prague), ['Praha']);
  assert.deepEqual(names({ quarter: 'Spandauer Vorstadt', suburb: 'Mitte', city: 'Berlin' }, { code: 'BE', name: 'Berlin' }, [spot('place', 'DDR Museum', 46)]),
    ['Mitte-DdrMuseum', 'Mitte-Vorstadt', 'Mitte']);
});

const spot = (type, name, distance, more) => ({
  type, name, distance, weight: KINDS[type]?.weight ?? 1, own: !['place', 'locality', 'square', 'stop'].includes(type), ...more,
});
const short = { náměstí: 'Nám', 'vodní nádrž': 'Nádrž', 'sběrný dvůr': '' };

test('interesting beats near', () => {
  const chodov = { suburb: 'Chodov', city: 'Praha' };
  const around = [spot('stop', 'Pod Chodovem', 90, { street: true }), spot('stop', 'Komerční zóna', 150), spot('castle', 'Chodovská tvrz', 300)];
  assert.deepEqual(names(chodov, prague, around), ['Chodov-Tvrz', 'Chodov-KomerZona', 'Chodov']);
});

test('spots in a town', () => {
  const jmk = { code: 'JMK' };
  assert.equal(names({ city: 'Praha', suburb: 'Chodov' }, { code: 'PHA', name: 'Praha' }, [spot('stop', 'Komerční zóna', 20), spot('castle', 'Chodovská tvrz', 600)])[0], 'Chodov-Tvrz');
  const vyskov = [spot('place', 'Pivovar Vyškov, a.s.', 210), spot('stop', 'Vyškov, Palánek', 100), spot('castle', 'Vyškov', 50)];
  assert.deepEqual(names({ town: 'Vyškov' }, jmk, vyskov), ['Vyskov-Pivovar', 'Vyskov-Palanek', 'Vyskov']);
  assert.deepEqual(names({ town: 'Holešov' }, { code: 'ZLK' }, [spot('water', 'Holešovský rybník', 90)]), ['Holesov-Rybnik', 'Holesov']);
  assert.deepEqual(names({ town: 'Lanškroun' }, { code: 'PAK' }, [spot('stop', 'Pivovar', 90)]), ['Lanskr-Pivovar', 'Lanskroun']);
  assert.deepEqual(names({ town: 'Lanškroun' }, { code: 'PAK' }, [spot('castle', 'Hrad Lanšperk', 90)]), ['Lanskr-Lansperk', 'Lanskroun']);
});

test('spots in a city', () => {
  const brno = { suburb: 'Líšeň', city: 'Brno' };
  const around = [spot('square', 'náměstí Svobody', 30), spot('place', 'Omega', 200)];
  assert.deepEqual(names(brno, { code: 'JMK' }, around, { short }), ['Brno-NamSvobody', 'Brno-Omega', 'Brno-Lisen', 'Brno']);
  assert.deepEqual(names({ city: 'Ostrava' }, { code: 'MSK' }, [spot('place', 'Sběrný dvůr', 30), spot('square', 'Ostrava, náměstí', 60)], { short }),
    ['Ostrava-Namesti', 'Ostrava']);
  const nearby = [spot('place', 'Dětská nemocnice', 400), spot('place', 'Vozovna Husovice', 560), spot('place', 'Vila Tugendhat', 440, { own: true }), spot('place', 'Phoenix Zeppelin', 10)];
  assert.deepEqual(names(brno, { code: 'JMK' }, nearby), ['Brno-Zeppelin', 'Brno-DetskaNem', 'Brno-VozHusovice', 'Brno-Tugendhat', 'Brno-Lisen', 'Brno']);
});

test('on a lake', () => {
  const lancov = { village: 'Lančov' };
  const lake = distance => [spot('water', 'vodní nádrž Vranov', distance)];
  assert.deepEqual(names(lancov, { code: 'JMK' }, lake(0), { short }), ['NadrzVranov', 'Lancov']);
  const village = { type: 'settlement', name: 'Lančov', distance: 400 };
  assert.deepEqual(names(lancov, { code: 'JMK' }, [...lake(300), village], { short }), ['Lancov', 'Lancov-NadVranov']);
  assert.deepEqual(names({ city: 'Brno' }, { code: 'JMK' }, [spot('water', 'Brněnská přehrada', 0, { aliases: ['Prýgl'] })]), ['Brno-Prehrada', 'Brno-Prygl', 'Brno']);
});

test('farther places are last', () => {
  const around = [spot('stop', 'Vyhlídka', 250), spot('castle', 'Hrad Sokol', 700, { far: true })];
  assert.deepEqual(names({ town: 'Beroun' }, { code: 'STC' }, around), ['Beroun-Vyhlidka', 'Beroun', 'Beroun-HradSokol']);
});

test('outside the village', () => {
  const fields = [spot('locality', 'Dlouhý grúň', 200), spot('stop', 'Kohútka', 100)];
  const village = { type: 'settlement', name: 'Nový Hrozenkov', distance: 300 };
  assert.deepEqual(names({ village: 'Nový Hrozenkov' }, { code: 'ZLK' }, fields), ['NovHroz-Grun', 'NovHroz-Kohutka', 'NovyHrozenkov']);
  assert.deepEqual(names({ village: 'Jiříkovice' }, { code: 'VYS' }, [spot('place', 'Strejčkův VIII', 90), spot('rock', 'VIII.', 95)]), ['Jirikovice']);
  assert.deepEqual(names({ village: 'Nový Hrozenkov' }, { code: 'ZLK' }, [...fields, village]), ['NovyHrozenkov', 'NovHroz-Grun', 'NovHroz-Kohutka']);
});

test('stations', () => {
  const stations = { train: 'Nádraží', subway: 'Metro' };
  const first = (address, area, name, more) => names(address, area, [spot('station', name, 300, { own: false, ...more })], { stations, short: { 'hl.n.': 'Hl Nádraží' } })[0];
  const zdar = { town: 'Žďár nad Sázavou' };
  assert.equal(first(zdar, { code: 'VYS' }, 'Žďár nad Sázavou'), 'Zdar-Nadrazi');
  assert.equal(first({ town: 'Vyškov' }, { code: 'JMK' }, 'Vyškov na Moravě'), 'Vyskov-Nadrazi');
  assert.equal(first({ city: 'Hradec Králové' }, { code: 'HKK' }, 'Hradec Králové hl.n.'), 'HK-HlNadrazi');
  assert.equal(first({ city: 'Ostrava' }, { code: 'MSK' }, 'Ostrava-Svinov'), 'Ostrava-Svinov');
  assert.equal(first({ city: 'Praha', suburb: 'Letňany' }, prague, 'Letňany', { subway: true }), 'Letnany-Metro');
  assert.equal(first({ city: 'Praha', suburb: 'Motol' }, prague, 'Nemocnice Motol', { subway: true }), 'Motol-Nemocnice');
});

test('inside a large place', () => {
  const inside = name => [spot('place', name, 0, { own: true, size: 1500 }), { type: 'settlement', name: 'Dukovany', distance: 400 }];
  assert.deepEqual(names({ city: 'Jihlava', suburb: 'Henčov' }, { code: 'VYS' }, inside('Letiště Jihlava')), ['Jihlava-Letiste', 'Jihlava-Hencov', 'Jihlava']);
  assert.equal(names({ city: 'Praha', suburb: 'Ruzyně' }, prague, inside('Letiště Václava Havla'))[0], 'Ruzyne-Letiste');
  assert.deepEqual(names({ village: 'Dukovany' }, { code: 'VYS' }, inside('Jaderná elektrárna Dukovany')), ['Dukovany-JE', 'Dukovany']);
});

test('names that repeat in the area', () => {
  const plzen = { city: 'Plzeň', suburb: 'Křimice' };
  assert.equal(names(plzen, { code: 'PLZ' }, [spot('square', 'náměstí Republiky', 20)], { short })[0], 'Plzen-Republiky');
  const gate = [spot('square', 'náměstí Interbrigády', 20), spot('castle', 'Litická brána', 200)];
  assert.deepEqual(names(plzen, { code: 'PLZ' }, gate, { short }).slice(0, 2), ['Plzen-LiticBrana', 'Plzen-Krimice']);
  assert.deepEqual(names({ village: 'Vranov nad Dyjí' }, { code: 'JMK' }, [spot('castle', 'Vranov', 290)], { namesakes: { Vranov: 1 } }), ['Vranov']);
  const novaVes = { village: 'Nová Ves', district: 'okres Kolín' };
  assert.deepEqual(names(novaVes, { code: 'STC' }, [], { namesakes: { 'Nová Ves': 6 } }), ['Kolin-NovaVes']);
  const jankovice = { village: 'Jankovice', district: 'okres Uherské Hradiště' };
  assert.deepEqual(names(jankovice, { code: 'ZLK' }, [], { namesakes: { Jankovice: 1 } }), ['UH-Jankovice']);
  assert.deepEqual(names({ suburb: 'Letňany', city: 'Praha' }, { code: 'PHA', name: 'Praha' }, [spot('rock', 'Skalka', 90)], { namesakes: { Skalka: 1 } }),
    ['Letnany-Skalka', 'Letnany']);
});

test('namesakes', () => {
  const at = (lat, tags) => ({ type: 'node', lat, lon: 14, tags });
  const skalka = lat => at(lat, { natural: 'peak', name: 'Skalka' });
  const here = { lat: 50, lon: 14, name: 'Skalka' };
  const elements = [skalka(50), skalka(50.01), skalka(50.2), skalka(50.21), at(50.5, { place: 'village', name: 'Skalka' })];
  assert.deepEqual(countNamesakes({ elements }, [{ ...here, type: 'peak' }]), { Skalka: 2 });
  assert.deepEqual(countNamesakes({ elements }, [{ ...here, type: 'settlement' }]), { Skalka: 0 });
  assert.deepEqual(countNamesakes({ elements: [] }, [{ ...here, type: 'rock' }]), { Skalka: 0 });
});

test('landmarks from OpenStreetMap', () => {
  const here = { lat: 50, lon: 14 };
  const area = (id, lat, size, tags) => ({ type: 'way', id, tags, bounds: { minlat: lat, minlon: 14, maxlat: lat + size, maxlon: 14 } });
  const read = elements => readLandmarks({ elements }, here);
  const elements = [
    { type: 'way', id: 1 },
    area(1, 49.99, .02, { aeroway: 'aerodrome', name: 'Letiště Jihlava', wikipedia: 'cs:Letiště Jihlava' }),
    area(2, 50, 0, { highway: 'residential', name: 'Jírova' }),
    { type: 'node', id: 3, tags: { shop: 'clothes', name: 'Pepco', brand: 'Pepco' }, lat: 50.001, lon: 14 },
    area(4, 50.003, .003, { man_made: 'bridge', name: 'Hitlerův pilíř', wikidata: 'Q1' }),
    area(5, 49.9, .2, { landuse: 'military', name: 'Vojenský újezd' }),
    { type: 'node', id: 1, tags: { highway: 'bus_stop', name: 'Brno, Jírova' }, lat: 50.001, lon: 14 },
    { type: 'node', id: 2, tags: { natural: 'peak', name: 'Letná', ele: '231' }, lat: 50.002, lon: 14 },
  ];
  assert.deepEqual(read(elements).map(l => [l.type, l.name, l.distance, l.street ?? null]),
    [['place', 'Letiště Jihlava', 0, false], ['stop', 'Brno, Jírova', 111, true], ['peak', 'Letná', 223, null]]);

  // Known are places that people use and those that a stop is named after.
  const weight = (tags, ...others) => read([area(1, 50.001, .003, tags), ...others]).find(l => l.name === tags.name).weight;
  const factory = { landuse: 'industrial', name: 'Žďas' };
  const stop = { type: 'node', id: 1, tags: { highway: 'bus_stop', name: 'Strojírenská, ŽĎAS' }, lat: 50.004, lon: 14 };
  assert.ok(weight({ shop: 'supermarket', name: 'Kaufland', brand: 'Kaufland' }) < weight({ leisure: 'park', name: 'U Ivana' }));
  assert.ok(weight({ leisure: 'park', name: 'U Ivana' }) < weight(factory));
  assert.ok(weight(factory, stop) < weight(factory));

  const [known, listed, unknown] = [{ wikipedia: 'cs:A' }, { wikidata: 'Q1' }, {}].map(tags => read([area(1, 50.001, .003, { name: 'A', ...tags })])[0]);
  assert.ok(known.weight < listed.weight && listed.weight < unknown.weight);
  assert.ok(known.weight < read([area(1, 50.001, .0005, { name: 'A', wikipedia: 'cs:A' })])[0].weight);
});

test('countries', () => {
  const dir = path.join(__dirname, '../countries');
  const read = file => JSON.parse(fs.readFileSync(path.join(dir, file)));
  const files = fs.readdirSync(dir).filter(f => !['README.md', 'index.json'].includes(f));
  assert.deepEqual(read('index.json').map(c => `${c}.json`).sort(), files.sort());

  for (const file of files) {
    assert.match(file, /^[a-z]{2}\.json$/);
    const {
      status, checked, source, center, lang, example, area, areas = {}, short = {}, stations = {},
      analyzer, guides = {}, regions = [], steps = [], ...rest
    } = read(file);
    assert.deepEqual(rest, {}, file);
    assert.match(status, /^(agreed|common|proposed)$/, file);
    assert.match(checked, /^\d{4}-\d\d-\d\d$/, file);
    assert.match(area ?? 'ask', /^(ask|postcode)$/, file);
    assert.equal(center.length, 2, file);
    assert.match(lang ?? 'en', /^(cs|en)$/, file);
    for (const code of Object.values(areas)) assert.match(code, /^[A-Z0-9-]{1,8}$/, file);
    for (const word of Object.values(stations)) assert.match(word, /^\p{Lu}\p{L}{3,8}$/u, file);
    for (const word of Object.values(short)) assert.match(word, /^[\p{L} ]{0,11}$/u, file);
    for (const region of regions) assert.match(region, /^[a-z0-9-]*(\{area\})?( [a-z0-9-]+)?$/, file);
    const links = steps.flatMap(step => step.links ?? []).map(link => link.url);
    for (const url of [source, analyzer, ...Object.values(guides), ...links].filter(Boolean)) assert.match(url, /^https:\/\//, file);
  }
});

test('slug', () => {
  assert.equal(slug('Žďár nad Sázavou'), 'ZdarNadSazavou');
  assert.equal(slug('Łódź / Süd 🐓'), 'LodzSud');
  assert.equal(slug('BLUCINA'), slug('blucina'));
  assert.equal(slug('VUT fsi 2'), 'VutFsi2');
  assert.equal(slug('náměstí OSN'), 'NamestiOSN');
});

test('name', () => {
  const zdar = { country: 'cz', area: 'vys', place: 'Žďár' };
  assert.equal(nodeName(zdar), 'CZ-VYS-Zdar');
  assert.equal(nodeName({ ...zdar, suffix: 'Strojírny' }), 'CZ-VYS-Zdar-Strojirny');
  assert.equal(nodeName({ ...zdar, place: 'VELKÉ meziříčí', suffix: 'a1b2' }), 'CZ-VYS-VelkeMeziri-A1B2');
  assert.equal(nodeName({ ...zdar, place: 'Vrch svatého Jana Křtitele' }), 'CZ-VYS-VrchSvatehoJana');
});

test('long names fit an advert and keep the suffix', () => {
  const name = nodeName({ country: 'CZ', area: 'VYS', place: 'Velké Meziříčí', suffix: 'West' });
  assert.equal(name, 'CZ-VYS-VelkeMeziri-West');
  assert.equal(name.length, 23);
  assert.equal(nodeName({ country: 'CZ', area: 'JMK', place: 'Brno', suffix: 'Omega-OBS' }), 'CZ-JMK-Brno-Omega-OBS');
  assert.equal(nodeName({ country: 'CZ', area: 'MSK', place: 'Lysá hora', suffix: 'EU' }), 'CZ-MSK-LysaHora-EU');
  assert.equal(nodeName({ country: 'CZ', area: 'JMK', place: 'OpenAlt' }), 'CZ-JMK-OpenAlt');
  assert.equal(nodeName({ country: 'be', area: 'žď', place: 'Lhota' }), 'BE-ZD-Lhota');
});

test('position', () => {
  assert.deepEqual(parsePosition('49.0553, 16.6445'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('49.0553N, 16.6445E'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('33.86S 151.2E'), { lat: -33.86, lon: 151.2 });
  assert.equal(parsePosition('Blučina'), null);
  assert.equal(parsePosition('149.0, 16.6'), null);
});
