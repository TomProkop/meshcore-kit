// A 32-byte advert minus flags and position.
const MAX_BYTES = 23;
// Letters of a town that a long place never takes, the town has only one form.
const WHOLE_TOWN = 10;

// Metres from the middle of a settlement and from a landmark, metres below a summit.
const IN_VILLAGE = 500;
const IN_TOWN = 1000;
const AT_LANDMARK = 100;
const BELOW_SUMMIT = 20;
const BELOW_NEAR_SUMMIT = 40; // up to 200 m from the summit, outside towns
const ON_HILL = 300;
const ON_KNOWN_HILL = 500; // the top of Schöckl is wide, outside towns

// Far and little known spots come later in the list, see "weight" in landmarks.js.
// Twice as far is more than twice as bad, people say what is right next to them.
const FAR = 400;
const costOf = distance => (distance + 50) * (1 + distance / FAR);
// The cost of the names that do not depend on the distance.
const QUARTER = 450;
const QUARTER_UNSURE = 1200; // the label on the map belongs to another one
const SIDE = 1000; // "Senkvice-Sever" if nothing else is near
const UNSURE = 700; // people accept only half of the names above this

// The cost is multiplied by these if the name is not the whole and best one.
const ALIAS = 1.5; // another name from the map
const COMMON = 4; // a town has more Kauflands, a city more churches and schools
const REPEATED = 2; // "Juliánovské náměstí" after "Juliánov"
const ACRONYM = 2; // "SSO Líšeňská"
const ON_SUMMIT = .5;
const SHORT = 1.5; // the quarter "Město"
const NAMELESS = 2; // the only mast around, but not at the node
const LAST_WORD = 1.5; // "Schönbrunn" of "Schlosspark Schönbrunn"
const SURNAME = 2; // "Palacha" of "náměstí Jana Palacha"
const LAST_NAME = 2.5; // "Jiljí" of "Kostel svatého Jiljí"
const LAST_NOUN = 3.5; // "nemocnice" of "Dětská nemocnice"
const CUT = 4.5; // "Elektrar" of "Jaderná elektrárna"

// Letters that Unicode does not decompose into a base letter and an accent.
const LETTERS = { ß: 'ss', ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ð: 'd', Ð: 'D', þ: 'th', Þ: 'Th', æ: 'ae', Æ: 'Ae', œ: 'oe', Œ: 'Oe', ı: 'i', ħ: 'h', Ħ: 'H' };

// Finds the first key that OpenStreetMap mentions in the address.
// An ISO code comes right after the name it belongs to.
function findArea(address, codes = {}) {
  const values = Object.values(address);
  const key = Object.keys(codes).find(k => values.includes(k));
  if (!key) return null;
  const name = /^[A-Z]{2}-/.test(key) ? values[values.indexOf(key) - 1] : /^\d+$/.test(key) ? address.city : key;
  return { code: codes[key], name };
}

// The default for countries without their own rules: letters from ISO 3166-2, larger areas first.
function isoArea(address) {
  const levels = Object.keys(address).filter(k => k.startsWith('ISO3166-2')).sort();
  const code = levels.map(k => address[k]).find(c => /^[A-Z]{2}-[A-Z]+$/.test(c));
  return code ? findArea(address, { [code]: code.slice(3) }) : null;
}

// The code of the area by the rules of the country, null if nobody has listed it.
function getArea(address, rules) {
  const { municipality = townOf(address) } = address;
  // The village of Beek is in Montferland, but there is a municipality of Beek too.
  const isMeant = key => rules.area !== 'municipality' || key === municipality || /^[A-Z]{2}-/.test(key);
  const found = findArea(address, Object.fromEntries(Object.entries(rules.areas ?? {}).filter(([key]) => isMeant(key))));
  if (found) return found;
  if (rules.area === 'postcode') return address.postcode ? { code: address.postcode } : null;
  return rules.area === 'iso' ? isoArea(address) : null;
}

// Global defaults, then the country, then its "overrides" for the part where the
// node is. Tables are joined, the more specific one goes first.
function applyRules(defaults, country = {}, address = {}) {
  const here = Object.values(address);
  const local = Object.keys(country.overrides ?? {}).filter(key => here.includes(key)).map(key => country.overrides[key]);
  const isList = value => value && typeof value === 'object' && !Array.isArray(value);
  return [country, ...local].reduce((rules, more) => {
    const joined = Object.keys(more).filter(key => isList(more[key])).map(key => [key, { ...more[key], ...rules[key], ...more[key] }]);
    return { ...rules, ...more, ...Object.fromEntries(joined) };
  }, defaults);
}

// The language of words such as "church", the one of most people in the country
// unless its file says otherwise.
function languageOf(country, address) {
  return applyRules({}, country, address).localLanguage ?? mainLanguage(address.country_code);
}

const mainLanguage = country => new Intl.Locale('und', { region: country }).maximize().language;

// "Municipality" is the last one, next to a village it is a district in France or
// Hungary and an association of municipalities in Germany.
const TOWN = ['city', 'town', 'township', 'village', 'municipality', 'hamlet'];
const townOf = address => address[TOWN.find(key => address[key])] ?? '';

