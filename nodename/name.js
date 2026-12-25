// A 32-byte advert minus flags and position.
const MAX_BYTES = 23;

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

// The code of the area by the rules of the country, null if the user has to enter it.
function getArea(address, rules) {
  const found = findArea(address, rules.areas);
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

const TOWN = ['city', 'town', 'township', 'municipality', 'village', 'hamlet'];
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
  const locality = isSame ? ['hamlet', 'village', 'town'].map(key => detail[key]).find(name => name && name !== home) : undefined;
  return { ...border, ...Object.fromEntries(keys.map(key => [key, detail[key]])), locality };
}

// "Žďár" says enough inside one area, no need for "Žďár nad Sázavou".
const mainPart = town => strip(town).split(/[\s-]+(?=\p{Ll})/u)[0];

// Names from the best one. "Namesakes" says how many other places of the area
// have the same name as the municipality or the hill, { 'Nová Ves': 6 }.
function suggestNames(address, area, landmarks = [], rules = {}) {
  const { town, townLength, townCut, towns = {}, short = {}, words = {}, namesakes = {} } = rules;
  const { locality, road, district, county } = address;
  const home = townOf(address);
  const isVillage = !address.city && (locality || !address.town) || landmarks.some(l => l.isVillage && l.name === home); // Nominatim calls Hallstatt a city
  const city = !isVillage && address.city;

  // "Praha-Kbely" and "Plzeň 5-Křimice" repeat the city, "Praha 9" says little.
  const clean = names => names.map(n => strip(n ?? '')).filter(n => /\p{L}{4}|^\p{Lu}\p{Ll}{2}$/u.test(n))
    .map(n => {
      const rest = n.startsWith(home) && n.slice(home.length).match(/^(?: (?:\d+|[IVX]+))?(?: ?- ?|, ?|$)(.*)/);
      return shorten(rest ? rest[1] : n, short).replace(/(?<=\p{L}{4}.*) [-–] .*/u, '');
    })
    .filter(n => n && !/[\d,]/.test(n))
    .map(n => n.replaceAll('-', ' '));

  // Nominatim takes the quarter whose label on the map is the nearest, so the
  // borders from OpenStreetMap go first.
  // "Město Žďár" is a name for the land register only, unlike Staré Brno.
  const labels = clean([address.suburb, address.quarter, address.borough, address.neighbourhood]);
  const borders = clean(landmarks.filter(l => l.type === 'quarter' && /^\p{Lu}/u.test(l.name)).sort((a, b) => b.level - a.level).map(l => mainPart(l.name)))
    .filter(name => dropTown(name, home, mainPart(home)) === name || labels.includes(name));
  const { suburb, quarter, borough, neighbourhood } = borders.length ? {} : address;

  // Where the area is a city or a part of it, the quarter takes the place of the town.
  const isArea = home === area?.name || new RegExp(`^\\p{Ll}+ ${literal(home)} [IVX]+$`, 'u').test(area?.name);
  const [part] = isArea ? [...borders, ...clean([suburb, quarter, locality, borough])] : []; // Mitte, not Spandauer Vorstadt
  const place = part ?? home;
  const main = slug(mainPart(place));
  const front = town ? towns[place] ?? (main.length > townLength ? main.slice(0, townCut) : main) : '';
  const space = MAX_BYTES - `CZ-${area?.code ?? 'XXX'}-`.length;
  const left = space - (front ? front.length + 1 : 0);
  const plain = { place: front || cut(main, space), suffix: '', town: place, namesakes: isArea ? 0 : namesakes[home] };

  // The town is always there, "Brno-Tugendhat" says more than "VilaTugendhat".
  // One of three parks cannot be just "Park".
  const isShared = (word, whole) => landmarks.map(l => (l.name ?? '').toLowerCase())
    .some(name => name.split(/[\s,-]+/).includes(word) && !name.includes(whole.toLowerCase()));
  const drop = name => dropTown(name, home, mainPart(home), front && place);
  const withTown = (detail, spot = {}) => {
    const rest = drop(shorten(detail, short));
    const bare = !spot.own && spot.type !== 'station' && drop(shorten(spot.name ?? detail, short, true));
    const [name, penalty, isCut] = fit(rest, bare, left, isInside(spot)) ?? [];
    if (penalty > 1 && !isCut && isVague(name) && !detail.endsWith(name) && /^\p{Lu}/u.test(name)) return null; // Areál Nový Chomutov
    if (penalty > 2 && /^\p{Ll}/u.test(name) && isShared(name, detail)) return null;
    if (/^\S{1,3} \p{Ll} /u.test(name ?? '')) return null; // ZŠ a SŠ Kupeckého
    return name ? { ...front ? { place: front, suffix: name } : { place: name, suffix: '' }, town: front && place, detail, penalty, isCut } : null;
  };
  // The station of a town has only the name of the town, "Žďár nad Sázavou" is
  // "Zdar-Nadrazi" and "Praha-Vysočany" is "Vysocany-Nadrazi".
  const nameStation = ({ subway }, name) => {
    const word = words[subway ? 'station=subway' : 'railway=station'];
    const rest = drop(clean([name])[0] ?? '');
    if (rest.includes(word) && slug(rest).length <= left) return rest;
    if (!rest || rest.includes(word) || /^\p{Ll}{1,3} /u.test(rest)) return word; // Vyškov na Moravě
    const full = `${word} ${rest}`;
    return slug(full).length <= left ? full : rest;
  };
  const isInside = spot => spot.distance === 0 && spot.own && spot.size > 100;
  // A nameless transmitter is "Vysílač" if it is close or the only one around.
  const kindOf = ({ type, kind, distance }) => {
    const isOnly = landmarks.filter(l => l.kind && words[l.kind] === words[kind]).length === 1;
    return type !== 'station' && (isOnly || distance <= 100) ? words[kind] : undefined;
  };
  // "Empire State Building" does not fit Manhattan, but people know "Empire" too.
  const firstWord = ({ own, name }) => {
    const first = own && name?.match(/^(\p{Lu}\p{Ll}{4,})(?: \p{Lu}\S*)+$/u)?.[1];
    return first && !home.startsWith(first) ? first : undefined;
  };
  const nameSpot = spot => {
    const read = (osm, i) => {
      const isKind = osm === kindOf(spot);
      const [name] = spot.type === 'station' ? [nameStation(spot, osm)] : isKind ? [osm] : clean([osm]);
      const full = name && withTown(name, { ...spot, name: strip(osm) });
      // A town has one Kaufland and one church, a city more of them.
      const common = (spot.chain || isKind) && city ? 3 : 1;
      return full ? { ...full, detail: osm, from: spot, cost: (spot.distance + 50) * spot.weight * common * (i ? 1.5 : 1) * full.penalty } : [];
    };
    const found = [...new Set([spot.knownAs, spot.name, ...spot.aliases ?? [], kindOf(spot)])].filter(Boolean).flatMap(read);
    const whole = found.filter(n => n.penalty === 1);
    if (whole.length) return whole;
    const first = spot.distance <= 100 || !found.length ? firstWord(spot) : undefined;
    return first ? [...found, ...[first].flatMap(osm => read(osm, 1)).map(n => ({ ...n, detail: spot.name }))] : found;
  };

  const isOn = l => l.type === 'peak' ? (l.below === undefined ? l.distance <= 100 : l.below <= 20) : l.name && l.type === 'water' && l.distance === 0;
  const isStop = ({ from }) => from.type === 'stop';
  const all = landmarks.filter(l => l.weight).flatMap(nameSpot).sort((a, b) => a.cost - b.cost);
  const spots = all.filter(n => !n.from.far);
  // Everybody knows Praděd, but not the municipality it belongs to. An unknown
  // hill replaces it only if there is nothing else around.
  const isOutside = l => !namesakes[l.name] && !landmarks.some(s => s.type === 'settlement' && s.distance <= (s.isVillage && l.knownAs ? 500 : 1000));
  const nameHill = l => {
    const [name] = l.name.split(/ [/–-] /); // Široký vrch / Płoniec
    const whole = shorten(name, short);
    const hill = { place: slug(fit(whole, null, space)?.[0] ?? cut(slug(whole), space)), suffix: '', town: name, from: l };
    if (!isOutside(l) || hill.place === front) {
      const inTown = withTown(name);
      return inTown && { ...inTown, from: l };
    }
    return hill;
  };
  // The same goes for Trosky or Macocha, but not in a city or if the municipality has the same name.
  const isKnown = l => l.knownAs && l.type !== 'peak' && l.distance <= 100 && /^\p{Lu}/u.test(l.knownAs) && slug(l.knownAs).length <= space && dropTown(l.knownAs, home, mainPart(home)) === l.knownAs;
  const hills = landmarks.filter(isOn).sort((a, b) => Boolean(b.knownAs) - Boolean(a.knownAs));
  const known = !city && !isArea && !hills[0]?.knownAs ? landmarks.filter(isKnown).map(l => ({ ...l, name: l.knownAs })).filter(isOutside).slice(0, 1) : [];
  const [cutHills, best] = [[], []];
  for (const name of [...known, ...hills].map(nameHill)) (name?.isCut && !name.from.knownAs ? cutHills : best).push(name);
  best.push(...spots.filter(n => isInside(n.from)));
  const good = [...spots.filter(n => !isStop(n)), ...spots.filter(n => isStop(n) && !n.from.street)];
  // The village of Pernštejn belongs to Nedvědice.
  const near = landmarks.filter(l => l.type === 'settlement' && l.distance <= 500);
  const [villageInTown] = clean([locality ?? (isVillage ? near[0]?.name : undefined)]).map(name => withTown(name));
  const nameQuarter = name => {
    if (slug(name).length <= left) return { place: front || name, suffix: front && name, town: front && place, detail: name }; // Staré Brno
    const short = withTown(name);
    return short && !isVague(short.suffix || short.place) ? short : null;
  };
  const quarters = [...borders, ...clean([quarter, suburb, borough, neighbourhood])].filter(name => name !== place).map(nameQuarter);
  const streets = [...spots.filter(n => isStop(n) && n.from.street), ...clean([road]).map(name => withTown(name))];

  // In a village its name is enough. Out in the fields it says little.
  const isThere = !landmarks.length || near.length;
  const isHome = near.some(l => l.name === home);
  const village = isVillage && isThere ? [isHome || !villageInTown ? plain : villageInTown].filter(n => !n.isCut) : [];

  // Of two villages with the same name, "NovaVes-Kolin" is the one in the district of Kolín.
  const region = clean([district ?? county]).map(name => withTown(mainPart(name)));
  if (plain.namesakes) village.unshift(...region);

  // Bus stops come after the other spots. There will be more repeaters in the
  // quarter one day, so it comes after both. Streets come after quarters, only locals know them.
  const names = [...best, ...village, ...good, villageInTown, ...cutHills, ...quarters, ...streets, plain, ...all.filter(n => n.from.far)].filter(n => n && label(n) && slug(n.suffix) !== n.place);
  const groups = [];
  for (const name of names) {
    const group = groups.find(([first]) => isSame(label(first), label(name)));
    if (group) group.push(name);
    else groups.push([name]);
  }
  return groups.map(group => group.sort((a, b) => Boolean(a.isCut) - Boolean(b.isCut) || label(a).length - label(b).length)[0]);
}

