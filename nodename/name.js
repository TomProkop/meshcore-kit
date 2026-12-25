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

// "náměstí Svobody" to "Nam Svobody", "Pivovar Vyškov, a.s." to "Pivovar Vyškov"
const shortSpot = name => name.replace(/^n[áa]m(ěst[íi]|estie) /i, 'Nám ').replace(/,? (a\. ?s\.|s\. ?r\. ?o\.|GmbH)$/, '');

// Names from the best one, take the first that is free. Repeaters on top of
// a hill go by the hill, in a village by the village, in a town by the nearest
// square, station, factory or stop. Quarters and the town itself come after
// them, there will be more repeaters in those. Reserved are bytes for "-Room".
function suggestNames(address, area, landmarks = [], reserved = 0) {
  const onHill = landmarks
    .filter(l => l.type === 'peak' && l.distance <= (l.below === undefined ? 100 : 300) && !(l.below > 20))
    .map(l => ({ place: l.name, suffix: '', from: l }));
  const { city, town, municipality, village, hamlet, quarter, suburb, borough, neighbourhood, road } = address;
  const home = city ?? village ?? hamlet ?? town ?? municipality ?? '';
  const wider = [town, municipality].find(w => w && w !== home);

  // "Praha-Kbely" and "Plzeň 5-Křimice" repeat the city, "Praha 9" says little.
  const clean = names => names.filter(Boolean)
    .map(n => n.replace(/^Katastralgemeinde /, ''))
    .map(n => n.startsWith(home) ? n.slice(home.length).replace(/^( \d+)?(-|, ?)/, '') : n)
    .filter(n => n && !/[\d,]/.test(n));
  const parts = clean([quarter, suburb, city && village, borough, neighbourhood]);
  const street = clean([/\p{L}{4}/u.test(road ?? '') && road]);

  const small = !city && home === (village ?? hamlet);
  const space = MAX_BYTES - `CZ-${area?.code}-`.length - reserved;
  const join = (place, detail) => {
    if (slug(detail).includes(slug(place))) return { place: detail, suffix: '' };
    const short = [place, small ? place : initials(place)].find(p => slug(`${p} ${detail}`).length <= space);
    if (short) return { place: short, suffix: detail };
    return !street.includes(detail) && slug(detail).length <= space ? { place: detail, suffix: '' } : [];
  };

  // Prague and Vienna are areas of their own, no need to repeat them.
  const isArea = home === area?.name;
  const place = isArea ? parts.shift() ?? home : shortTown(home);
  const plain = { place, suffix: '' };
  const details = [...parts, ...street].flatMap(detail => join(place, detail));
  const spots = landmarks.filter(l => l.type !== 'peak' && l.distance <= 500).flatMap(l => {
    const [spot] = clean([shortSpot(l.name)]);
    if (!spot) return [];
    const name = isArea && slug(spot).length <= space ? { place: spot, suffix: '' } : join(place, spot);
    return [name].flat().map(n => ({ ...n, from: l }));
  });
  // "Brno-Ceska" says more than "Nam-Svobody", every town has one.
  const hasTown = n => n.suffix || slug(n.place).includes(slug(place));
  const withTown = [...spots, ...details].filter(hasTown);
  const alone = [...spots, ...details].filter(n => !hasTown(n));
  const text = n => slug(`${n.place} ${n.suffix}`);
  const inWider = wider ? [join(shortTown(wider), place)].flat() : [];
  const names = isArea ? [...onHill, ...spots, plain, ...details]
    : city ? [...onHill, ...withTown, ...alone, plain]
    : [...onHill, ...(small ? inWider : withTown), plain, ...(small ? withTown : []), ...alone.filter(n => !n.from)];
  return names.filter((n, i) => text(n) && names.findIndex(other => text(other) === text(n)) === i);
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