// Joins two answers of Nominatim. Zoom 10 follows the borders of municipalities.
// Zoom 17 knows the quarter and the road, but in the fields those of the nearest
// road, which can be in the next municipality.
function joinAddress(border, detail) {
  const home = townOf(border);
  if (!home) return { ...detail, ...border }; // land outside municipalities
  const isSame = TOWN.some(key => detail[key] === home);
  const keys = ['postcode'];
  if (!border.county && !border.district) keys.push('district', 'county');
  if (isSame) keys.push('quarter', 'suburb', 'borough', 'neighbourhood', 'road');
  // Next to a hamlet there can be a bigger village, Bewangen and Gerlikon in Frauenfeld.
  const [locality, around] = isSame ? ['hamlet', 'village', 'town'].map(key => detail[key]).filter(name => name && name !== home) : [];
  return { ...border, ...Object.fromEntries(keys.map(key => [key, detail[key]])), locality, around };
}

// "Śnieżka / Sněžka" is Sněžka in Czechia and Śnieżka in Poland.
function inLanguage(landmark, country) {
  const own = country && landmark.names?.[mainLanguage(country)];
  return own ? { ...landmark, name: own, knownAs: landmark.knownAs && own } : landmark;
}

// Names from the best one. The rules are in naming.md. "Namesakes" says how many
// other places of the area have the same name, { 'Nová Ves': 6 }.
function suggestNames(address, area, found = [], rules = {}) {
  const landmarks = found.map(landmark => inLanguage(landmark, address.country_code));
  const seen = new Map();
  const write = value => respell(value, rules.letters, seen);
  const names = sortNames(write(address), write(area), landmarks.map(l => ({ ...write(l), original: l })), write(rules));
  const read = text => text?.replace(/\p{L}+/gu, word => seen.get(word) ?? word);
  return names.map(name => ({ ...name, from: name.from.original ?? name.from, town: read(name.town), detail: read(name.detail) }));
}

// German has "Sued" for Süd where Turkish or Hungarian only drop the dots. It
// makes the names longer, so it comes before they are measured and cut.
function respell(value, letters, seen = new Map()) {
  if (!letters || !value) return value;
  if (typeof value === 'string') {
    return value.replace(/\p{L}+/gu, word => {
      const written = word.replace(/[^a-z]/gi, c => letters[c] ?? c);
      if (written !== word) seen.set(written, word);
      return written;
    });
  }
  if (Array.isArray(value)) return value.map(item => respell(item, letters, seen));
  return typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(pair => respell(pair, letters, seen))) : value;
}

function sortNames(address, area, landmarks, rules) {
  const here = findTown(address, area, landmarks, rules);
  const { plain, near } = here;
  const summits = summitNames(here);
  const all = landmarks
    .filter(l => l.weight && (l.type !== 'peak' || !l.far && !summits.some(({ from }) => from === l)))
    .flatMap(spot => spotNames(here, spot))
    .sort((x, y) => x.cost - y.cost);

  const namesOf = (type, ...found) => clean(here, found).map(name => inTown(here, name)).filter(Boolean).map(name => ({ ...name, from: { type } }));
  // The village of Pernštejn belongs to Nedvědice.
  const [village] = namesOf('quarter', here.locality ?? (here.isVillage ? near[0]?.name : ''));
  const isHome = !village || near.some(l => l.name === here.home);
  const isInVillage = here.isVillage && (near.length || !landmarks.length);

  const quarters = [here.locality, ...here.quarters].flatMap(name => quarterName(here, name));
  // The cut name of a hill has to be the nearest one.
  const [whole, cutOnes] = [false, true].map(isCut => summits.filter(n => Boolean(n.isCut && !n.from.knownAs) === isCut));
  const spots = vary(here, whole, [...all.filter(n => !n.from.far), ...quarters, ...cutOnes, ...sideNames(here)]);

  const district = address.district ?? address.county ?? '';
  const asLast = name => ({ ...name, cost: Infinity });
  // Of two villages with the same name "NovaVes-Melnik" is the one in the district
  // of Mělník. Streets are among the last ones, only locals know them.
  return unique([
    ...whole,
    ...spots.filter(n => isInside(n.from)),
    ...isInVillage && plain.namesakes && district !== area?.name ? namesOf('district', mainPart(withoutKind(district, rules))) : [],
    isInVillage && !isHome && !village.isCut && village,
    ...spots,
    village,
    ...namesOf('street', address.road).map(asLast),
    asLast(plain),
    ...all.filter(n => n.from.far),
  ].filter(n => n && label(n) && slug(n.suffix) !== n.place));
}