// "Kačenec II" is no other choice than "Kačenec".
function isSame(a, b) {
  const [short, long] = [a, b].map(name => name.replace(/(?<=[a-z])[IVX]+$/, '')).sort((x, y) => x.length - y.length);
  return long.startsWith(short) && /^[a-z]{0,2}$/.test(long.slice(short.length));
}

// Removes notes in brackets and initials, "náměstí T. G. Masaryka".
const strip = name => name.replace(/\([^)]*\)/g, ' ').replace(/(?<!\p{L})\p{Lu}\.\s?(?=\p{Lu})/gu, '').replace(/\s+/g, ' ').trim();

// "náměstí Svobody" to "Nám Svobody", "Pivovar Vyškov, a.s." to "Pivovar Vyškov"
function shorten(name, short, drop = false) {
  for (const word in short) {
    if (short[word] && !short[word].includes(' ') && name.split(/, ?/).pop().length === word.length) continue; // only "náměstí"
    name = name.replace(new RegExp(`(^|\\s)${literal(word)}(?=\\s|$)`, 'i'), drop ? '' : `$1${short[word]}`);
  }
  return name.replace(/^[\s,-]+|[\s,-]+$/g, '');
}

// "Letiště Jihlava" to "Letiště", "Kolínský klášter" to "klášter"
const literal = text => text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

