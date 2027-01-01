import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { applyRules, languageOf, getArea, findArea, isoArea, joinAddress, suggestNames, slug, label, nodeName, pageName, parsePosition } from './name.js';
import { MAX_OWNER_BYTES, ownerInfo, readContact } from './owner.js';
import { hasNode, nearestRepeaters, readNodes } from './src/nodes.js';
import { PROFILE_FIELDS, knownValues, profileText } from './src/profile.js';
import { KINDS, isLatin, readLandmarks, countNamesakes } from './landmarks.js';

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

test('area by the rules of the country', () => {
  const address = { city: 'Halden', postcode: '1040', state: 'Hessen', 'ISO3166-2-lvl4': 'DE-HE' };
  assert.equal(getArea(address, { area: 'iso', areas: { 1040: 'W04' } }).code, 'W04');
  assert.equal(getArea(address, { area: 'postcode' }).code, '1040');
  assert.equal(getArea(address, { area: 'iso' }).code, 'HE');
  const byMunicipality = { area: 'municipality', areas: { Beek: 'ZAK', Montferland: 'DDM', Groningen: 'GRQ', 'BE-BRU': 'BRU', Nivelles: 'NIV' } };
  assert.equal(getArea({ village: 'Beek', municipality: 'Montferland' }, byMunicipality).code, 'DDM');
  assert.equal(getArea({ village: 'Vlagtwedde', municipality: 'Westerwolde', state: 'Groningen' }, byMunicipality), null);
  assert.equal(getArea({ village: 'Walhain-Saint-Paul', county: 'Nivelles' }, byMunicipality), null);
  assert.equal(getArea({ town: 'Ixelles - Elsene', region: 'Bruxelles', 'ISO3166-2-lvl4': 'BE-BRU' }, byMunicipality).code, 'BRU');
  assert.equal(getArea({}, { area: 'postcode' }), null);
});

const vysocina = { code: 'VYS', name: 'Kraj Vysočina' };
const prague = { code: 'PHA', name: 'Praha' };
const read = file => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../countries', `${file}.json`)));
function rulesOf(code, address = {}) {
  const country = read(code);
  const language = languageOf(country, { country_code: code, ...address });
  const words = read('index').languages.includes(language) ? read(`words/${language}`) : {};
  return applyRules(applyRules(read('default'), words), country, address);
}
const cz = rulesOf('cz');
const names = (address, area, landmarks, more) => suggestNames(address, area, landmarks, { ...cz, ...more }).map(label);

const spot = (type, name, distance, more) => ({
  type, name, distance, weight: KINDS[type]?.weight ?? 1, own: !['place', 'locality', 'square', 'stop'].includes(type), ...more,
});
const settlement = name => ({ type: 'settlement', name, distance: 300 });

test('rules: defaults, country, its part', () => {
  const at = { town: true, replace: { a: '1' }, areas: { 'AT-9': 'W' }, overrides: { 'AT-9': { town: false, areas: { 1010: 'W01' } } } };
  const rules = applyRules({ town: true, townLength: 8, replace: { b: '2' } }, at, { city: 'Wien', iso: 'AT-9' });
  assert.equal(rules.townLength, 8);
  assert.equal(rules.town, false);
  assert.deepEqual(rules.replace, { a: '1', b: '2' });
  assert.deepEqual(rules.areas, { 1010: 'W01', 'AT-9': 'W' });
  assert.equal(applyRules({ town: true }, at, { city: 'Linz' }).town, true);
  assert.deepEqual(applyRules({ area: 'iso' }), { area: 'iso' });
  const vienna = { city: 'Wien', 'ISO3166-2-lvl4': 'AT-9', postcode: '1010' };
  const local = applyRules(read('default'), read('at'), vienna);
  assert.deepEqual(suggestNames(vienna, findArea(vienna, local.areas), [spot('square', 'Stephansplatz', 5)], local).map(label), ['Stephansplatz', 'Wien']);
});

test('address by the borders of the municipality', () => {
  const border = { township: 'Vranov nad Dyjí', 'ISO3166-2-lvl4': 'CZ-64' };
  assert.deepEqual(names(joinAddress(border, { village: 'Lančov', road: '408', district: 'okres Znojmo' }), { code: 'JMK' }), ['Vranov']);
  const rudka = joinAddress({ town: 'Kunštát' }, { village: 'Rudka', town: 'Kunštát', suburb: 'Sychotín' });
  assert.equal(rudka.locality, 'Rudka');
  assert.equal(rudka.suburb, 'Sychotín');
  assert.equal(joinAddress({ municipality: 'Obecnice', county: 'okres Příbram' }, { village: 'Strašice', county: 'okres Rokycany' }).county, 'okres Příbram');
  const gerlikon = joinAddress({ town: 'Frauenfeld' }, { hamlet: 'Bewangen', village: 'Gerlikon', town: 'Frauenfeld' });
  assert.deepEqual(names(gerlikon, { code: 'TG' }), ['Frauenfeld-Bewang', 'Frauenfeld-Gerlik', 'Frauenfeld']);
  assert.deepEqual(names(gerlikon, { code: 'TG' }, [{ ...settlement('Gerlikon'), isVillage: true, distance: 63 }]), ['Frauenfeld-Gerlik', 'Frauenfeld-Bewang', 'Frauenfeld']);
  const home = border => names(joinAddress(border, border), { code: 'XX' })[0];
  assert.equal(home({ village: 'Avelin', municipality: 'Lille', county: 'Nord' }), 'Avelin');
  assert.equal(home({ village: 'Bisingen', municipality: 'VVG der Gemeinde Bisingen' }), 'Bisingen');
  assert.deepEqual(findArea(joinAddress({ county: 'Milano', 'ISO3166-2-lvl6': 'IT-MI' }, { postcode: '20121' }), { 'IT-MI': 'MI' }), { code: 'MI', name: 'Milano' });
});

test('town', () => {
  assert.deepEqual(names(zdar, vysocina), ['Zdar']);
  assert.deepEqual(names({ town: 'Beroun', suburb: 'Zavadilka' }, { code: 'STC' }), ['Beroun-Zavadilka', 'Beroun']);
  assert.deepEqual(names({ town: 'Kunštát', locality: 'Rudka' }, { code: 'JMK' }, [spot('castle', 'Zámek', 90), settlement('Rudka')]), ['Kunstat-Rudka', 'Kunstat-Zamek', 'Kunstat']);
});

test('the town has always the same form', () => {
  const first = (address, name) => names(address, { code: 'XXX' }, [spot('place', name, 90)]);
  assert.deepEqual(first({ city: 'Hradec Králové' }, 'Zámek'), ['HradKral-Zamek', 'HradKral']);
  assert.deepEqual(first({ municipality: 'Velké Meziříčí' }, 'Zámek'), first({ town: 'Velké Meziříčí' }, 'Zámek'));
  assert.deepEqual(first({ town: 'Pardubice' }, 'Aquapark'), ['Pardubice-Aquap', 'Pardubice']);
  assert.deepEqual(first({ city: 'Frankfurt am Main' }, 'Römer'), ['Frankfurt-Romer', 'Frankfurt']);
  assert.deepEqual(names({ city: 'Apeldoorn', suburb: 'Ugchelen' }, { code: 'GE' }, [], { towns: { Apeldoorn: 'APD' } }), ['APD-Ugchelen', 'APD']);
});

