// A 32-byte advert minus flags and position.
const MAX_BYTES = 23;

// Letters that Unicode does not decompose into a base letter and an accent.
const LETTERS = { ß: 'ss', ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', æ: 'ae', Æ: 'Ae' };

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

// Global defaults, then the country, then its "overrides" for the part where the
// node is. Lists are joined, the more specific one goes first.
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
  const isSame = TOWN.some(key => detail[key] === home);
  const keys = ['postcode'];
  if (!border.county && !border.district) keys.push('district', 'county');
  if (isSame) keys.push('quarter', 'suburb', 'borough', 'neighbourhood', 'road');
  const locality = isSame ? ['hamlet', 'village', 'town'].map(key => detail[key]).find(name => name && name !== home) : undefined;
  return { ...border, ...Object.fromEntries(keys.map(key => [key, detail[key]])), locality };
}

// "Žďár" says enough inside one area, no need for "Žďár nad Sázavou".
const mainPart = town => town.split(/[\s-]+(?=\p{Ll})/u)[0] || town;

// Names from the best one. "Namesakes" says how many other places of the area
// have the same name as the municipality or the hill, { 'Nová Ves': 6 }.
function suggestNames(address, area, landmarks = [], rules = {}) {
  const { town = true, townLength = 8, towns = {}, short = {}, stations = {}, namesakes = {} } = rules;
  const { quarter, suburb, borough, neighbourhood, locality, road, district, county } = address;
  const home = townOf(address);
  const { city } = address;

  // "Praha-Kbely" and "Plzeň 5-Křimice" repeat the city, "Praha 9" says little.
  const clean = names => names.filter(n => /\p{L}{4}/u.test(n ?? ''))
    .map(n => {
      const rest = n.startsWith(home) && n.slice(home.length).match(/^(?: \d+)?(?:-|, ?|$)(.*)/);
      return shorten(rest ? rest[1] : n, short);
    })
    .filter(n => n && !/[\d,]/.test(n))
    .map(n => n.replaceAll('-', ' '));

  // Where the area is a city or a part of it, the quarter takes the place of the town.
  const isArea = home === area?.name || new RegExp(`^\\p{Ll}+ ${home} [IVX]+$`, 'u').test(area?.name);
  const [part] = isArea ? clean([suburb, quarter, locality, borough]) : []; // Mitte, not Spandauer Vorstadt
  const place = part ?? home;
  const front = town ? towns[place] ?? slug(mainPart(place)).slice(0, townLength) : '';
  const space = MAX_BYTES - `CZ-${area?.code}-`.length;
  const left = space - (front ? front.length + 1 : 0);
  const plain = { place: front || slug(mainPart(place)), suffix: '', town: place, namesakes: isArea ? 0 : namesakes[home] };

  // The town is always there, "Brno-Tugendhat" says more than "VilaTugendhat".
  const drop = name => dropTown(name, home, mainPart(home), place);
  const withTown = (detail, spot = {}) => {
    const rest = drop(shorten(detail, short));
    const bare = !spot.own && spot.type !== 'station' && drop(shorten(spot.name ?? detail, short, true));
    const [name, penalty] = fit(rest, bare, left, isInside(spot)) ?? [];
    return name ? { ...front ? { place: front, suffix: name } : { place: name, suffix: '' }, town: front && place, detail, penalty } : null;
  };
  // The station of a town has only the name of the town, "Žďár nad Sázavou" is
  // "Zdar-Nadrazi" and "Praha-Vysočany" is "Vysocany-Nadrazi".
  const nameStation = ({ subway }, name) => {
    const word = subway ? stations.subway : stations.train;
    const rest = drop(clean([name])[0] ?? '');
    if (!word || rest.includes(word)) return rest;
    if (!rest || /^\p{Ll}{1,3} /u.test(rest)) return word; // Vyškov na Moravě
    const full = `${word} ${rest}`;
    return slug(full).length <= left ? full : rest;
  };
  const isInside = spot => spot.distance === 0 && spot.own && spot.size > 200;
  const nameSpot = spot => [spot.name, ...spot.aliases ?? []].flatMap((osm, i) => {
    const [name] = spot.type === 'station' ? [nameStation(spot, osm)] : clean([osm]);
    const full = name && withTown(name, { ...spot, name: osm });
    // A town has one Kaufland, a city more of them.
    return full ? { ...full, detail: osm, from: spot, cost: (spot.distance + 50) * spot.weight * (spot.chain && city ? 3 : 1) * (i ? 1.5 : 1) * full.penalty } : [];
  });

  const isOn = l => l.type === 'peak' ? l.distance <= (l.below === undefined ? 100 : 300) && !(l.below > 20) : l.type === 'water' && l.weight && l.distance === 0;
  const isStop = ({ from }) => from.type === 'stop';
  const all = landmarks.filter(l => l.weight).flatMap(nameSpot).sort((a, b) => a.cost - b.cost);
  const spots = all.filter(n => !n.from.far);
  // Everybody knows Praděd, but not the municipality it belongs to.
  const isOutside = landmarks.length > 0 && !landmarks.some(l => l.type === 'settlement');
  const nameHill = l => {
    const [name] = l.name.split(' / '); // Široký vrch / Płoniec
    if (!isOutside) return { ...withTown(name), from: l };
    const whole = shorten(name, short);
    const hill = { place: slug(fit(whole, null, space)?.[0] ?? cut(slug(whole), space)), town: name, from: l };
    return { ...hill, suffix: namesakes[l.name] ? cut(slug(mainPart(home)), space - hill.place.length - 1) : '' };
  };
  const best = [...landmarks.filter(isOn).map(nameHill), ...spots.filter(n => isInside(n.from))];
  const good = [...spots.filter(n => !isStop(n)), ...spots.filter(n => isStop(n) && !n.from.street)];
  const [villageInTown] = locality ? clean([locality]).map(name => withTown(name)) : [];
  const quarters = clean([quarter, suburb, borough, neighbourhood]).filter(name => name !== place).map(name => withTown(name));
  const streets = [...spots.filter(n => isStop(n) && n.from.street), ...clean([road]).map(name => withTown(name))];

  // In a village its name is enough. Out in the fields it says little.
  const isVillage = !city && (locality || !address.town);
  const village = isVillage && !isOutside ? [locality ? villageInTown : null, locality ? null : plain] : [];

  // Of two villages with the same name, "NovaVes-Kolin" is the one near Kolín.
  const region = clean([district ?? county]).map(name => withTown(mainPart(name)));
  if (plain.namesakes) village.unshift(...region);

  // Bus stops come after the other spots. There will be more repeaters in the
  // quarter one day, so it comes after both. Streets are last, only locals know them.
  const names = [...best, ...village, ...good, villageInTown, ...quarters, ...streets, plain, ...all.filter(n => n.from.far)].filter(n => n && label(n));
  return names.filter((n, i) => names.findIndex(other => label(other) === label(n)) === i);
}