// The town by the rules of the country and the room that is left for the place.
function findTown(address, area, landmarks, rules) {
  const { towns = {}, namesakes = {} } = rules;
  const { suburb, quarter, borough, neighbourhood } = address;
  const whole = townOf(address);
  const home = withoutKind(whole, rules);
  const here = { landmarks, rules, home };
  const settlements = landmarks.filter(l => l.type === 'settlement');
  here.near = settlements.filter(l => l.distance <= IN_VILLAGE);
  // The village goes before the hamlet if the node is in the middle of it.
  const isNear = here.near.some(l => l.name === address.around);
  // The address does not always say that Hoření Paseky belongs to Světlá pod Ještědem.
  const isKnown = landmarks.some(l => l.type === 'municipality' && l.name === whole);
  const member = settlements.find(l => isKnown && l.isMember && l.name !== home)?.name;
  const [locality = member, around] = isNear ? [address.around, address.locality] : [address.locality, address.around];
  here.locality = locality;
  // Nominatim calls Hallstatt a city and puts the centre of Havlíčkův Brod in a hamlet.
  here.isVillage = settlements.find(l => l.name === home)?.isVillage ?? Boolean(!address.city && (locality || !address.town));
  here.isInTown = Boolean(address.city || address.town) && !settlements.some(l => l.name === home && l.isVillage);

  // Nominatim takes the quarter whose label on the map is the nearest, so the
  // borders go first, the smallest one before the others. "Město Žďár" is a name
  // for the land register only, unlike Staré Brno.
  const labels = clean(here, [locality, around, quarter, suburb, borough, neighbourhood]);
  const borders = landmarks.filter(l => l.type === 'quarter' && /^\p{Lu}/u.test(l.name)).sort((a, b) => b.level - a.level);
  const official = clean(here, borders.map(l => mainPart(shorten(l.name, rules.replace)))).filter(name => !hasTown(here, name) || labels.includes(name));

  // Where the area is a city or a part of it, the quarter takes the place of the town.
  // The district of Görlitz has the name of a town, but more towns are in it.
  const isArea = whole === area?.name ? whole !== address.county : new RegExp(`^\\p{Ll}+ ${literal(home)} [IVX\\d]+$`, 'u').test(area?.name);
  const [part] = isArea ? [...official, ...clean(here, [suburb, quarter, locality, borough])] : []; // Mitte, not Spandauer Vorstadt
  here.place = part ?? home;
  here.isCity = isArea || Boolean(!here.isVillage && address.city);
  here.labels = labels;
  // The official quarter in Genoa is Centro Ovest, but everybody knows Sampierdarena
  // in it. The areas of the land register are small, there it would be another quarter.
  const isExact = official.length && borders[0].isCadastral;
  here.quarters = [...new Set(isExact ? official : [...labels, ...official])].filter(name => name !== here.place);

  const main = slug(mainPart(here.place));
  here.front = rules.town || !area ? towns[here.place] ?? shortTown(here.place, rules) : '';
  here.space = MAX_BYTES - nameHead('CZ', area?.code).length;
  here.left = here.space - (here.front ? here.front.length + 1 : 0);
  here.plain = { place: here.front || cut(main, here.space), suffix: '', town: here.place, from: { type: part ? 'quarter' : 'town' }, namesakes: isArea ? 0 : namesakes[home] };
  return here;
}

// "HavlBrod" for Havlíčkův Brod, half of the letters from each of the first two
// words. What one word does not need is left to the others, "BadSalzu".
// "City of Edinburgh", "Greater London" and "Grad Zagreb" are official names of
// Edinburgh, London and Zagreb.
function withoutKind(town, { townDrop = [] }) {
  const word = townDrop.find(word => town.startsWith(`${word} `));
  return word ? town.slice(word.length + 1) : town;
}

function shortTown(town, { townLength, townCut, townShort = {} }) {
  const words = mainPart(town).split(/[^\p{L}\p{M}\d]+/u).filter(Boolean).map(word => slug(townShort[word] ?? word));
  if (words.join('').length <= townLength) return words.join('');
  const [first, second = '', ...others] = words.filter((word, i) => !i || word.length > 2); // Milbertshofen-Am Hart
  const end = second.slice(0, Math.max(townCut / 2, townCut - first.length));
  return (first.slice(0, townCut - end.length) + end + others.join('')).slice(0, townCut);
}

// "Praha-Kbely" and "Plzeň 5-Křimice" repeat the city, "Praha 9" says little, but "4. ZŠ" is a name.
function clean({ home, rules }, names) {
  const ordinal = /^\d\d?\. ?(?=\p{L}{2})/u;
  // The map has "Soběslav Ⅱ" with one character for the number.
  return names.map(n => strip(n ?? '').normalize('NFKC')).filter(n => /\p{L}{4}|^\p{Lu}\p{Ll}{2}$/u.test(n) || ordinal.test(n))
    .map(n => {
      const rest = n.startsWith(home) && n.slice(home.length).match(/^(?: (?:\d+|[IVX]+))?(?: ?- ?|, ?|$)(.*)/);
      return shorten(rest ? rest[1] : n, rules.replace).replace(/(?<=\p{L}{4}.*) [-–] .*/u, '');
    })
    .filter(n => n && !/[\d,]|^[IVX]+\. ?\p{Ll}/u.test(n.replace(ordinal, ''))) // Praha 9, II. kerület
    .map(n => n.replaceAll('-', ' '));
}

// The side of the town where the node stands.
function sideNames(here) {
  const middle = here.landmarks.find(l => l.type === 'settlement' && l.name === here.home);
  const word = here.rules.sides?.[middle?.side];
  const name = word && here.front && !here.isCity && inTown(here, word);
  return name ? [{ ...name, from: { type: 'side' }, cost: SIDE }] : [];
}

