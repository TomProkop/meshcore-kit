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

// Names from the best one. "Short" are words that the country abbreviates and
// "namesakes" say how many other places in the area have the same name.
function suggestNames(address, area, landmarks = [], { short = {}, stations = {}, namesakes = {} } = {}) {
  const { city, town, municipality, district, county, village, hamlet, quarter, suburb, borough, neighbourhood, road } = address;
  const home = city ?? village ?? hamlet ?? town ?? municipality ?? '';
  const wider = [town, municipality].find(w => w && w !== home);
  const small = !city && home === (village ?? hamlet);
  const space = MAX_BYTES - `CZ-${area?.code}-`.length;

  // "Praha-Kbely" and "Plzeň 5-Křimice" repeat the city, "Praha 9" says little.
  const clean = names => names.filter(n => /\p{L}{4}/u.test(n ?? ''))
    .map(n => n.replace(/^Katastralgemeinde /, ''))
    .map(n => {
      const rest = n.startsWith(home) && n.slice(home.length).match(/^(?: \d+)?(?:-|, ?|$)(.*)/);
      return rest ? rest[1] : n;
    })
    .filter(n => n && !/[\d,]/.test(n))
    .map(n => n.replaceAll('-', ' '));
  const parts = clean([quarter, suburb, city && village, borough, neighbourhood]);

  // Prague and Vienna are areas of their own, no need to repeat them.
  const isArea = home === area?.name;
  const place = isArea ? parts.shift() ?? home : shortTown(home);
  const plain = { place, suffix: '', osm: isArea ? undefined : home };
  const fits = (place, suffix = '') => label({ place, suffix }).length <= space;
  const withTown = detail => {
    if (slug(detail).includes(slug(place))) return fits(detail) ? { place: detail, suffix: '' } : null;
    const town = [place, small ? place : initials(place)].find(p => fits(p, detail));
    return town ? { place: town, suffix: detail } : null;
  };
  const alone = detail => fits(detail) ? { place: detail, suffix: '' } : null;

  // "Brno-NamSvobody" says more than "NamSvobody", every town has one. When it
  // does not fit, "Plzen-Republiky" or "Brno-DetskaNem" does.
  // The station of a town has only the name of the town, "Žďár nad Sázavou" is
  // "Zdar-Nadrazi" and "Ostrava-Svinov" is "NadraziSvinov".
  const nameStation = ({ subway }, osm) => {
    const word = subway ? stations.subway : stations.train ?? 'Station';
    const name = shorten(osm, short);
    const rest = name.startsWith(home) ? name.slice(home.length).replace(/^[\s,-]+/, '') : name;
    if (!word || rest.includes(word)) return rest;
    if (/^\p{Ll}{1,3} /u.test(rest)) return word; // Vyškov na Moravě
    const full = `${word} ${rest}`.trim();
    return /^\p{Ll}/u.test(rest) || !fits(full) && rest ? osm : full;
  };
  const nameSpot = spot => {
    return [spot.name, ...spot.aliases ?? []].flatMap((osm, i) => {
      // A town has one Kaufland, a city more of them.
      const cost = (spot.distance + 50) * spot.weight * (spot.chain && city ? 3 : 1) * (i ? 1.5 : 1);
      let [name] = clean([spot.type === 'station' ? nameStation(spot, osm) : shorten(osm, short)]);
      if (!name) return [];
      if (!fits(name) && (spot.own || name.split(' ').length < 4)) name = abbreviate(name, [home, quarter, suburb]);
      const [bare] = clean([shorten(osm, short, true)]);
      const full = isArea || small && spot.own ? null
        : withTown(name) ?? (spot.own || !bare || spot.type === 'station' ? null : withTown(bare)) ?? (small || name !== osm && spot.type !== 'station' ? null : withTown(clip(name)));
      if (full) return { ...full, from: spot, cost };
      if (!fits(name) || !(isArea || city || spot.own || spot.type === 'locality')) return [];
      const noTown = !isArea && !small;
      return { place: name, suffix: '', from: spot, osm, noTown, cost: noTown ? cost * 1.5 : cost, minor: noTown && !spot.own && !['square', 'station'].includes(spot.type) };
    });
  };
  const all = landmarks.filter(l => l.weight).flatMap(nameSpot).sort((a, b) => a.cost - b.cost);
  const spots = all.filter(n => !n.from.far);
  const isStop = n => n.from.type === 'stop';
  const isInside = ({ from }) => from.distance === 0 && (from.type === 'water' || from.own && from.size > 200);
  const onHill = landmarks
    .filter(l => l.type === 'peak' && l.distance <= (l.below === undefined ? 100 : 300) && !(l.below > 20))
    .map(l => ({ place: l.name.split(' / ')[0], suffix: '', from: l, osm: l.name })); // Široký vrch / Płoniec

  const inWider = wider && fits(shortTown(wider), place) ? { place: shortTown(wider), suffix: place } : null;
  // Out in the fields the village says little.
  const isOutside = small && landmarks.length > 0 && !landmarks.some(l => l.name === home && l.type !== 'peak' && !l.far);
  const best = [...onHill, ...spots.filter(isInside)];
  const good = [...spots.filter(n => !isStop(n) && !n.minor), ...spots.filter(n => isStop(n) && !n.minor && !n.from.street)];
  const minor = spots.filter(n => n.minor && !n.from.street);
  const quarters = parts.map(part => withTown(part) ?? (city ? alone(part) : null));
  const streets = [...spots.filter(n => isStop(n) && n.from.street), ...clean([road]).map(withTown)];

  // Bus stops come after the other spots. There will be more repeaters in the
  // quarter one day, so it comes after both, then places
  // that say little without the town. Streets are last, only locals know them.
  let names;
  if (isArea) names = [...best, ...good, plain, ...quarters, ...minor, ...streets];
  else if (city) names = [...best, ...good, ...quarters, ...minor, ...streets, plain];
  else if (isOutside) names = [...best, ...good, inWider, ...quarters, plain, ...minor, ...streets];
  else if (small) names = [...best, inWider, plain, ...good, ...quarters, ...minor, ...streets];
  else names = [...best, ...good, ...quarters, plain, ...minor, ...streets];
  names.push(...all.filter(n => n.from.far));

  // A name that repeats in the area gets the town or district in front. If that
  // does not fit, it goes behind those that lead to one place.
  const count = n => namesakes[n.osm] ?? 0;
  const region = (district ?? county ?? '').replace(/^(okres|Landkreis|Kreis) /, '');
  const clear = names.filter(n => n && label(n)).map(n => {
    if (!count(n)) return n;
    const front = n.osm !== home ? place : inWider ? '' : shortTown(region);
    const isNew = front && !slug(n.place).includes(slug(front));
    const fitting = isNew && [front, initials(front)].find(f => fits(f, n.place));
    return fitting ? { ...n, place: fitting, suffix: n.place, osm: undefined } : { ...n, namesakes: count(n) };
  });
  return [...clear.filter(n => !n.namesakes), ...clear.filter(n => n.namesakes)]
    .filter((n, i, all) => all.findIndex(other => label(other) === label(n)) === i);
}