function dropTown(name, ...towns) {
  const before = name;
  for (const town of towns.filter(Boolean).map(strip)) {
    const [first, ...others] = town.split(' ');
    const forms = others.length ? `${literal(first.slice(0, -1))}\\p{L}{0,3} ${literal(others.join(' '))}` : literal(town); // ve Žďáru nad Sázavou
    name = name.replace(new RegExp(`(?<!\\p{L})${forms}(?!\\p{L})`, 'u'), ' ');
    if (town.includes(' ') || town.length < 4) continue;
    const consonants = word => slug(word).toLowerCase().replace(/[aeiouy]/g, ''); // Plzeň, Magistrát Plzně
    const [stem, whole] = [slug(town).slice(0, -1), slug(town)].map(form => form.replace(/[aeiouy]+$/i, ''));
    const start = stem.length > 4 ? stem : whole; // Vysočan-ská, but not Tabačka in Tábor
    name = name.split(' ').filter(word => (!slug(word).startsWith(start) && consonants(word) !== consonants(town)) || slug(word).length > town.length + 4).join(' ');
  }
  name = name.replace(/^[\s,-]+|[\s,-]+$/g, '').replace(/\s+/g, ' ');
  return /^[IVX]+\.?$/.test(name) || name !== before && /^\p{Lu}(\p{Ll}{0,2}|\p{Lu})$/u.test(name) ? '' : name; // Pod Chodovem, MŠ Satalice, Jiříkovice VIII
}