const hasTown = ({ home, rules }, name) => withoutTown({ home, rules }, name) !== name;

// The station "St. Pölten Hbf" has the name of the town Sankt Pölten.
function withoutTown({ home, front, place, rules: { townShort } }, name) {
  const same = text => Object.entries(townShort ?? {}).reduce((result, [word, short]) =>
    result.replace(new RegExp(`(?<!\\p{L})(${literal(word)}|${literal(short)}\\.?)(?!\\p{L})`, 'gu'), short), text);
  const [first] = home.split('-'); // Brandýs nad Labem-Stará Boleslav
  const rest = dropTown(same(name), ...[home, first.includes(' ') && first, mainPart(home), front && place].filter(Boolean).map(same));
  return rest === same(name) ? name : rest;
}

// The town is always there, "Brno-Tugendhat" says more than "VilaTugendhat".
function inTown(here, detail, spot = {}) {
  const { front, place, left, landmarks, rules } = here;
  const rest = withoutTown(here, shorten(detail, rules.replace));
  const bare = !spot.own && !hasOwnWord(spot) && withoutTown(here, shorten(spot.name ?? detail, rules.replace, true));
  const { name, penalty, isCut } = fit(rest, bare, left, isInside(spot), rules.replaceIfLong) ?? {};
  if (!name || /^\S{1,3} \p{Ll} /u.test(name)) return null; // ZŠ a SŠ Kupeckého
  if (rules.townDrop?.includes(name)) return null; // "Grad Đakovo" is the town hall
  if (isCut && Object.values(rules.words ?? {}).some(word => slug(word) === name)) return null; // "Kostel" of Kostelík
  if (penalty > 1 && !isCut && isVague(name) && !detail.endsWith(name) && /^\p{Lu}/u.test(name)) return null; // Areál Nový Chomutov
  // One of three parks cannot be just "Park".
  const isShared = landmarks.map(l => (l.name ?? '').toLowerCase())
    .some(other => other.split(/[\s,-]+/).includes(name) && !other.includes(detail.toLowerCase()));
  if (penalty > SURNAME && isShared) return null;
  return { ...front ? { place: front, suffix: name } : { place: name, suffix: '' }, town: front && place, detail, penalty, isCut };
}

const isInside = spot => spot.distance === 0 && spot.own && spot.size > 100;
// A viewpoint with the name "Klucanina rozhledna" is a "Rozhledna".
function wordOf({ rules: { words = {} } }, { name = '' }, kind) {
  const parts = name.toLowerCase().split(/[^\p{L}]+/u);
  return words[kind] && Object.values(words).find(word => parts.includes(word.toLowerCase())) || words[kind];
}

const hasOwnWord = ({ type }) => type === 'station' || type === 'airport'; // see stationName

function spotNames(here, spot) {
  const word = kindWord(here, spot);
  const read = (osm, i) => {
    const [name] = hasOwnWord(spot) ? [stationName(here, spot, osm)] : osm === word ? [osm]
      : clean(here, [osm]).map(text => spot.type === 'peak' ? shortHill(here, text, here.left) : text);
    const found = name && inTown(here, name, { ...spot, name: strip(osm) });
    if (!found) return [];
    // "Les" of Janovický les around half of the municipality
    if (spot.type === 'place' && spot.distance === 0 && spot.size > 1000 && isVague(found.suffix) && hasTown(here, osm)) return [];
    // Two masts in a town are still fine, ten schools are not.
    const others = spot.chain ? !here.isVillage && COMMON : osm === word && (here.isCity ? COMMON : Math.min(countKind(here, spot), COMMON));
    const isAcronym = / .*\p{Lu}{3}|\p{Lu}{3}.* /u.test(found.suffix || found.place);
    const isNameless = osm === word && spot.distance > AT_LANDMARK;
    const cost = costOf(spot.distance) * spot.weight * found.penalty * (i ? ALIAS : 1) * (others || 1) * (isAcronym ? ACRONYM : 1) * (isNameless ? NAMELESS : 1);
    return { ...found, detail: osm, from: spot, cost, isCommon: others > 1 };
  };
  // "Na Radosti" of "Škola Na Radosti"
  const own = slug(spot.name ?? '').length > here.left && spot.name.match(new RegExp(`^${word} (\\p{Lu}.*)`, 'u'))?.[1];
  const names = [...new Set([spot.knownAs, spot.name, ...spot.aliases ?? [], own, word])].filter(Boolean).flatMap(read);
  const whole = names.filter(n => n.penalty === 1);
  if (whole.some(n => !n.isCommon)) return whole;
  // "Empire State Building" does not fit Manhattan, but people know "Empire" too.
  const first = spot.own && spot.name?.match(/^(\p{Lu}\p{Ll}{5,})(?: \p{Lu}\S*)+$/u)?.[1];
  if (!first || here.home.startsWith(first) || names.length && spot.distance > AT_LANDMARK) return names;
  return [...names, ...[first].flatMap(osm => read(osm, 1)).map(n => ({ ...n, detail: spot.name }))];
}