test('things without a name', () => {
  const thing = (kind, distance, more) => spot('tower', undefined, distance, { own: false, kind, ...more });
  const mast = 'tower:type=communication';
  const outside = { ...settlement('Blučina'), distance: 900 };
  assert.deepEqual(names({ village: 'Blučina' }, { code: 'JMK' }, [thing(mast, 20), outside]), ['Blucina-Vysilac', 'Blucina']);
  assert.deepEqual(names({ village: 'Blučina' }, { code: 'JMK' }, [thing(mast, 300), thing(mast, 400), outside]), ['Blucina']);
  assert.deepEqual(names({ municipality: 'Chvalatice' }, { code: 'JMK' }, [thing(mast, 20), outside]), ['Chvalatice-Vez', 'Chvalatice']);
  assert.deepEqual(names({ municipality: 'Chvalatice' }, { code: 'JMK' }, [thing('building=church', 20), outside]), ['Chvalatice']);
  const church = thing('building=church', 90, { name: 'Nalezení svatého Kříže' });
  assert.deepEqual(names({ village: 'Blučina' }, { code: 'JMK' }, [church, outside]), ['Blucina-Kostel', 'Blucina']);
});

test('schools', () => {
  const school = (name, distance, type = 'school') => spot(type, name, distance, { own: false, kind: 'amenity=school', weight: 4 });
  const chlumec = { town: 'Chlumec nad Cidlinou' }, more = [1, 2, 3].map(() => school('Základní škola', 900, 'other'));
  assert.equal(names(chlumec, { code: 'HKK' }, [school('Základní škola, Chlumec nad Cidlinou', 0)])[0], 'Chlumec-Skola');
  assert.deepEqual(names(zdar, vysocina, [school(undefined, 0), spot('place', 'Farská humna', 130), ...more]), ['Zdar-FarskaHumna', 'Zdar-Skola', 'Zdar']);
  assert.equal(names(zdar, vysocina, [school('4.ZŠ', 0), ...more])[0], 'Zdar-4ZS');
  assert.equal(names(zdar, vysocina, [school('ZŠ Žďár nad Sázavou Švermova', 0), ...more])[0], 'Zdar-ZsSvermova');
  assert.equal(names(zdar, vysocina, [school('Škola Na Radosti', 0), ...more])[0], 'Zdar-NaRadosti');
});

test('cut names can be read', () => {
  const first = name => names({ city: 'Hradec Králové' }, { code: 'HKK' }, [spot('place', name, 90)])[0];
  assert.equal(first('Ulrichovo náměstí'), 'HradKral-Ulrich');
  assert.equal(first('Flemingovo náměstí'), 'HradKral-Fleming');
  assert.equal(first('Václavské náměstí'), 'HradKral-Vaclav');
  assert.equal(first('Pragovka'), 'HradKral-Pragov');
  assert.equal(first('náměstí Jana Palacha'), 'HradKral-Palacha');
  assert.equal(first('náměstí T. G. Masaryka'), 'HradKral-Masaryk');
  assert.equal(first('náměstí T. G. M.'), 'HradKral-NamTGM');
  assert.equal(first('E.ON stadion'), 'HradKral-EOnStad');
  assert.equal(first('Průmyslový areál (bývalý důl)'), 'HradKral-Areal');
  for (const name of ['(Hradec Králové)', 'Sbor Milíče z Kroměříže', 'svatý Stanislav', 'ZŠ a SŠ Kupeckého']) assert.equal(first(name), 'HradKral', name);
});

test('one of more parks is not just a park', () => {
  const parks = ['Jiráskovy sady', 'Žižkovy sady'].map(name => spot('place', name, 200));
  assert.deepEqual(names({ city: 'Hradec Králové' }, { code: 'HKK' }, parks), ['HradKral']);
  assert.deepEqual(names({ city: 'Hradec Králové' }, { code: 'HKK' }, parks.slice(1)), ['HradKral-Sady', 'HradKral']);
});

test('English names', () => {
  const seat = { type: 'peak', name: "Arthur's Seat", distance: 10 };
  assert.deepEqual(names({ city: 'City of Edinburgh' }, { code: 'SCT' }, [seat]), ['ArthursSeat', 'Edinburgh']);
  assert.deepEqual(names({ city: 'Greater London' }, { code: 'ENG' }), ['London']);
  const park = spot('place', 'Griffith Park', 0, { own: true, size: 4000 });
  assert.deepEqual(names({ city: 'Los Angeles' }, { code: 'CA' }, [park]), ['LosAngeles-Griffi', 'LosAngeles']);
});

test('first word of a name only if it says something', () => {
  const found = names({ town: 'Žďár nad Sázavou' }, vysocina, [spot('place', 'Svaté Trojice', 88, { own: true, size: 9 })]);
  assert.ok(found.includes('Zdar-SvTrojice') && !found.includes('Zdar-Svate'), found.join());
});

test('famous places abroad', () => {
  const inside = name => [spot('place', name, 0, { own: true, size: 180 }), settlement('Midtown')];
  assert.equal(names({ city: 'New York', suburb: 'Manhattan' }, { code: 'NY', name: 'New York' }, inside('Empire State Building'))[0], 'Manhattan-Empire');
  assert.deepEqual(names({ city: 'Barcelona' }, { code: 'CT' }, inside('Sagrada Família')), ['Barcelona-Sagrada', 'Barcelona-Familia', 'Barcelona']);
  assert.equal(names({ city: 'Amsterdam' }, { code: 'NH' }, [spot('square', 'Dam', 0)])[0], 'Amsterdam-Dam');
  assert.equal(names({ city: 'Kraków' }, null, inside('Wawel'))[0], 'Krakow-Wawel');
  const vienna = [{ type: 'quarter', name: 'Schönbrunn', level: 10 }, ...inside('Schlosspark Schönbrunn')];
  assert.equal(names({ city: 'Wien' }, { code: 'W13', name: 'Wien' }, vienna, { town: false })[0], 'Schonbrunn');
  const hallstatt = { ...settlement('Hallstatt'), isVillage: true };
  assert.equal(names({ city: 'Hallstatt', locality: 'Lahn' }, { code: 'GM' }, [hallstatt, spot('place', 'Museum', 20)])[0], 'Hallstatt-Museum');
});

test('no two choices for the same thing', () => {
  const ponds = ['Kačenec I', 'Kačenec II', 'Kačenec'].map(name => spot('place', name, 200));
  assert.deepEqual(names({ town: 'Vyškov' }, { code: 'JMK' }, ponds), ['Vyskov-Kacenec', 'Vyskov']);
  assert.deepEqual(names({ city: 'Tábor' }, { code: 'JHC' }, [spot('place', 'Tabačka', 90)]), ['Tabor-Tabacka', 'Tabor']);
  const twice = [spot('place', 'Zelený trh', 50), spot('square', 'Zelený trh', 60)];
  assert.deepEqual(names({ town: 'Vyškov' }, { code: 'JMK' }, twice), ['Vyskov-ZelenyTrh', 'Vyskov']);
});

test('a square goes before the statue on it', () => {
  const found = suggestNames({ country_code: 'cz', town: 'Rožnov pod Radhoštěm' }, { code: 'ZLK' }, [spot('square', 'Masarykovo náměstí', 50), spot('artwork', 'T. G. Masaryk', 50, { weight: 13 })], cz);
  assert.equal(label(found[0]), 'Roznov-Masaryk');
  assert.equal(found[0].from.name, 'Masarykovo náměstí');
});

test('a town with two names', () => {
  const found = names({ town: 'Brandýs nad Labem-Stará Boleslav' }, { code: 'STC' }, [spot('castle', 'zámek Brandýs nad Labem', 50, { knownAs: 'Brandýs nad Labem' })]);
  assert.deepEqual(found, ['Brandys-Zamek', 'Brandys']);
});

