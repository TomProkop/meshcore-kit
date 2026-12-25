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

// If the area code already stands for the town, offer a part of the town instead.
function suggestPlace(address, areas) {
  const town = address.village ?? address.town ?? address.city ?? address.municipality ?? '';
  if (!areas.some(a => a.name.includes(town))) return town;
  const parts = [address.quarter, address.borough, address.suburb, address.neighbourhood];
  return parts.find(p => p && !p.includes(town)) ?? '';
}

function slug(text) {
  return text
    .replace(/[ßøØłŁđĐæÆ]/g, c => LETTERS[c])
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function nodeName({ country, area, place, key = '' }) {
  const head = `${country}-${area}-`.toUpperCase();
  const tail = key && `-${key.slice(0, 4).toUpperCase()}`;
  const room = MAX_BYTES - head.length - tail.length;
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

if (typeof module !== 'undefined') module.exports = { findArea, suggestPlace, slug, nodeName, parsePosition };