// How many schools are in the town. Those in the next village do not count.
function countKind({ landmarks, isInTown, rules: { words } }, { kind }) {
  return landmarks.filter(l => l.kind && words[l.kind] === words[kind] && (isInTown || l.type !== 'other')).length;
}

// A nameless transmitter is "Vysílač" if it is close or the only one around.
function kindWord(here, spot) {
  const word = wordOf(here, spot, spot.kind);
  return word && !hasOwnWord(spot) && (spot.distance <= AT_LANDMARK || countKind(here, spot) === 1) ? word : undefined;
}

// The station of a town has only the name of the town, "Žďár nad Sázavou" is
// "Zdar-Nadrazi" and "Praha-Vysočany" is "Vysocany-Nadrazi".
function stationName(here, { type, subway, international }, name) {
  const isAirport = type === 'airport';
  const word = isAirport ? wordOf(here, { name }, international ? 'aerodrome=international' : 'aeroway=aerodrome')
    : here.rules.words[subway ? 'station=subway' : 'railway=station'];
  const rest = withoutTown(here, clean(here, [name])[0] ?? '');
  const fits = text => slug(text).length <= here.left;
  const { replaceIfLong } = here.rules;
  const hasWord = rest.toLowerCase().includes(word.toLowerCase()); // Hauptbahnhof
  if (hasWord && (fits(rest) || fits(abbreviate(rest, replaceIfLong)))) return rest;
  if (!rest || hasWord || /^\p{Ll}{1,3} /u.test(rest)) return word; // Vyškov na Moravě
  return fits(`${word} ${rest}`) ? `${word} ${rest}` : isAirport ? word : rest;
}

// Hills and lakes where the node stands, or the known landmark if there is none.
function summitNames(here) {
  const isInCountry = !here.landmarks.some(l => l.type === 'settlement' && !l.isVillage && l.distance <= IN_TOWN);
  const isOn = l => l.type === 'peak'
    ? (l.below === undefined ? l.distance <= AT_LANDMARK : l.distance <= (isInCountry && l.knownAs ? ON_KNOWN_HILL : ON_HILL) && l.below <= (isInCountry && l.distance <= 200 ? BELOW_NEAR_SUMMIT : BELOW_SUMMIT))
    : l.type === 'water' && l.name && l.distance === 0;
  const onTop = here.landmarks.filter(isOn);
  // A rock on the slope of Bořeň is still Bořeň.
  const whole = onTop.length ? here.landmarks.filter(l => l.type === 'peak' && l.knownAs && l.distance <= ON_HILL && !onTop.includes(l)) : [];
  const hills = [...onTop, ...whole].sort((a, b) => Boolean(b.knownAs) - Boolean(a.knownAs));
  // "Neuschwanstein" is enough for Schloss Neuschwanstein, "Jiljí" not for a church.
  const isWhole = ({ name, isVisited }) => {
    const short = fit(name, '', here.space);
    return short?.name === name || isVisited && short && !short.isCut;
  };
  const known = here.landmarks
    .filter(l => l.knownAs && l.type !== 'peak' && l.distance <= AT_LANDMARK && !hasTown(here, l.knownAs))
    .map(l => ({ ...l, name: l.knownAs }))
    .find(l => !here.isCity && isWhole(l) && /^\p{Lu}/u.test(l.name) && isOutside(here, l));
  // A hill goes before what stands on it, but not before Spišský hrad all over it.
  const isFirst = known && (!hills[0]?.knownAs || known.isVisited && isInside(known));
  return [isFirst && known, ...hills].filter(Boolean).map(l => summitName(here, l)).filter(Boolean);
}

// Everybody knows Praděd or Trosky, but not the municipality they belong to. An
// unknown hill replaces it only if there is nothing else around or if the two do not fit.
function isOutside({ landmarks, rules: { namesakes = {} } }, { name, knownAs, isVisited, isTooLong }) {
  const isSame = l => isVisited && l.name === name; // the castle of Pernštejn above the village of Pernštejn
  return !namesakes[name] && !landmarks.some(l => l.type === 'settlement' && !isSame(l) && l.distance <= (l.isVillage && (knownAs || isTooLong) ? IN_VILLAGE : IN_TOWN));
}

// "Homolka" for Velká Homolka and "ZelKopec" for Zelený kopec, as on maps.
function shortHill({ landmarks }, name, length) {
  // Malý Roudný and Velký Roudný stand next to each other.
  const isShared = word => landmarks.some(l => l.type === 'peak' && l.name !== name && l.name.split(' ').includes(word));
  const [first, second, ...others] = name.split(' ');
  if (!second || others.length || slug(name).length <= length || first.length < 4 || second.length > length) return name;
  const isName = /^\p{Lu}/u.test(second);
  if (isName && !isVague(second) && !isShared(second)) return second;
  const start = slug(first).slice(0, length - second.length).replace(/(?<=.{3})[aeiouy]+$/, '').replace(/(.)\1$/, '$1');
  if (start.length > 2) return `${start} ${second}`;
  return !isName && slug(first).length <= length ? first : second; // "Lisci" says more than "Vrch"
}