test('German districts', () => {
  const at = address => {
    const rules = rulesOf('de', address);
    const area = getArea(address, rules);
    return nodeName({ country: 'de', area: area.code, ...suggestNames(address, area, [spot('place', 'Rathaus', 50)], rules)[0] });
  };
  assert.equal(at({ village: 'Fernwald', county: 'Landkreis Gießen', state: 'Hessen', 'ISO3166-2-lvl4': 'DE-HE' }), 'DE-HE-GI-Fernwald-Ratha');
  assert.equal(at({ suburb: 'Beuel', city: 'Bonn', state: 'Nordrhein-Westfalen', 'ISO3166-2-lvl4': 'DE-NW' }), 'DE-NW-BN-Beuel-Rathaus');
  assert.equal(at({ suburb: 'Biesnitz', town: 'Görlitz', county: 'Görlitz', state: 'Sachsen', 'ISO3166-2-lvl4': 'DE-SN' }), 'DE-SN-GR-Goerlitz-Ratha');
  // Hamm is a city too, but not this one.
  assert.equal(at({ suburb: 'Hamm', city: 'Hamburg', 'ISO3166-2-lvl4': 'DE-HH' }), 'DE-HH-Hamm-Rathaus');
  assert.equal(at({ city: 'Bremerhaven', state: 'Bremen', 'ISO3166-2-lvl4': 'DE-HB' }), 'DE-HB-Bremerha-Rathaus');
});

test('hill', () => {
  const hill = (distance, below) => ({ type: 'peak', name: 'Harusův kopec', distance, below });
  assert.deepEqual(names(zdar, vysocina, [hill(90, 12)]), ['HarusuvKopec', 'Zdar']);
  assert.deepEqual(names(zdar, vysocina, [hill(90, 12), settlement('Radňovice')]), ['Zdar-HarusKopec', 'Zdar']);
  assert.deepEqual(names(zdar, vysocina, [hill(90, 35), settlement('Radňovice')]), ['Zdar']);
  assert.deepEqual(names(zdar, vysocina, [hill(160, 25), settlement('Radňovice')]), ['Zdar']);
  assert.deepEqual(names({ village: 'Blučina' }, { code: 'JMK' }, [hill(160, 25)]), ['HarusuvKopec', 'Blucina']);
  assert.deepEqual(names({ village: 'Blučina' }, { code: 'JMK' }, [hill(250, 25)]), ['Blucina']);
  assert.deepEqual(names({ village: 'Milešov' }, { code: 'ULK' }, [{ ...hill(9), name: 'Milešovka' }]), ['Milesovka', 'Milesov']);
  assert.deepEqual(names(zdar, vysocina, [{ ...hill(9), name: 'Žďár' }, settlement('Žďár')]), ['Zdar']);
  assert.deepEqual(names({ village: 'Blučina' }, { code: 'JMK' }, [hill(400)]), ['Blucina']);
  assert.deepEqual(names(zdar, vysocina, [hill(3000)]), ['Zdar']);
  assert.deepEqual(names(zdar, vysocina, [{ ...hill(9), name: 'Skalka' }], { namesakes: { Skalka: 2 } }), ['Zdar-Skalka', 'Zdar']);
});

test('buildings that a repeater hangs on', () => {
  const at = { lat: 50, lon: 15 };
  const first = (town, tags) => names({ town }, { code: 'ZLK' }, readLandmarks({ elements: [{ type: 'node', id: 1, ...at, tags }] }, at, Object.keys(cz.words)), cz)[0];
  assert.equal(first('Tišnov', { amenity: 'fire_station' }), 'Tisnov-Hasicarna');
  assert.equal(first('Uherský Ostroh', { amenity: 'fire_station' }), 'UherOstr-Hasici');
  assert.equal(first('Tišnov', { tourism: 'viewpoint', name: 'Klucanina rozhledna' }), 'Tisnov-Rozhledna');
});

test('hill on a border', () => {
  const on = (country_code, tags) => suggestNames({ village: 'Malá Úpa', country_code }, { code: 'HKK' },
    readLandmarks({ elements: [{ type: 'node', id: 1, lat: 50, lon: 15, tags: { natural: 'peak', ...tags } }] }, { lat: 50, lon: 15 }), cz)[0].place;
  const snezka = { name: 'Śnieżka / Sněžka', 'name:cs': 'Sněžka', 'name:pl': 'Śnieżka', wikipedia: 'pl:Śnieżka' };
  assert.equal(on('cz', snezka), 'Snezka');
  assert.equal(on('pl', snezka), 'Sniezka');
  assert.equal(on('cz', { 'name:cs': 'Velká Javořina', 'name:sk': 'Veľká Javorina' }), 'VelkaJavorina');
  assert.equal(on('cz', { name: 'Smrk', 'name:de': 'Tafelfichte' }), 'Smrk');
});

test('known landmark outside settlements', () => {
  const trosky = spot('castle', 'hrad Trosky', 0, { knownAs: 'Trosky', size: 184, kind: 'castle_type=defensive' });
  const village = (name, distance) => ({ ...settlement(name), isVillage: true, distance });
  const first = (address, ...landmarks) => names(address, { code: 'LBK' }, landmarks)[0];
  assert.equal(first({ village: 'Troskovice' }, trosky, village('Troskovice', 805)), 'Trosky');
  assert.equal(first({ village: 'Troskovice' }, trosky, village('Troskovice', 400)), 'Troskovice-Hrad');
  assert.equal(first({ village: 'Troskovice' }, trosky, { ...settlement('Turnov'), distance: 805 }), 'Troskovice-Hrad');
  assert.equal(first({ village: 'Troskovice' }, { ...trosky, distance: 150 }), 'Troskovice-Hrad');
  assert.equal(first({ village: 'Trosky' }, trosky), 'Trosky-Hrad');
  assert.equal(first({ village: 'Trosky' }, { type: 'peak', name: 'Trosky', distance: 80 }, trosky), 'Trosky-Hrad');
  assert.equal(first({ city: 'Liberec' }, trosky), 'Liberec-Trosky');
  assert.equal(first({ village: 'Nedvědice' }, { ...trosky, name: 'Pernštejn', knownAs: 'Pernštejn' }, village('Pernštejn', 289)), 'Nedvedice-Hrad');
  const visited = (name, more) => ({ ...trosky, name, knownAs: name, isVisited: true, ...more });
  assert.equal(first({ village: 'Nedvědice' }, visited('Pernštejn'), village('Pernštejn', 289)), 'Pernstejn');
  assert.equal(first({ village: 'Schwangau' }, visited('Schloss Neuschwanstein')), 'Neuschwanstein');
  const spis = { type: 'peak', name: 'Spišský hradný vrch', knownAs: 'Spišský hradný vrch', distance: 92 };
  assert.equal(first({ village: 'Žehra' }, spis, visited('Spišský hrad', { distance: 0, size: 300 })), 'SpisskyHrad');
  const rock = { type: 'peak', name: 'Malá skála', distance: 80 };
  assert.equal(first({ village: 'Troskovice' }, rock, trosky), 'Trosky');
  assert.equal(first({ village: 'Troskovice' }, trosky, { ...rock, name: 'Kozákov', knownAs: 'Kozákov' }), 'Kozakov');
});

test('a node on a hill in a town has the name of the hill', () => {
  const top = (name, more) => ({ type: 'peak', name, distance: 80, below: 5, weight: 3, ...more });
  const around = [spot('square', 'náměstí Milady Horákové', 150, { weight: .5 }), settlement('Slovany')];
  assert.equal(names({ city: 'Plzeň' }, { code: 'PLZ' }, [top('Velká Homolka'), ...around])[0], 'Plzen-Homolka');
  assert.equal(names({ town: 'Trutnov' }, { code: 'HKK' }, [top('Zelený kopec'), ...around])[0], 'Trutnov-ZelKopec');
  assert.equal(names({ town: 'Hodkovice nad Mohelkou' }, { code: 'LBK' }, [top('Kostelní vrch'), ...around])[0], 'Hodkovice-Vrch');
  assert.equal(names({ town: 'Mnichovo Hradiště' }, { code: 'STC' }, [top('Čertoviny'), ...around])[0], 'MnicHrad-Certov');
});