// The name of a spot that fits and a penalty for what is missing in it.
function fit(name, bare, length, isInside) {
  if (!name) return null;
  if (slug(name).length <= length) return [name, 1];
  if (bare && slug(bare).length <= length) return [bare, isVague(bare) ? 3 : 1];
  if (/ [IVX]+$/.test(name)) return null; // Strejčkův VIII
  const words = name.split(/[\s-]+/);
  if (isInside && /^\p{L}{4,}(?: \p{Lu}\S*){2,}$/u.test(name)) return [words[0], 1.5]; // Letiště Václava Havla
  const surname = bare && bare !== name && bare.match(/ (\p{Lu}\S{4,})$/u)?.[1]; // náměstí Jana Palacha
  if (surname && slug(surname).length <= length) return [surname, 2];
  // "Dětská nemocnice" to "DetskaNemoc", "Flemingovo náměstí" to "Fleming"
  const main = bare || name;
  // "Vila Tugendhat", "Schlosspark Schönbrunn"
  const [, last] = main.match(/^\p{Lu}\S+ (\p{Lu}\S{7,})$/u) ?? [];
  if (last && slug(last).length <= length) return [last, 1.5];
  const start = cutWord(slug(main), length);
  const isWord = !/[\s-]/.test(main);
  if (isWord && start.length < 5) return null; // "Kost" is not "Kostel"
  if (start.length > slug(main.split(/[\s-]+/).slice(0, -1).join(' ')).length) return [start, 3.5 - 2 * start.length / slug(main).length, true];
  // "Vila Tugendhat" to "Tugendhat". Of more words only a proper name at the
  // end makes sense, "Kostel svatého Jiljí", but not "Milíč z Kroměříže".
  const isShouting = name === name.toUpperCase();
  const end = words.length === 2 ? words[1] : !isShouting && name.match(/(?:^\S+|\s\p{Ll}(?!\p{Ll}{0,2}\s)\S*) (\p{Lu}\S*(?: \p{Lu}\S*)*(?: \p{Ll}{4,})?)$/u)?.[1];
  if (end?.length > 3 && slug(end).length <= length) return [end, (/^\p{Lu}/u.test(end) ? 2.5 : 3.5) + (end.length < 5)];
  // "Jaderná elektrárna" to "Elektrar", but "Teplárna Vítkovice" to "Teplarna"
  const isFirst = words.length < 3 && !/^\p{Ll}/u.test(end);
  const part = isFirst ? start : cutWord(slug((words.length === 2 || isInside) && end || ''), length);
  return part.length > 4 && !(isFirst && isVague(part)) ? [part, 4.5, true] : null;
}