function summitName(here, hill) {
  const [town] = strip(hill.name).split(/ [/–-] /); // Široký vrch / Płoniec
  const whole = shorten(town, here.rules.replace);
  const place = slug(fit(shortHill(here, whole, here.space), '', here.space)?.name ?? cut(slug(whole), here.space));
  // "KyselinciKopec" rather than "Svetla-KysKopec"
  const isTooLong = slug(whole).length > here.left && place === slug(whole);
  if (isOutside(here, { ...hill, isTooLong }) && place !== here.front) return { place, suffix: '', town, from: hill };
  const name = inTown(here, shortHill(here, hasTown(here, town) ? withoutTown(here, town) || town : town, here.left));
  if (!name) return null;
  return { ...name, detail: town, from: hill, cost: costOf(hill.distance) * ON_SUMMIT * name.penalty };
}

function quarterName(here, quarter) {
  const { front, place, left, landmarks, labels } = here;
  const [name] = clean(here, [quarter]);
  if (!name) return [];
  // The middle of Líšeň is far from its border with Slatina.
  const middle = landmarks.find(l => l.type === 'settlement' && l.name === quarter);
  const isSure = labels.includes(name) && !(middle?.distance >= IN_TOWN);
  const cost = Math.min(isSure ? QUARTER : QUARTER_UNSURE, middle ? costOf(middle.distance) : Infinity);
  const rest = { from: { type: 'quarter' }, cost: cost * (isVague(name) ? SHORT : 1) };
  if (slug(name).length <= left) return [{ ...rest, place: front || name, suffix: front && name, town: front && place, detail: name }]; // Staré Brno
  const found = inTown(here, name);
  return found ? [{ ...found, ...rest, cost: rest.cost * found.penalty }] : [];
}

// The cheapest name first. One with the same word as before or the third one of
// the same kind waits, so the list does not start with three institutes.
function vary(here, before, names) {
  const wordsOf = ({ detail, town }) => withoutTown(here, detail ?? town).split(/[^\p{L}]+/u)
    .filter(word => word.length > 3).map(word => slug(word).toLowerCase().slice(0, 5));
  const rest = names.map(name => ({ name, words: wordsOf(name), type: name.from.type }));
  const used = new Set(before.flatMap(wordsOf));
  const kinds = {};
  const sorted = [];
  while (rest.length) {
    const costs = rest.map(({ name, words, type }) => name.cost * (kinds[type] > 1 || words.some(word => used.has(word)) ? REPEATED : 1));
    const [{ name, words, type }] = rest.splice(costs.indexOf(Math.min(...costs)), 1);
    sorted.push(name);
    words.forEach(word => used.add(word));
    if (type !== 'place') kinds[type] = (kinds[type] ?? 0) + 1;
  }
  return sorted;
}

// "Kačenec II" is no other choice than "Kačenec", nor is "Horákova" after "Horákové". Whole and short names win.
// Milešovka is a hill and Milešov a village.
function unique(names) {
  const groups = [];
  for (const name of names) {
    const isHill = n => n.from.type === 'peak' && !n.suffix;
    const group = groups.find(([first]) => isHill(first) === isHill(name) ? isSame(label(first), label(name)) : label(first) === label(name));
    if (group) group.push(name);
    else groups.push([name]);
  }
  const best = groups.map(group => {
    const [first] = group;
    const [{ place, suffix }] = [...group].sort((a, b) => Boolean(a.isCut) - Boolean(b.isCut) || label(a).length - label(b).length);
    // "Masarykov" is cut from the square and "Masaryk" is a statue on it. The short name is better, but the square goes first.
    return first.isCut ? { ...first, place, suffix } : group.find(n => n.place === place && n.suffix === suffix);
  });
  return best.filter((name, i) => !best.slice(0, i).some(other => isRepeated(other, name)));
}

// The map often has one thing twice, and "Praded" is enough without "MalaMora-Praded".
function isRepeated(a, b) {
  const [first, second] = [a, b].map(({ detail, town, from }) => from.name && (detail || town));
  return Boolean(first) && first === second && (a.from !== b.from || !a.suffix !== !b.suffix);
}

function isSame(a, b) {
  const [short, long] = [a, b].map(name => name.replace(/(?<=[a-z])[IVX]+$/, '')).sort((x, y) => x.length - y.length);
  const [stem, other] = [short, long].map(name => name.replace(/(?<=[a-z]{4})[aeiouy]$/, ''));
  return stem === other || long.startsWith(short) && /^[a-z]{0,2}$/.test(long.slice(short.length));
}

// Removes notes in brackets and initials, "náměstí T. G. Masaryka", not "E.ON".
// Initials alone are a name, "náměstí T. G. M." to "NamTGM".
const strip = name => name.replace(/\([^)]*\)/g, ' ')
  .replace(/(?<!\p{L})(\p{Lu}\.\s?){2,}(?!\s*\p{L})/gu, initials => initials.replace(/[.\s]/g, ''))
  .replace(/(?<!\p{L})\p{Lu}\.\s?(?=\p{Lu}[\p{Ll}.])/gu, '').replace(/\s+/g, ' ').trim();

// "Žďár" says enough inside one area, no need for "Žďár nad Sázavou".
const mainPart = town => strip(town).split(/ [-–/] /)[0].split(/[\s-]+(?=\p{Ll})/u)[0];