test('unknown hill replaces the town only where nothing else is', () => {
  const hill = { type: 'peak', name: 'Kostelík', distance: 80 };
  const village = distance => ({ ...settlement('Kladruby'), isVillage: true, distance });
  const list = (...landmarks) => names({ village: 'Kladruby' }, { code: 'STC' }, landmarks, { words: cz.words });
  assert.equal(list(hill, village(1100))[0], 'Kostelik');
  assert.equal(list({ ...hill, name: 'Homole' }, village(700))[0], 'Kladruby-Homole');
  assert.equal(list(hill, village(700))[0], 'Kostelik'); // the two do not fit
  assert.deepEqual(list(hill, village(400), spot('water', 'Broďák', 300)), ['Kladruby-Brodak', 'Kladruby']);
  assert.equal(list({ ...hill, knownAs: 'Kostelík' }, village(700))[0], 'Kostelik');
  const more = names({ village: 'Kladruby' }, { code: 'STC' }, [hill], { namesakes: { Kostelík: 2 } });
  assert.ok(more.every(name => name.startsWith('Kladruby')), more.join());
  assert.equal(names({ village: 'Kladruby' }, { code: 'STC' }, [{ ...hill, knownAs: 'Kostelík', below: 45 }])[0], 'Kladruby');
});

test('the town is not repeated in the place', () => {
  const list = (town, ...landmarks) => names({ city: town }, { code: 'XXX' }, landmarks);
  const border = name => ({ type: 'quarter', name, level: 10 });
  assert.deepEqual(list('Brno', border('Město Brno')), ['Brno']);
  assert.deepEqual(names({ city: 'Brno', suburb: 'Staré Brno' }, { code: 'JMK' }, [border('Staré Brno')]), ['Brno-StareBrno', 'Brno']);
  assert.deepEqual(list('Plzeň', spot('place', 'Magistrát města Plzně', 90)), ['Plzen-Magistrat', 'Plzen']);
  assert.deepEqual(list('Ostrava', spot('place', 'TJ Ostrava', 90)), ['Ostrava']);
  assert.equal(list('Halle (Saale)', spot('place', 'Stadtpark Halle (Saale)', 90))[0], 'Halle-Stadtpark');
  assert.doesNotThrow(() => list('Lhota (', spot('place', 'Park Lhota (', 90)));
  assert.doesNotThrow(() => list('Frýdek-Místek', spot('place', 'Park Frýdek-Místek', 90)));
});

test('lake', () => {
  const lake = distance => spot('water', 'vodní nádrž Vranov', distance);
  const vranov = { township: 'Vranov nad Dyjí' };
  assert.deepEqual(names(vranov, { code: 'JMK' }, [lake(0)]).slice(0, 1), ['NadrzVranov']);
  assert.deepEqual(names(vranov, { code: 'JMK' }, [lake(300), settlement('Vranov nad Dyjí')]), ['Vranov-Nadrz', 'Vranov']);
  const prygl = spot('water', 'Brněnská přehrada', 0, { aliases: ['Prýgl'] });
  assert.deepEqual(names({ city: 'Brno' }, { code: 'JMK' }, [prygl, settlement('Bystrc')]), ['Brno-Prehrada', 'Brno-Prygl', 'Brno']);
});

test('city', () => {
  const brno = { road: 'Úvoz', suburb: 'Staré Brno', borough: 'Brno-střed', city: 'Brno' };
  assert.deepEqual(names(brno, { code: 'JMK' }), ['Brno-StareBrno', 'Brno-Stred', 'Brno-Uvoz', 'Brno']);
  assert.deepEqual(names({ road: '2031', locality: 'Plzeň 5-Křimice', city: 'Plzeň' }, { code: 'PLZ' }), ['Plzen-Krimice', 'Plzen']);
});

test('Czechia has districts in names and regions in commands', () => {
  const found = address => { const rules = rulesOf('cz', address); return [getArea(address, rules)?.code, rules.regions.join(', ')]; };
  assert.deepEqual(found(zdar), ['ZR', 'cz, cz-vys cz, cs']);
  const satalice = { suburb: 'Praha-Satalice', city_district: 'obvod Praha 9', city: 'Praha', 'ISO3166-2-lvl4': 'CZ-10' };
  assert.deepEqual(found(satalice), ['P9', 'cz, cz-pha cz, cs']);
  assert.deepEqual(names(satalice, getArea(satalice, cz)), ['Satalice']);
});

test('city that is its own area', () => {
  const satalice = { road: 'Za Kapličkou', suburb: 'Praha-Satalice', city_district: 'obvod Praha 9', city: 'Praha' };
  assert.deepEqual(names(satalice, prague), ['Satalice-ZaKapl', 'Satalice']);
  assert.deepEqual(names({ suburb: 'Praha 9', city: 'Praha' }, prague), ['Praha']);
  assert.deepEqual(names({ borough: 'II. kerület', city: 'Szeged' }, { code: 'CS' }), ['Szeged']);
  const borders = [{ type: 'quarter', name: 'Praha 9', level: 9 }, { type: 'quarter', name: 'Vysočany', level: 99, isCadastral: true }];
  assert.deepEqual(names({ suburb: 'Prosek', city: 'Praha' }, prague, [...borders, spot('station', 'Vysočanská', 90, { own: false, subway: true })]), ['Vysocany-Metro', 'Vysocany']);
  assert.deepEqual(names({ quarter: 'Spandauer Vorstadt', suburb: 'Mitte', city: 'Berlin' }, { code: 'BE', name: 'Berlin' }, [spot('place', 'DDR Museum', 46)]),
    ['Mitte-DdrMuseum', 'Mitte-Vorstadt', 'Mitte']);
  assert.deepEqual(names({ suburb: 'Ružinov', city: 'Bratislava' }, { code: 'BA', name: 'okres Bratislava II' }), ['Ruzinov']);
});

test('country without codes of areas', () => {
  const [name] = suggestNames({ city: 'Kraków', suburb: 'Stare Miasto' }, null, [], { town: false, townLength: 10, townCut: 8 });
  assert.equal(label(name), 'Krakow-StareMiasto');
});

test('town with names in two languages', () => {
  const [name] = suggestNames({ city: 'Bruxelles - Brussel', suburb: 'Marolles' }, null, [], { town: true, townLength: 10, townCut: 8 });
  assert.equal(label(name), 'Bruxelles-Marolles');
});

test('names in another script', () => {
  assert.ok(isLatin('Žďár nad Sázavou 4') && isLatin('Schweiz/Suisse/Svizzera/Svizra'));
  assert.ok(!isLatin('София') && !isLatin("San'en-zan 増上寺"));
  const church = tags => readLandmarks({ elements: [{ type: 'node', id: 1, lat: 42, lon: 23, tags: { amenity: 'place_of_worship', ...tags } }] }, { lat: 42, lon: 23 }).map(l => l.name);
  assert.deepEqual(church({ name: 'Света София', 'name:en': 'St. Sophia' }), ['St. Sophia']);
  assert.deepEqual(church({ name: 'Света София' }), []);
});

test('interesting beats near', () => {
  const chodov = { suburb: 'Chodov', city: 'Praha' };
  const around = [spot('stop', 'Pod Chodovem', 90), spot('stop', 'Komerční zóna', 150), spot('castle', 'Chodovská tvrz', 300)];
  assert.deepEqual(names(chodov, prague, around), ['Chodov-Tvrz', 'Chodov-Zona', 'Chodov']);
});

