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
  const name = /^[A-Z]{2}-/.test(key) ? values[values.indexOf(key) - 1] : key;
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

// Where the area is the town itself, as in Prague or Vienna, a part of it says more.
function suggestPlace(address, area) {
  const town = address.village ?? address.town ?? address.city ?? address.municipality ?? '';
  if (town && town !== area?.name) return shortTown(town);
  const parts = [address.quarter, address.borough, address.suburb, address.neighbourhood];
  return parts.find(p => p && !p.includes(town)) ?? town;
}

function slug(text) {
  return text
    .replace(/[ßøØłŁđĐæÆ]/g, c => LETTERS[c])
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function nodeName({ country, area, place, suffix = '' }) {
  const head = `${country}-${area}-`.toUpperCase();
  const tail = slug(suffix) && `-${slug(suffix)}`;
  const room = Math.max(0, MAX_BYTES - head.length - tail.length);
  return head + slug(place).slice(0, room).replace(/-$/, '') + tail;
}

// Accepts "49.08, 16.64" as well as "49.08N, 16.64E" from Mapy.com.
function parsePosition(text) {
  const m = text.match(/(-?\d+(?:\.\d+)?)°?\s*([NS]?)[,;\s]+(-?\d+(?:\.\d+)?)°?\s*([EW]?)/i);
  if (!m) return null;
  const lat = m[1] * (/s/i.test(m[2]) ? -1 : 1);
  const lon = m[3] * (/w/i.test(m[4]) ? -1 : 1);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

if (typeof module !== 'undefined') module.exports = { findArea, isoArea, suggestPlace, slug, nodeName, parsePosition };