// Short words left alone are mostly like "Velké", "Nový" or "Old".
const isVague = word => word.length < 6;

// "Chodovská tvrz" to "ChodovskaTvrz", hyphens are only between the levels.
// "PilsPub" stays as it is and codes like A1B2 in capitals. Short words do only at the end, "NamOSN" but
// "OcLetnany", otherwise it would be hard to see where the next word starts.
function slug(text) {
  return text
    .replace(/[^\x00-\x7f]/g, c => LETTERS[c] ?? c)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word, i, words) => /\d/.test(word) || /^([A-Z]{1,3}|[B-DF-HJ-NP-TV-XZ]+)$/.test(word) && i === words.length - 1
      ? word.toUpperCase()
      : /[a-z][A-Z]|[A-Z]{2}[a-z]/.test(word) ? word[0].toUpperCase() + word.slice(1)
      : word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

// The suffix can have more levels, "Omega-OBS".
const levels = text => text.split('-').map(slug).filter(Boolean).join('-');
const label = ({ place, suffix }) => [slug(place), levels(suffix)].filter(Boolean).join('-');

function nodeName({ country, area, place, suffix = '' }) {
  const head = `${country}-${levels(area)}-`.toUpperCase();
  const space = MAX_BYTES - head.length;
  const town = cut(slug(place), Math.min(space, Math.max(8, space - levels(suffix).length - 1)));
  const rest = cut(levels(suffix), space - town.length - 1).replace(/-$/, '');
  return head + town + (rest && `-${rest}`);
}

// Drops the last word when less than four letters of it would be left.
function cut(text, length) {
  if (text.length <= length) return text;
  return text.slice(0, Math.max(0, length)).replace(/(?!^)[A-Z][a-z]{0,2}$/, '');
}

// Ends the cut word where it can be read, "Flemingo" to "Fleming" and "Vaclavs" to "Vaclav".
function cutWord(text, length) {
  const start = cut(text, length);
  if (/^[A-Z]/.test(text.slice(start.length))) return start; // no word is cut
  const end = start
    .replace(/(?<=[aeiouy][^aeiouy]|[lmnr][bcdgkpt]|ch|st)[aeiouy]+$/, '')
    .replace(/(?<=[^aeiouylmnrsc])[^aeiouy]$|(?<=[^aeiouy])s$/, '');
  return /[A-Z][a-z]{3,}$/.test(end) ? end : start;
}

// Accepts "49.08, 16.64" as well as "49.08N, 16.64E" from Mapy.com.
function parsePosition(text) {
  const m = text.match(/^\s*(-?\d+(?:\.\d+)?)°?\s*([NS]?)[,;\s]+(-?\d+(?:\.\d+)?)°?\s*([EW]?)\s*$/i);
  if (!m) return null;
  const lat = m[1] * (/s/i.test(m[2]) ? -1 : 1);
  const lon = m[3] * (/w/i.test(m[4]) ? -1 : 1);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

if (typeof module !== 'undefined') module.exports = { applyRules, getArea, findArea, isoArea, joinAddress, suggestNames, slug, label, nodeName, parsePosition };