test('spots in a town', () => {
  const vyskov = [spot('place', 'Pivovar Vyškov, a.s.', 210), spot('stop', 'Vyškov, Palánek', 100), spot('castle', 'Vyškov', 50)];
  assert.deepEqual(names({ town: 'Vyškov' }, { code: 'JMK' }, vyskov), ['Vyskov-Palanek', 'Vyskov-Pivovar', 'Vyskov']);
  assert.deepEqual(names({ town: 'Holešov' }, { code: 'ZLK' }, [spot('place', 'Holešovský rybník', 90)]), ['Holesov-Rybnik', 'Holesov']);
  assert.deepEqual(names({ town: 'Vyškov' }, { code: 'JMK' }, [spot('stop', 'Horákové', 90), spot('stop', 'Horákova', 200)]), ['Vyskov-Horakove', 'Vyskov']);
  assert.deepEqual(names(zdar, vysocina, [spot('place', 'Gymnázium ve Žďáru nad Sázavou', 95), spot('place', 'Žďár VIII', 99), spot('rock', 'VIII.', 95)]), ['Zdar-Gymnazium', 'Zdar']);
});

test('spots in a city', () => {
  const brno = { suburb: 'Líšeň', city: 'Brno' };
  const around = [spot('square', 'náměstí Svobody', 30), spot('place', 'Omega', 200)];
  assert.deepEqual(names(brno, { code: 'JMK' }, around), ['Brno-NamSvobody', 'Brno-Omega', 'Brno-Lisen', 'Brno']);
  assert.deepEqual(names({ city: 'Ostrava' }, { code: 'MSK' }, [spot('place', 'Sběrný dvůr', 30), spot('square', 'Ostrava, náměstí', 60)]), ['Ostrava-Namesti', 'Ostrava']);
  const nearby = [spot('place', 'Dětská nemocnice', 400), spot('place', 'Vozovna Husovice', 560), spot('place', 'Arcibiskupský zámek', 440), spot('square', 'náměstí Interbrigády', 10)];
  assert.deepEqual(names(brno, { code: 'JMK' }, nearby), ['Brno-Interbrigad', 'Brno-Lisen', 'Brno-DetskaNemoc', 'Brno-Husovice', 'Brno-Zamek', 'Brno']);
});

test('a long town has four letters of each of its first two words', () => {
  const towns = {
    'Havlíčkův Brod': 'HavlBrod', 'Kostelní Hlavno': 'KostHlav', 'Frýdek-Místek': 'FrydMist', 'Moravská Nová Ves': 'MoraNova', 'Vranovská Ves': 'VranoVes',
    'Bad Salzuflen': 'BadSalzu', 'Bury St Edmunds': 'BuryEdmu', 'New York Mills': 'NewYorkM', 'Troskotovice': 'Troskoto', 'Chvalatice': 'Chvalatice', 'Žďár nad Sázavou': 'Zdar', "L'Hospitalet": 'LHospita',
  };
  for (const town in towns) assert.deepEqual(names({ village: town }, { code: 'STC' }), [towns[town]]);
  const read = town => suggestNames({ village: town }, { code: 'NO' }, [], { town: true, townLength: 10, townCut: 8, townShort: { Sankt: 'St' }, towns: { 'Wiener Neustadt': 'WrNeustadt' } })[0].place;
  assert.deepEqual(['Sankt Pölten', 'Sankt Margarethen', 'Wiener Neustadt'].map(read), ['StPolten', 'StMargar', 'WrNeustadt']);
});

test('short names of towns from the files of countries', () => {
  const inCountry = (code, address, around = []) => suggestNames(address, { code: 'XX' }, around, rulesOf(code, address)).map(label);
  assert.deepEqual(inCountry('cz', { town: 'Valašské Meziříčí' }), ['Valmez']);
  assert.deepEqual(inCountry('at', { town: 'Wiener Neudorf' }), ['WrNeudorf']);
  assert.deepEqual(inCountry('at', { town: 'Sankt Pölten' }, [spot('station', 'St. Pölten Hauptbahnhof', 90)]), ['StPoelten-Hbf', 'StPoelten']);
});

test('the centre of a town is not a village', () => {
  const brod = { town: 'Havlíčkův Brod', locality: 'Vršovice' };
  const middle = { type: 'settlement', name: 'Havlíčkův Brod', distance: 125, isVillage: false };
  assert.equal(names(brod, { code: 'VYS' }, [middle, spot('place', 'Kostel', 200)])[0], 'HavlBrod-Kostel');
});

test('words with an abbreviation that people use', () => {
  const read = (town, ...around) => suggestNames({ town }, { code: 'PAK' }, around, applyRules({ words: { 'railway=station': 'Station' } }, cz, { town })).map(label);
  const station = name => spot('station', name, 90);
  assert.deepEqual(read('Chvaletice', station('Chvaletice')), ['Chvaletice-Nadr', 'Chvaletice']);
  assert.deepEqual(read('Pardubice', station('Pardubice')), ['Pardubice-Nadr', 'Pardubice']);
  assert.deepEqual(read('Kolín', station('Kolín')), ['Kolin-Nadrazi', 'Kolin']);
  assert.deepEqual(read('Chvaletice', { type: 'quarter', name: 'Hornická Čtvrť', level: 99 }), ['Chvaletice']);
});

test('everything is in one order', () => {
  const plzen = { suburb: 'Bolevec', city: 'Plzeň' };
  const around = [spot('place', 'Albert', 480, { chain: true }), spot('place', 'HEÚ AVČR', 0), spot('place', 'ÚFP AVČR', 90), spot('school', 'Gymnázium', 200)];
  assert.deepEqual(names(plzen, { code: 'PLZ' }, around), ['Plzen-HeuAvcr', 'Plzen-Bolevec', 'Plzen-UfpAvcr', 'Plzen-Gymnazium', 'Plzen-Albert', 'Plzen']);
});

test('a hill nearby', () => {
  const hill = { type: 'peak', name: 'Bílá hora', distance: 290, below: 60, weight: 3 };
  assert.deepEqual(names({ city: 'Brno' }, { code: 'JMK' }, [hill, spot('place', 'Omega', 500)]), ['Brno-Omega', 'Brno-BilaHora', 'Brno']);
  assert.deepEqual(names({ city: 'Brno' }, { code: 'JMK' }, [{ ...hill, far: true }]), ['Brno']);
  assert.deepEqual(names({ village: 'Lhota' }, { code: 'JMK' }, [{ ...hill, below: 5 }]).filter(n => n.includes('Hora')), ['BilaHora']);
});

test('farther places are last', () => {
  const around = [spot('stop', 'Vyhlídka', 250), spot('castle', 'Hrad Sokol', 700, { far: true })];
  assert.deepEqual(names({ town: 'Beroun' }, { code: 'STC' }, around), ['Beroun-Vyhlidka', 'Beroun', 'Beroun-HradSokol']);
});

test('a village has a spot too, at least its side', () => {
  const middle = { ...settlement('Nový Hrozenkov'), isVillage: true, side: 'south' };
  const list = (...landmarks) => names({ township: 'Nový Hrozenkov' }, { code: 'ZLK' }, landmarks);
  assert.deepEqual(list(middle), ['NovyHroz-Jih', 'NovyHroz']);
  assert.deepEqual(list(middle, spot('stop', 'Kohútka', 100)), ['NovyHroz-Kohutka', 'NovyHroz-Jih', 'NovyHroz']);
  assert.deepEqual(list({ ...middle, side: undefined }), ['NovyHroz']);
  assert.deepEqual(names({ city: 'Brno' }, { code: 'JMK' }, [{ ...settlement('Brno'), side: 'east' }]), ['Brno']);
  assert.equal(names({ village: 'Chvalatice' }, { code: 'JMK' }, [{ ...settlement('Chvalatice'), side: 'east' }])[0], 'Chvalatice-Vych');

  const sideOf = (lat, lon) => readLandmarks({ elements: [{ type: 'node', id: 1, lat: 50, lon: 15, tags: { place: 'village', name: 'Lhota' } }] }, { lat, lon })[0].side;
  assert.deepEqual([sideOf(50.001, 15), sideOf(50.004, 15.004), sideOf(49.996, 15), sideOf(50, 15.004), sideOf(50, 14.996)], ['middle', 'north', 'south', 'east', 'west']);
});

