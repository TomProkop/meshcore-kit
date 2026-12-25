// A 32-byte advert minus flags and position.
const MAX_BYTES = 23;

// ISO 3166-2 numbers Czech regions, the network uses letters: https://meshcore.cz/reference:regiony
const CZ_AREAS = {
  10: 'PHA', 20: 'STC', 31: 'JHC', 32: 'PLZ', 41: 'KVK', 42: 'ULK', 51: 'LBK',
  52: 'HKK', 53: 'PAK', 63: 'VYS', 64: 'JMK', 71: 'OLK', 72: 'ZLK', 80: 'MSK',
};

// Letters that Unicode does not decompose into a base letter and an accent.
const LETTERS = { ß: 'ss', ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', æ: 'ae', Æ: 'Ae' };

function areaFromIso(code) {
  const [country, area = ''] = code.split('-');
  if (country === 'CZ') return CZ_AREAS[area] ?? '';
  return /\d/.test(area) ? '' : area;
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

if (typeof module !== 'undefined') module.exports = { areaFromIso, slug, nodeName, parsePosition };