// "náměstí Svobody" to "Nám Svobody", "Pivovar Vyškov, a.s." to "Pivovar Vyškov"
function shorten(name, short, drop = false) {
  for (const word in short) {
    if (short[word] && !short[word].includes(' ') && name.split(/, ?/).pop().length === word.length) continue; // only "náměstí"
    const escaped = word.replace(/\./g, '\\.');
    name = name.replace(new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, 'i'), drop ? '' : `$1${short[word]}`);
  }
  return name.replace(/^[\s,-]+|[\s,-]+$/g, '');
}

// "Letiště Jihlava" to "Letiště", "Kolínský klášter" to "klášter"
function dropTown(name, ...towns) {
  for (const town of towns.filter(Boolean)) {
    const [first, ...others] = town.split(' ');
    const forms = others.length ? `${first.slice(0, -1)}\\p{L}{0,3} ${others.join(' ')}` : town; // ve Žďáru nad Sázavou
    name = name.replace(new RegExp(`(?<!\\p{L})${forms}(?!\\p{L})`, 'u'), ' ');
    if (town.includes(' ') || town.length < 4) continue;
    const start = slug(town).slice(0, -1).replace(/[aeiouy]+$/i, '');
    name = name.split(' ').filter(word => !slug(word).startsWith(start) || slug(word).length > town.length + 4).join(' ');
  }
  name = name.replace(/^[\s,-]+|[\s,-]+$/g, '').replace(/\s+/g, ' ');
  return /^(\p{Lu}\p{Ll}{0,2}|[IVX]+\.?)$/u.test(name) ? '' : name; // Pod Chodovem, Jiříkovice VIII
}

// The name of a spot that fits and a penalty for what is missing in it.
function fit(name, bare, length, isInside) {
  if (!name) return null;
  const words = name.split(/[\s-]+/);
  const whole = [name, bare].find(n => n && slug(n).length <= length);
  if (whole) return [whole, 1];
  if (/ [IVX]+$/.test(name)) return null; // Strejčkův VIII
  if (isInside && /^\p{L}{4,}(?: \p{Lu}\S*){2,}$/u.test(name)) return [words[0], 1.5]; // Letiště Václava Havla
  // "Dětská nemocnice" to "DetskaNemoc", "Vila Tugendhat" to "Tugendhat". Of
  // more words only a proper name at the end makes sense, "Kostel svatého Jiljí".
  const start = cut(slug(name), length);
  if (start.length > slug(words.slice(0, -1).join(' ')).length) return [start, 2];
  const end = words.length === 2 ? words[1] : name.match(/(?:^\S+|\s\p{Ll}\S*) (\p{Lu}\S*(?: \p{Lu}\S*)*)$/u)?.[1];
  if (end?.length > 3 && slug(end).length <= length) return [end, 3];
  return words.length < 3 && start.length > 3 ? [start, 4] : null;
}

// "Chodovská tvrz" to "ChodovskaTvrz", hyphens are only between the levels.
// "PilsPub" stays as it is and codes like A1B2 in capitals. Short words do only at the end, "NamOSN" but
// "OcLetnany", otherwise it would be hard to see where the next word starts.
function slug(text) {
  return text
    .replace(/[ßøØłŁđĐæÆ]/g, c => LETTERS[c])
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word, i, words) => /\d/.test(word) || /^[A-Z]{1,3}$/.test(word) && i === words.length - 1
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
  const tail = levels(suffix) && `-${levels(suffix)}`;
  return head + cut(slug(place), MAX_BYTES - head.length - tail.length) + tail;
}

// Drops the last word when less than four letters of it would be left.
function cut(text, length) {
  if (text.length <= length) return text;
  return text.slice(0, Math.max(0, length)).replace(/(?!^)[A-Z][a-z]{0,2}$/, '');
}

// Accepts "49.08, 16.64" as well as "49.08N, 16.64E" from Mapy.com.
function parsePosition(text) {
  const m = text.match(/^\s*(-?\d+(?:\.\d+)?)°?\s*([NS]?)[,;\s]+(-?\d+(?:\.\d+)?)°?\s*([EW]?)\s*$/i);
  if (!m) return null;
  const lat = m[1] * (/s/i.test(m[2]) ? -1 : 1);
  const lon = m[3] * (/w/i.test(m[4]) ? -1 : 1);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

if (typeof module !== 'undefined') module.exports = { applyRules, findArea, isoArea, joinAddress, suggestNames, slug, label, nodeName, parsePosition };