test('a numbered part of a town is not the whole town', () => {
  const list = suburb => names({ suburb, town: 'Soběslav' }, { code: 'JHC' }, [spot('stop', 'Kohútka', 500)]);
  assert.deepEqual(list('Soběslav Ⅱ'), ['Sobeslav-Kohutka', 'Sobeslav']);
  assert.deepEqual(list('Soběslav II'), list('Soběslav Ⅱ'));
});

test('villages with the same name', () => {
  const novaVes = { village: 'Nová Ves', district: 'okres Kolín' };
  assert.deepEqual(names(novaVes, { code: 'STC' }), ['NovaVes']);
  assert.deepEqual(names(novaVes, { code: 'STC' }, [], { namesakes: { 'Nová Ves': 6 } }), ['NovaVes-Kolin', 'NovaVes']);
  assert.deepEqual(names(novaVes, { code: 'KO', name: 'okres Kolín' }, [], { namesakes: { 'Nová Ves': 1 } }), ['NovaVes']);
});

test('stations', () => {
  const first = (address, area, name, more) => names(address, area, [spot('station', name, 300, { own: false, ...more })])[0];
  assert.equal(first(zdar, vysocina, 'Žďár nad Sázavou'), 'Zdar-Nadrazi');
  assert.equal(first({ town: 'Vyškov' }, { code: 'JMK' }, 'Vyškov na Moravě'), 'Vyskov-Nadrazi');
  assert.equal(first({ city: 'Tábor' }, { code: 'JHC' }, 'Tábor hl.n.'), 'Tabor-HlNadrazi');
  assert.equal(first({ city: 'Ostrava' }, { code: 'MSK' }, 'Ostrava-Svinov'), 'Ostrava-Svinov');
  assert.equal(first({ city: 'Praha', suburb: 'Letňany' }, prague, 'Letňany', { subway: true }), 'Letnany-Metro');
  assert.equal(first({ city: 'Praha', suburb: 'Motol' }, prague, 'Nemocnice Motol', { subway: true }), 'Motol-Nemocnice');
  const airport = { type: 'airport', distance: 120 };
  assert.equal(first({ town: 'Osečná' }, { code: 'LBK' }, 'Druzcov u Lípy', airport), 'Osecna-Letiste');
  assert.equal(first({ city: 'Jihlava' }, vysocina, 'Letiště Jihlava', airport), 'Jihlava-Letiste');
});

test('inside a large place', () => {
  const inside = name => [spot('place', name, 0, { own: true, size: 1500 }), settlement('Dukovany')];
  assert.deepEqual(names({ city: 'Jihlava', suburb: 'Henčov' }, { code: 'VYS' }, inside('Letiště Jihlava')), ['Jihlava-Letiste', 'Jihlava-Hencov', 'Jihlava']);
  assert.equal(names({ city: 'Praha', suburb: 'Ruzyně' }, prague, inside('Letiště Václava Havla'))[0], 'Ruzyne-Letiste');
});

test('namesakes', () => {
  const at = (lat, tags) => ({ type: 'node', lat, lon: 14, tags });
  const skalka = lat => at(lat, { natural: 'peak', name: 'Skalka' });
  const here = { lat: 50, lon: 14, name: 'Skalka' };
  const elements = [skalka(50), skalka(50.01), skalka(50.2), skalka(50.21), at(50.4, { tourism: 'hotel', name: 'Skalka' }), at(50.5, { place: 'village', name: 'Skalka' })];
  assert.deepEqual(countNamesakes({ elements }, [{ ...here, type: 'peak' }]), { Skalka: 2 });
  assert.deepEqual(countNamesakes({ elements }, [{ ...here, type: 'settlement' }]), { Skalka: 0 });
  assert.deepEqual(countNamesakes({ elements: [] }, [{ ...here, type: 'rock' }]), { Skalka: 0 });
});