const literal = text => text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

// "náměstí Svobody" to "Nám Svobody", "Pivovar Vyškov, a.s." to "Pivovar Vyškov"
function shorten(name, short, drop = false) {
  for (const word in short) {
    if (short[word] && !short[word].includes(' ') && name.split(/, ?/).pop().length === word.length) continue; // only "náměstí"
    name = name.replace(new RegExp(`(^|\\s)${literal(word)}(?=\\s|$)`, 'i'), drop ? '' : `$1${short[word]}`);
  }
  return name.replace(/^[\s,-]+|[\s,-]+$/g, '').replace(/^\p{Ll} (?=\p{Lu})/u, drop ? '' : '$&'); // ZŠ a SŠ Waldorfská
}

// "Letiště Jihlava" to "Letiště", "Kolínský klášter" to "klášter"
function dropTown(name, ...towns) {
  const before = name;
  for (const town of towns.filter(Boolean).map(strip)) {
    const [first, ...others] = town.split(' ');
    const forms = others.length ? `${literal(first.slice(0, -1))}\\p{L}{0,3} ${literal(others.join(' '))}` : literal(town); // ve Žďáru nad Sázavou
    name = name.replace(new RegExp(`(?<!\\p{L})${forms}(?!\\p{L})`, 'u'), ' ');
    if (others.length || town.length < 4) continue;
    const start = slug(town).replace(/[aeiouy]+$/i, '');
    const consonants = word => slug(word).toLowerCase().replace(/[aeiouy]/g, ''); // Plzeň, Magistrát Plzně
    name = name.split(' ').filter(word => !slug(word).startsWith(start) && consonants(word) !== consonants(town)).join(' ');
  }
  name = name.replace(/^[\s,-]+|[\s,-]+$/g, '').replace(/\s+/g, ' ');
  if (name !== before) name = name.replace(/(?: \p{Ll}{1,3}\.?)+$/u, ''); // Vesec u Liberce, Park im. Tysiąclecia
  return /^[IVX]+\.?$/.test(name) || name !== before && /^\p{Lu}(\p{Ll}{0,2}|\p{Lu})$/u.test(name) ? '' : name; // Pod Chodovem, MŠ Satalice, Jiříkovice VIII
}

// "Hbf" for Hauptbahnhof, only if the whole word does not fit.
const abbreviate = (name, words = {}) => Object.entries(words).reduce((text, [word, short]) =>
  text.replace(new RegExp(`(?<!\\p{L})${literal(word)}(?!\\p{L})`, 'giu'), short), name);

// The form of a name that fits and a penalty for what is missing in it. "Bare" is
// the name without words that can be left out, "Tugendhat" of "náměstí Tugendhat".
function fit(name, bare, length, isInside, replaceIfLong) {
  const fits = text => text && slug(text).length <= length;
  if (!name) return null;
  if (fits(name)) return { name, penalty: 1 };
  const abbreviated = abbreviate(name, replaceIfLong);
  if (fits(abbreviated)) return { name: abbreviated, penalty: 1 };
  [name, bare] = [name, bare].map(text => text && text.replace(/ [IVX]+$/, '')); // Labská kotlina II
  if (fits(bare)) return { name: bare, penalty: isVague(bare) ? LAST_NAME : 1 };

  const main = bare || name;
  const words = main.split(/[\s-]+/);
  const [, surname] = bare && bare !== name && bare.match(/ (\p{Lu}\S{4,})$/u) || [];
  if (fits(surname)) return { name: surname, penalty: SURNAME };
  const [, last] = main.match(/^\p{Lu}\S+ (\p{Lu}\S{7,})$/u) ?? [];
  if (fits(last)) return { name: last, penalty: LAST_WORD };

  // "Dětská nemocnice" to "DetskaNemoc", but "Kost" is not "Kostel"
  const start = cutWord(slug(main), length);
  if (words.length === 1 && start.length < 5) return null;
  const share = start.length / slug(main).length;
  if (start.length > slug(words.slice(0, -1).join(' ')).length) return { name: start, penalty: LAST_NOUN - 2 * share, isCut: true };

  // Of more words only a proper name at the end makes sense, "Kostel svatého
  // Jiljí", but not "Milíč z Kroměříže".
  const both = name.split(/[\s-]+/);
  const end = both.length === 2 ? both[1] : name.match(/(?:^\S+|\s\p{Ll}(?!\p{Ll}{0,2}\s)\S*) (\p{Lu}\S*(?: \p{Lu}\S*)*(?: \p{Ll}{4,})?)$/u)?.[1];
  const isNoun = /^\p{Ll}/u.test(end);
  const isGeneric = isInside && !isNoun && both.length === 2 && isVague(end) && !isVague(both[0]); // Griffith Park
  if (end?.length > 3 && fits(end) && !isGeneric) return { name: end, penalty: isNoun ? LAST_NOUN : LAST_NAME };
  // "Jaderná elektrárna" to "Elektrar", but "Teplárna Vítkovice" to "Teplarna"
  const isFirst = both.length < 3 && !isNoun;
  const part = isFirst ? start : cutWord(slug((both.length === 2 || isInside) && end || ''), length);
  return part.length > 4 && !(isFirst && isVague(part)) ? { name: part, penalty: CUT, isCut: true } : null;
}