// "náměstí Svobody" to "Nám Svobody", "Pivovar Vyškov, a.s." to "Pivovar Vyškov"
function shorten(name, short, drop = false) {
  for (const word in short) {
    if (short[word] && !short[word].includes(' ') && name.split(/, ?/).pop().length === word.length) continue; // only "náměstí"
    name = name.replace(new RegExp(`(^|\\s)${word}(?=\\s|$)`, 'i'), drop ? '' : `$1${short[word]}`);
  }
  return name.replace(/,? (a\. ?s\.|(spol\. )?s\. ?r\. ?o\.|GmbH)$/, '').trim();
}

// "Jaderná elektrárna Dukovany" is too long, "JE Dukovany" is what people say.
function abbreviate(name, towns) {
  const town = towns.find(t => t && name.endsWith(` ${t}`));
  return town ? `${initials(name.slice(0, -town.length).trim())} ${town}` : name;
}

// "Dětská nemocnice" to "Dětská nem", "Vozovna Husovice" to "Voz Husovice".
// One common word gets shorter, up to the consonants after the first vowel.
function clip(name) {
  const words = name.split(/\s+/);
  const isProper = word => /^\p{Lu}/u.test(word);
  const common = words.slice(1).some(isProper) ? 0 : words.length - 1;
  if (words.length < 2 || words[common].length < 6) return name;
  words[common] = words[common].match(/^.{2,}?[^aeiouyáéěíóúůýäöü](?=[aeiouyáéěíóúůýäöü]|$)/iu)?.[0] ?? words[common];
  return words.join(' ');
}

// Hradec Králové is HK to everybody there.
function initials(town) {
  const words = town.split(/[^\p{L}]+/u);
  return words.length > 1 ? words.map(word => slug(word)[0]).join('') : town;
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
      : /[a-z][A-Z]/.test(word) ? word[0].toUpperCase() + word.slice(1)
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

if (typeof module !== 'undefined') module.exports = { findArea, isoArea, suggestNames, slug, label, nodeName, parsePosition };
