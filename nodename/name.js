// A 32-byte advert minus flags and position.
const MAX_BYTES = 23;

// Letters that Unicode does not decompose into a base letter and an accent.
const LETTERS = { ß: 'ss', ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', æ: 'ae', Æ: 'Ae' };

// Finds the first key that OpenStreetMap mentions in the address.
// An ISO code comes right after the name it belongs to, a postcode is for Vienna.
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

// "Žďár" says enough inside one area, no need for "Žďár nad Sázavou".
function shortTown(town) {
  return town.split(/ (?=\p{Ll})/u)[0];
}

// Names from the best one, take the first that is free. On top of a hill or on
// a lake it goes by that. In a village by the village, in a town by the most
// interesting place around. Quarters come after them, there will be more
// repeaters in those, and streets last, nobody knows where they are.
// Reserved are bytes for "-Room", short are words the country abbreviates.
function suggestNames(address, area, landmarks = [], { reserved = 0, short = {} } = {}) {
  const { city, town, municipality, village, hamlet, quarter, suburb, borough, neighbourhood, road } = address;
  const home = city ?? village ?? hamlet ?? town ?? municipality ?? '';
  const wider = [town, municipality].find(w => w && w !== home);
  const small = !city && home === (village ?? hamlet);
  const space = MAX_BYTES - `CZ-${area?.code}-`.length - reserved;

  // "Praha-Kbely" and "Plzeň 5-Křimice" repeat the city, "Praha 9" says little.
  const clean = names => names.filter(n => /\p{L}{4}/u.test(n ?? ''))
    .map(n => n.replace(/^Katastralgemeinde /, ''))
    .map(n => n.startsWith(home) ? n.slice(home.length).replace(/^( \d+)?(-|, ?)/, '') : n)
    .filter(n => n && !/[\d,]/.test(n));
  const parts = clean([quarter, suburb, city && village, borough, neighbourhood]);

  // Prague and Vienna are areas of their own, no need to repeat them.
  const isArea = home === area?.name;
  const place = isArea ? parts.shift() ?? home : shortTown(home);
  const plain = { place, suffix: '' };
  const fits = name => slug(name).length <= space;
  const withTown = detail => {
    if (slug(detail).includes(slug(place))) return fits(detail) ? { place: detail, suffix: '' } : null;
    const town = [place, small ? place : initials(place)].find(p => fits(`${p} ${detail}`));
    return town ? { place: town, suffix: detail } : null;
  };
  const alone = detail => fits(detail) ? { place: detail, suffix: '' } : null;

  // "Brno-Ceska" says more than "Nam-Svobody", every town has one.
  const nameSpot = spot => {
    const names = clean([spot.name, ...spot.aliases ?? []].map(name => shorten(name, short)));
    for (const name of names) {
      const cost = spot.distance * spot.weight * (spot.street ? 1.5 : 1);
      if (isArea) return fits(name) ? { ...alone(name), from: spot, cost } : [];
      if (small && spot.own && fits(name)) return { ...alone(name), from: spot, cost };
      if (withTown(name)) return { ...withTown(name), from: spot, cost };
      if (alone(name) && (city || spot.own)) return { ...alone(name), from: spot, cost: spot.own ? cost : cost * 2 };
    }
    return [];
  };
  const spots = landmarks.filter(l => l.type !== 'peak').flatMap(nameSpot).sort((a, b) => a.cost - b.cost);
  const isDull = n => n.from.type === 'stop' && n.from.street;
  const onWater = n => n.from.type === 'water' && n.from.distance === 0;
  const onHill = landmarks
    .filter(l => l.type === 'peak' && l.distance <= (l.below === undefined ? 100 : 300) && !(l.below > 20))
    .map(l => ({ place: l.name.split(' / ')[0], suffix: '', from: l })); // Široký vrch / Płoniec

  const best = [...onHill, ...spots.filter(onWater)];
  const good = spots.filter(n => !isDull(n));
  const quarters = parts.map(part => withTown(part) ?? (city ? alone(part) : null));
  const streets = [...spots.filter(isDull), ...clean([road]).map(withTown)];
  const names = isArea ? [...best, ...good, plain, ...quarters, ...streets]
    : city ? [...best, ...good, ...quarters, ...streets, plain]
    : small ? [...best, wider && alone(`${shortTown(wider)} ${place}`), plain, ...good, ...quarters, ...streets]
    : [...best, ...good, ...quarters, plain, ...streets];
  const text = n => slug(`${n.place} ${n.suffix}`);
  return names.filter(n => n && text(n)).filter((n, i, all) => all.findIndex(other => text(other) === text(n)) === i);
}

// "náměstí Svobody" to "Nám Svobody", "Pivovar Vyškov, a.s." to "Pivovar Vyškov"
function shorten(name = '', short) {
  for (const word in short) {
    if (short[word] && name.split(/, ?/).pop().length === word.length) continue; // only "náměstí"
    name = name.replace(new RegExp(`(^|\\s)${word}(?=\\s|$)`, 'i'), `$1${short[word]}`);
  }
  return name.replace(/,? (a\. ?s\.|(spol\. )?s\. ?r\. ?o\.|GmbH)$/, '').trim();
}

// Hradec Králové is HK to everybody there.
function initials(town) {
  const words = slug(town).split('-');
  return words.length > 1 ? words.map(word => word[0]).join('') : town;
}

// ASCII words with a capital letter. Codes such as VUT or A1B2 stay in capitals.
function slug(text) {
  return text
    .replace(/[ßøØłŁđĐæÆ]/g, c => LETTERS[c])
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map(word => /\d|^[A-Z]{1,3}$/.test(word) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join('-');
}

function nodeName({ country, area, place, suffix = '' }) {
  const head = `${country}-${area}-`.toUpperCase();
  const tail = slug(suffix) && `-${slug(suffix)}`;
  return head + cut(slug(place), MAX_BYTES - head.length - tail.length) + tail;
}

// Drops the last word when less than four letters of it would be left.
function cut(text, length) {
  if (text.length <= length) return text;
  return text.slice(0, Math.max(0, length)).replace(/-[^-]{0,3}$/, '');
}

// Accepts "49.08, 16.64" as well as "49.08N, 16.64E" from Mapy.com.
function parsePosition(text) {
  const m = text.match(/^\s*(-?\d+(?:\.\d+)?)°?\s*([NS]?)[,;\s]+(-?\d+(?:\.\d+)?)°?\s*([EW]?)\s*$/i);
  if (!m) return null;
  const lat = m[1] * (/s/i.test(m[2]) ? -1 : 1);
  const lon = m[3] * (/w/i.test(m[4]) ? -1 : 1);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

if (typeof module !== 'undefined') module.exports = { findArea, isoArea, suggestNames, slug, nodeName, parsePosition };