// Short words left alone are mostly like "Velké", "Nový" or "Old".
const isVague = word => word.length < 6;

// "Chodovská tvrz" to "ChodovskaTvrz", hyphens are only between the levels.
// "PilsPub" and "Nadrazi2" stay as they are and codes like A1B2 in capitals. Short words do only at the end, "NamOSN" but
// "OcLetnany", otherwise it would be hard to see where the next word starts.
function slug(text) {
  return text
    .replace(/[^\x00-\x7f]/g, c => LETTERS[c] ?? c)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/(?<=[A-Za-z])['’](?=s(?![A-Za-z]))/g, '') // Arthur's Seat
    .replace(/(?<=\d)(?=[A-Z][a-z]{2})/g, ' ') // 3Nadvori is made of two words
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word, i, words) => /\d/.test(word) && !/^[A-Za-z][a-z]{2,}\d+$/.test(word) || /^([A-Z]{1,3}|[B-DF-HJ-NP-TV-XZ]+)$/.test(word) && i === words.length - 1
      ? word.toUpperCase()
      : /[a-z][A-Z]|[A-Z]{2}[a-z]/.test(word) ? word[0].toUpperCase() + word.slice(1)
      : word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

// The suffix can have more levels, "Omega-OBS".
const levels = text => text.split('-').map(slug).filter(Boolean).join('-');
const label = ({ place, suffix }) => [slug(place), levels(suffix)].filter(Boolean).join('-');

// The area is left out where nobody has agreed on the codes.
const nameHead = (country, area) => `${[country, levels(area ?? '')].filter(Boolean).join('-')}-`.toUpperCase();

// A page on the web without the country and the area. Addresses with hyphens do not work everywhere.
function pageName(name, country, area) {
  const head = nameHead(country, area);
  return slug(name.startsWith(head) ? name.slice(head.length) : name).replaceAll('-', '').toLowerCase();
}

function nodeName({ country, area, place, suffix = '' }) {
  const head = nameHead(country, area);
  const space = MAX_BYTES - head.length;
  const end = levels(suffix);
  const town = cut(slug(place), Math.min(space, Math.max(WHOLE_TOWN, space - (end ? end.length + 1 : 0))));
  const rest = cut(end, space - town.length - 1).replace(/-$/, '');
  return head + town + (rest && `-${rest}`);
}

// Drops the last words of which less than four letters would be left, "Vydymac" not "VydymacUL".
// A number at the end stays, it tells apart two nodes in one place.
function cut(text, length) {
  if (text.length <= length) return text;
  const [number] = text.match(/(?<=[a-z])\d{1,2}$/) ?? [];
  if (number) return cut(text.slice(0, -number.length), length - number.length) + number;
  return text.slice(0, Math.max(0, length)).replace(/(?!^)([A-Z][a-z]{0,2})+$/, '');
}

// Ends the cut word where it can be read, "Flemingo" to "Fleming", "Vaclavs" to "Vaclav" and "Vyhli" to "Vyhl".
function cutWord(text, length) {
  const start = cut(text, length);
  if (/^[A-Z]/.test(text.slice(start.length))) return start; // no word is cut
  const end = start
    .replace(/(?<=[aeiouy][^aeiouy]|[lmnr][bcdgkpt]|[bdghkptv][lr]|ch|rn|st)[aeiouy]+$/, '')
    .replace(/(?<=[^aeiouylmnrsc])[^aeiouylr]$|(?<=[^aeiouy])s$/, '');
  return /[A-Z][a-z]{3,}$/.test(end) ? end : start;
}

// Accepts what people copy from maps: "49.08, 16.64", "49.08N, 16.64E" or 49°4'48"N 16°38'24"E.
function parsePosition(text) {
  const plain = text.replace(/[()]/g, ' ').trim();
  return readPosition(plain) ?? readPosition(plain.replace(/(\d),(?=\d)/g, '$1.')); // 49,5725, 16,0437
}

const NUMBER = String.raw`(\d+(?:\.\d+)?)\s*`;
const ANGLE = String.raw`(-?)${NUMBER}°?\s*(?:${NUMBER}['′’]\s*)?(?:${NUMBER}(?:["″”]|'')\s*)?`;
const POSITION = new RegExp(String.raw`^([NS]?)\s*${ANGLE}([NS]?)(?:[,;\s]+|(?<=[NS])|(?=[EW]))([EW]?)\s*${ANGLE}([EW]?)$`, 'i');

function readPosition(text) {
  const found = text.match(POSITION)?.slice(1);
  if (!found) return null;
  const [lat, lon] = [found.slice(0, 6), found.slice(6)].map(([before, minus, degrees, minutes = 0, seconds = 0, after]) =>
    (degrees / 1 + minutes / 60 + seconds / 3600) * (minus || /[SW]/i.test(before + after) ? -1 : 1));
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

export { MAX_BYTES, BELOW_SUMMIT, UNSURE, applyRules, languageOf, getArea, findArea, isoArea, joinAddress, suggestNames, respell, slug, levels, label, nameHead, nodeName, pageName, parsePosition, townOf };