test('landmarks from OpenStreetMap', () => {
  const here = { lat: 50, lon: 14 };
  const area = (id, lat, size, tags) => ({ type: 'way', id, tags, bounds: { minlat: lat, minlon: 14, maxlat: lat + size, maxlon: 14 } });
  const read = elements => readLandmarks({ elements }, here, ['man_made=mast']);
  assert.notEqual(read([{ type: 'node', id: 1, ...here, tags: { natural: 'peak', man_made: 'mast' } }])[0]?.type, 'peak');
  assert.notEqual(read([{ type: 'node', id: 1, ...here, tags: { natural: 'water', water: 'river', name: 'Labe', wikidata: 'Q1' } }])[0]?.type, 'water');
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
  assert.deepEqual(read(elements).map(l => [l.type, l.name, l.distance]),
    [['airport', 'Letiště Jihlava', 0], ['stop', 'Brno, Jírova', 111], ['peak', 'Letná', 223]]);

  // Things without a name are used only when their kind says enough.
  const things = [{ man_made: 'mast' }, { man_made: 'manhole' }].map((tags, id) => ({ type: 'node', id, tags, lat: 50.001, lon: 14 }));
  assert.deepEqual(read(things).map(l => [l.type, l.kind, l.name]), [['tower', 'man_made=mast', undefined]]);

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

function checkWords(words, file) {
  for (const kind in words) {
    assert.ok(kind in read('default').words, `${file}: add ${kind} to default.json first`);
    assert.match(words[kind], /^\p{Lu}\p{L}{2,12}$/u, file);
  }
}

function checkSides(sides, file) {
  assert.deepEqual(Object.keys(sides), Object.keys(read('default').sides), file);
  for (const side of Object.values(sides)) assert.match(side, /^\p{Lu}\p{L}{2,8}$/u, file);
}

test('languages', () => {
  const { languages } = read('index');
  assert.deepEqual(fs.readdirSync(path.join(import.meta.dirname, '../countries/words')).sort(), languages.map(language => `${language}.json`));
  for (const language of languages) {
    const { words, sides, letters = {}, ...rest } = read(`words/${language}`);
    assert.deepEqual(rest, {}, language);
    for (const [letter, written] of Object.entries(letters)) assert.match(letter + written, /^\p{L}[A-Za-z]{1,2}$/u, language);
    checkWords(words, language);
    checkSides(sides, language);
  }
});

test('German umlauts', () => {
  const at = (code, name, address) => suggestNames(address, null, [spot('place', name, 50)], rulesOf(code, address))[0];
  const inFulda = at('de', 'Großes Südtor', { country_code: 'de', town: 'Fulda' });
  assert.equal(label(inFulda), 'Fulda-GrossesSuedtor');
  assert.equal(inFulda.detail, 'Großes Südtor'); // people read it as it is in the map
  assert.equal(inFulda.from.name, 'Großes Südtor');
  assert.equal(label(at('hu', 'Győr', { country_code: 'hu', town: 'Sümeg' })), 'Sumeg-Gyor');
});

test('words in the language of the place', () => {
  const church = (code, address = {}) => rulesOf(code, address).words['building=church'];
  assert.deepEqual(['at', 'fr', 'it', 'no', 'pl'].map(code => church(code)), ['Kirche', 'Église', 'Chiesa', 'Kirke', 'Kościół']);
  assert.deepEqual([church('ch'), church('ch', { 'ISO3166-2-lvl4': 'CH-GE' }), church('ch', { 'ISO3166-2-lvl4': 'CH-TI' })], ['Kirche', 'Église', 'Chiesa']);
  assert.deepEqual([church('be'), church('be', { 'ISO3166-2-lvl4': 'BE-WAL' })], ['Kerk', 'Église']);
  assert.equal(languageOf({}, { country_code: 'hr' }), 'hr'); // without words, it gets the defaults
});

test('Croatia', () => {
  const zagreb = { city: 'Grad Zagreb', 'ISO3166-2-lvl4': 'HR-21' };
  const area = address => getArea(address, rulesOf('hr', address))?.code;
  assert.deepEqual(area(zagreb), 'ZG');
  assert.equal(area({ village: 'Brela', municipality: 'Općina Brela', county: 'Splitsko-dalmatinska županija', 'ISO3166-2-lvl4': 'HR-17' }), 'MA');
  assert.equal(area({ village: 'Šljivoševci', county: 'Osječko-baranjska županija', 'ISO3166-2-lvl4': 'HR-14', district: 'Općina Magadenovac' }), 'NA');
  assert.equal(area({ village: 'Privlaka', municipality: 'Općina Privlaka', 'ISO3166-2-lvl4': 'HR-13' }), 'ZD');
  assert.equal(area({ village: 'Privlaka', municipality: 'Općina Privlaka', 'ISO3166-2-lvl4': 'HR-16' }), 'VK');

  const list = (address, landmarks) => suggestNames(address, getArea(address, rulesOf('hr', address)), landmarks, rulesOf('hr', address)).map(label);
  assert.equal(list({ ...zagreb, suburb: 'Mjesni odbor Jarun' }, [spot('place', 'Malo jezero', 20)])[0], 'Jarun-MaloJezero');
  assert.equal(list({ town: 'Grad Zaprešić', 'ISO3166-2-lvl4': 'HR-01' }, [spot('place', 'Silos', 20)])[0], 'Zapresic-Silos');
  assert.deepEqual(list({ town: 'Grad Đakovo', 'ISO3166-2-lvl4': 'HR-14' }, [spot('place', 'Grad Đakovo', 20)]), ['Djakovo']);
});

test('countries', () => {
  const dir = path.join(import.meta.dirname, '../countries');
  const files = fs.readdirSync(dir).filter(f => !['README.md', 'index.json', 'default.json', 'communities.json', 'words'].includes(f));
  const { offered, own, languages } = read('index');
  assert.deepEqual([...offered, ...own].map(c => `${c}.json`).sort(), files.sort());

  for (const file of files) {
    assert.match(file, /^[a-z]{2}\.json$/);
    const {
      status, checked, source, center, lang, example, area, areas = {}, town, roomTown, townLength, townCut, townDrop = [], townShort = {}, towns = {}, replace = {}, replaceIfLong = {}, localLanguage, sides, words = {}, overrides = {},
      analyzer, guides = {}, regions = [], steps = [], owner = ['name', 'contact'], profile, ...rest
    } = read(path.parse(file).name);
    assert.deepEqual(rest, {}, file);
    assert.equal(Boolean(example), own.includes(path.parse(file).name), file);
    assert.match(status, /^(agreed|common|proposed)$/, file);
    assert.match(checked, /^\d{4}-\d\d-\d\d$/, file);
    assert.match(area ?? 'iso', /^(iso|municipality|postcode)$/, file);
    for (const flag of [town, roomTown]) assert.match(String(flag), /^(undefined|true|false)$/, file);
    assert.ok((townCut ?? 8) <= (townLength ?? 10), file);
    for (const more of Object.values(overrides)) assert.ok(Object.keys(more).every(key => key in cz || ['towns', 'localLanguage'].includes(key)), file);
    for (const code of Object.values({ ...towns, ...townShort })) assert.ok(slug(code) === code && code.length <= 10, `${file}: ${code}`);
    assert.equal(center.length, 2, file);
    assert.match(lang ?? 'en', /^(cs|en)$/, file);
    for (const code of [areas, ...Object.values(overrides).map(more => more.areas ?? {})].flatMap(Object.values)) assert.match(code, /^[A-Z0-9-]{1,8}$/, file);
    for (const more of [{ localLanguage }, ...Object.values(overrides)]) assert.ok(languages.includes(more.localLanguage ?? 'en'), file);
    checkWords(words, file);
    for (const word of Object.values(replace)) assert.match(word, /^[\p{L} ]{0,11}$/u, file);
    assert.deepEqual([...owner].sort(), ['contact', 'name'], file);
    if (sides) checkSides(sides, file);
    for (const word of Object.values(replaceIfLong)) assert.match(word, /^\p{Lu}\p{L}{1,5}$/u, file);
    for (const region of regions) assert.match(region, /^[a-z0-9-]*(\{area\})?( [a-z0-9-]+)?$/, file);
    for (const each of [profile, ...Object.values(overrides).map(more => more.profile)].filter(Boolean)) {
      const { site, text, account, example, fields, template, url, ...more } = each;
      assert.deepEqual(more, {}, file);
      assert.ok(site && text.cs && text.en && fields.every(field => PROFILE_FIELDS.includes(field)), file);
      const known = ['name', 'page', 'where', 'area', 'position', 'admin', 'contact', 'regions', 'date', ...fields];
      for (const [, key] of [text.cs, text.en, url.replace('{text}', ''), ...template].join().matchAll(/\{(\w+)\}/g)) assert.ok(known.includes(key), `${file}: ${key}`);
      for (const link of [account, example ?? url, url]) assert.match(link, /^https:\/\//, file);
    }
    const links = steps.flatMap(step => step.links ?? []).map(link => link.url);
    for (const url of [source, analyzer, ...Object.values(guides), ...links].filter(Boolean)) assert.match(url, /^https:\/\//, file);
  }
});

test('the profile is linked with its text or copied', () => {
  const known = knownValues({ name: 'CZ-JMK-A', page: 'a', regions: ['cz', 'cz-jmk cz'] }, { lat: 49, lon: 16 }, { name: '', contacts: [] });
  const template = ["^ Region | ''{regions}'' |", '^ Operator | {admin} |', '{position}'];
  const linked = profileText({ template, url: 'https://x/{page}?t={text}' }, known, { admin: ' a|b ' });
  assert.equal(linked.text, "^ Region | ''*'', ''cz'', ''cz-jmk'' |\n^ Operator | a, b |\n49.0000, 16.0000");
  assert.equal(linked.url, `https://x/a?t=${encodeURIComponent(`${linked.text}\n`)}`);
  assert.ok(linked.isPrefilled);
  const opened = profileText({ template, url: 'https://x/list' }, known, {});
  assert.deepEqual([opened.url, opened.isPrefilled, opened.text.includes('Operator')], ['https://x/list', false, false]);
});

test('the contact of the operator', () => {
  const clear = [
    ['email', ' me@example.org ', 'me@example.org'], ['discord', '@some.body', 'Discord: some.body'],
    ['telegram', '@somebody', 't.me/somebody'], ['telegram', 'https://t.me/somebody/', 't.me/somebody'],
    ['signal', 'some.12', 'Signal: some.12'], ['signal', 'https://signal.me/#eu/x_y', 'signal.me/#eu/x_y'],
    ['matrix', '@me:example.org', 'Matrix: @me:example.org'], ['web', 'https://example.org/', 'example.org'], ['other', 'XMPP:me@example.org', 'XMPP: me@example.org'],
  ];
  for (const [service, written, contact] of clear) assert.equal(readContact(service, written), contact);
  const wrong = [['email', 'me@example'], ['discord', 'a b'], ['telegram', 'https://example.org/me'], ['signal', 'me'], ['matrix', 'me'], ['web', 'me'], ['other', 'me'], ['other', 'a: b|c'], ['email', '']];
  for (const [service, written] of wrong) assert.equal(readContact(service, written), null, `${service} ${written}`);

  const info = (filled, parts = ['name', 'contact']) => ownerInfo(parts, filled);
  assert.equal(info({ name: 'OK1ABC', contacts: ['t.me/somebody', 'me@example.org'] }).text, 'OK1ABC|t.me/somebody|me@example.org');
  assert.equal(info({ name: 'A | B', contacts: ['me@example.org'] }, ['contact', 'name']).text, 'me@example.org|A B');
  assert.deepEqual([info({}).text, info({ name: 'Me' }).text], ['', 'Me']);
  const contacts = ['@example.org'.padStart(MAX_OWNER_BYTES - 3, 'x')];
  assert.equal(info({ name: 'ab', contacts }).length, MAX_OWNER_BYTES);
  assert.deepEqual([info({ name: 'ab', contacts }).isLong, info({ name: 'áb', contacts }).isLong, info({ name: 'áb', contacts }).text], [false, true, '']); // two bytes in UTF-8
});

test('nodes from an analyzer', () => {
  for (const answer of [null, {}, { nodes: null }, { nodes: 'x' }, { nodes: [] }, { nodes: [null, {}, { name: null }] }]) assert.equal(readNodes(answer), null);
  const near = { name: 'CZ-JMK-A', role: 'repeater', lat: 49, lon: 16 };
  const nodes = readNodes({ nodes: [null, near, { ...near, name: 'No position', lat: null, lon: null }, { ...near, name: 'Text', lat: 'a' }] });
  assert.ok(hasNode(nodes, 'cz-jmk-a ') && hasNode(nodes, 'Text') && !hasNode(nodes, 'CZ-JMK-B'));
  assert.deepEqual(nearestRepeaters(nodes, { lat: 49, lon: 16 }).map(({ name }) => name), ['CZ-JMK-A']);
});

test('communities', () => {
  const communities = read('communities');
  const ids = communities.map(c => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const { id, country, scope, region, name, links, channels = [], languages, location, radius_km, last_checked = '2026-01-01', ...rest } of communities) {
    assert.deepEqual(rest, {}, id);
    assert.match(id, /^[a-z]{2}-[a-z0-9-]+$/);
    assert.equal(id.slice(0, 2), country.toLowerCase());
    assert.match(scope, /^(country|region|city)$/, id);
    assert.equal(scope !== 'country', Boolean(region && location), id);
    assert.ok(name && links.length && languages.length, id);
    for (const { type, url } of links) {
      assert.match(type, /^(website|wiki|forum|discord|telegram|signal|matrix|whatsapp|facebook|reddit|map|github|naming)$/, id);
      assert.match(url, /^https:\/\//, id);
    }
    for (const channel of channels) assert.match(channel, /^#/, id);
    if (location) assert.ok(Math.abs(location.lat) <= 90 && Math.abs(location.lon) <= 180 && location.place, id);
    assert.ok(radius_km === undefined || radius_km > 0, id);
    assert.match(last_checked, /^\d{4}-\d\d-\d\d$/, id);
  }
});

test('slug', () => {
  assert.equal(slug('Þórshöfn Seyðisfjörður Schœneck Iğdır'), 'ThorshofnSeydisfjordurSchoeneckIgdir');
  assert.equal(slug('Žďár nad Sázavou'), 'ZdarNadSazavou');
  assert.equal(slug('Łódź / Süd 🐓'), 'LodzSud');
  assert.equal(slug('BLUCINA'), slug('blucina'));
  assert.equal(slug('VUT fsi 2'), 'VutFsi2');
  assert.equal(slug(slug('3. nádvoří')), '3Nadvori');
  assert.equal(slug('náměstí OSN'), 'NamestiOSN');
});

test('a web page has neither the country nor the area nor hyphens', () => {
  assert.equal(pageName('CZ-VYS-Zdar-Nadrazi', 'cz', 'VYS'), 'zdarnadrazi');
  assert.equal(pageName('Žďár 2', 'cz', 'VYS'), 'zdar2'); // a name of its own
  assert.equal(pageName('CZ-JMK-NadrzVranov', 'cz', 'JMK'), 'nadrzvranov');
  assert.equal(pageName('CZ-Brno-Spilberk2', 'cz', undefined), 'brnospilberk2');
});

test('name', () => {
  const zdar = { country: 'cz', area: 'vys', place: 'Žďár' };
  assert.equal(nodeName(zdar), 'CZ-VYS-Zdar');
  assert.equal(nodeName({ ...zdar, suffix: 'Strojírny' }), 'CZ-VYS-Zdar-Strojirny');
  assert.equal(nodeName({ ...zdar, place: 'VELKÉ meziříčí', suffix: 'a1b2' }), 'CZ-VYS-VelkeMeziri-A1B2');
  assert.equal(nodeName({ ...zdar, place: 'Vrch svatého Jana Křtitele' }), 'CZ-VYS-VrchSvatehoJana');
  assert.equal(nodeName({ country: 'fr', area: '41', place: 'ChateauDeChambord' }), 'FR-41-ChateauDeChambord');
});

test('long names fit an advert and keep the suffix', () => {
  assert.equal(nodeName({ country: 'CZ', area: 'JMK', place: 'Brno', suffix: 'Abcdefghijklmnop' }), 'CZ-JMK-Brno-Abcdefghijk');
  // The second node in one place, the town stays whole.
  assert.equal(nodeName({ country: 'CZ', area: 'JMK', place: 'Brno', suffix: 'Špilberk 2' }), 'CZ-JMK-Brno-Spilberk2');
  assert.equal(nodeName({ country: 'CZ', area: 'PHA', place: 'StareMesto', suffix: 'Kafky2' }), 'CZ-PHA-StareMesto-Kafk2');
  const name = nodeName({ country: 'CZ', area: 'VYS', place: 'Velké Meziříčí', suffix: 'West' });
  assert.equal(name, 'CZ-VYS-VelkeMeziri-West');
  assert.equal(name.length, 23);
  assert.equal(nodeName({ country: 'CZ', area: 'JMK', place: 'Brno', suffix: 'Omega-OBS' }), 'CZ-JMK-Brno-Omega-OBS');
  assert.equal(nodeName({ country: 'CZ', area: 'MSK', place: 'Lysá hora', suffix: 'EU' }), 'CZ-MSK-LysaHora-EU');
  assert.equal(nodeName({ country: 'CZ', area: 'JMK', place: 'OpenAlt' }), 'CZ-JMK-OpenAlt');
  assert.equal(nodeName({ country: 'be', area: 'žď', place: 'Lhota' }), 'BE-ZD-Lhota');
  assert.equal(nodeName({ country: 'pl', place: 'Kraków', suffix: 'Wawel' }), 'PL-Krakow-Wawel');
});

test('position', () => {
  assert.deepEqual(parsePosition('49.0553, 16.6445'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('49.0553N, 16.6445E'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('33.86S 151.2E'), { lat: -33.86, lon: 151.2 });
  assert.deepEqual(parsePosition('(49,0553, 16,6445)'), { lat: 49.0553, lon: 16.6445 });
  assert.deepEqual(parsePosition('49.0553,16.6445'), { lat: 49.0553, lon: 16.6445 });
  for (const text of ['49°30\'36.0"N 16°15\'18.0"E', 'N 49°30.600\' E 16°15.300\'', '49°30′36″N, 16°15′18″E', '49°30\'36"N16°15\'18"E']) {
    const { lat, lon } = parsePosition(text);
    assert.deepEqual([lat.toFixed(4), lon.toFixed(4)], ['49.5100', '16.2550'], text);
  }
  assert.ok(parsePosition('N 40°30\' W 74°15\'').lon < 0);
  assert.equal(parsePosition('49.0553'), null);
  assert.equal(parsePosition('Brno 2, 5'), null);
  assert.equal(parsePosition('Blučina'), null);
  assert.equal(parsePosition('149.0, 16.6'), null);
});
