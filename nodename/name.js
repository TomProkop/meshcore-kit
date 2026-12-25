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

  // Prague and Vienna are areas of their own, the quarter takes the place of the
  // town there. In Vienna the area is a district already.
  const isArea = home === area?.name || new RegExp(`^okres ${home} [IVX]+$`).test(area?.name);
  const isDistrict = isArea && /\d/.test(area.code);
  const [quarterName] = clean([suburb, quarter, city && village, borough]); // Mitte, not Spandauer Vorstadt
  const place = isArea ? quarterName ?? home : shortTown(home);
  const front = isDistrict ? '' : shortPlace(place, small);
  const plain = { place, suffix: '', osm: isArea ? undefined : home };
  const space = MAX_BYTES - `CZ-${area?.code}-`.length;
  const left = space - (front ? slug(front).length + 1 : 0);
  const fits = (place, suffix = '') => label({ place, suffix }).length <= space;

  // The town is always there, "Brno-Tugendhat" says more than "VilaTugendhat".
  const withTown = (detail, bare, inside) => {
    const rest = dropTown(detail, home, place);
    if (!rest) return null;
    const options = [
      [rest, 1],
      [bare && dropTown(bare, home, place), 1],
      [clip(rest), 1.5],
      [inside && rest.match(/^\p{L}{4,}(?=(?: \p{Lu}\S*){2,}$)/u)?.[0], 1.5], // Letiště Václava Havla
      ...squeeze(rest, left),
      [rest !== detail && !/ \p{Lu}/u.test(rest) && initials(rest), 3], // JE
    ];
    if (/ [IVX]+$/.test(rest)) options.length = 2; // a shortened "Strejčkův VIII" says nothing
    const [name, penalty] = options.find(([n]) => n && slug(n).length <= left) ?? [];
    return name ? { ...front ? { place: front, suffix: name } : { place: name, suffix: '' }, penalty } : null;
  };
  // The station of a town has only the name of the town, "Žďár nad Sázavou" is
  // "Zdar-Nadrazi" and "Praha-Vysočany" is "Vysocany-Nadrazi".
  const nameStation = ({ subway }, osm) => {
    const word = subway ? stations.subway : stations.train ?? 'Station';
    const name = shorten(osm, short);
    const rest = dropTown(name.startsWith(home) ? name.slice(home.length).replace(/^[\s,-]+/, '') : name, home, place);
    if (!word || rest.includes(word)) return rest;
    if (!rest || /^\p{Ll}{1,3} /u.test(rest)) return word; // Vyškov na Moravě
    const full = `${word} ${rest}`;
    return slug(full).length <= left ? full : rest;
  };
  const inWater = landmarks.filter(l => l.type === 'water' && l.weight && l.distance === 0);
  const isInside = spot => spot.distance === 0 && spot.own && spot.size > 200;
  const nameSpot = spot => [spot.name, ...spot.aliases ?? []].flatMap((osm, i) => {
    const isStation = spot.type === 'station';
    const [name] = clean([isStation ? nameStation(spot, osm) : shorten(osm, short)]);
    const [bare] = spot.own || isStation ? [] : clean([shorten(osm, short, true)]);
    const full = name && withTown(name, bare, isInside(spot));
    if (!full) return [];
    // A town has one Kaufland, a city more of them.
    const cost = (spot.distance + 50) * spot.weight * (spot.chain && city ? 3 : 1) * (i ? 1.5 : 1) * full.penalty;
    return { ...full, from: spot, cost };
  });
  const all = landmarks.filter(l => l.weight && (city || !inWater.includes(l))).flatMap(nameSpot).sort((a, b) => a.cost - b.cost);
  const spots = all.filter(n => !n.from.far);
  const isStop = n => n.from.type === 'stop';
  // Hills and lakes out of cities are as good as a town, "HarusuvKopec".
  const alone = l => {
    const name = shorten(l.name.split(' / ')[0], short); // Široký vrch / Płoniec
    if (city) return withTown(name);
    return [name, abbreviate(name, [home, place])].filter(n => fits(n)).map(place => ({ place, suffix: '', osm: l.name }))[0];
  };
  const onHill = landmarks.filter(l => l.type === 'peak' && l.distance <= (l.below === undefined ? 100 : 300) && !(l.below > 20));

  const inWider = wider && fits(shortTown(wider), place) ? { place: shortTown(wider), suffix: place } : null;
  // Out in the fields the village says little.
  const isOutside = small && landmarks.length > 0 && !landmarks.some(l => l.name === home && l.type !== 'peak' && !l.far);
  const best = [
    ...[...onHill, ...inWater].flatMap(l => { const name = alone(l); return name ? { ...name, from: l } : []; }),
    ...spots.filter(n => isInside(n.from)),
  ];
  const good = [...spots.filter(n => !isStop(n)), ...spots.filter(n => isStop(n) && !n.from.street)];
  const quarters = parts.filter(part => part !== place).map(part => withTown(part));
  const streets = [...spots.filter(n => isStop(n) && n.from.street), ...clean([road]).map(road => withTown(road))];

  // Bus stops come after the other spots. There will be more repeaters in the
  // quarter one day, so it comes after both. Streets are last, only locals know them.
  let names;
  if (city) names = [...best, ...good, ...quarters, ...streets, plain];
  else if (isOutside) names = [...best, ...good, inWider, ...quarters, plain, ...streets];
  else if (small) names = [...best, inWider, plain, ...good, ...quarters, ...streets];
  else names = [...best, ...good, ...quarters, plain, ...streets];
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

// A long town is always shortened in the same way, "HK" and "Pardubic", so that
// at least seven characters are left for the place. Nobody knows the initials
// of a village, Nový Hrozenkov is "NovHroz".
function shortPlace(town, isVillage) {
  if (slug(town).length <= 8) return town;
  const words = town.split(/[\s-]+/);
  if (words.length === 1) return stem(town, 8);
  return isVillage ? words.map(word => stem(word, 4)).join(' ') : initials(town);
}

// The first letters of a word that end with a consonant, "Pardubic" of Pardubice.
function stem(word, length) {
  return slug(word).slice(0, length).replace(/[aeiouy]+$/i, '');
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

// The last resort, with a penalty: "Velké Nám" to "Velk Nám", "Vila Tugendhat" to
// "Tugendhat" and "Holešovice" to "Holesov". Of more words only a proper name at
// the end makes sense, "Kostel svatého Jiljí" to "Jiljí".
function squeeze(name, length) {
  const words = name.split(/[\s-]+/);
  if (words.length === 1) return stem(name, length).length > 4 ? [[stem(name, length), 3]] : [];
  const start = words.length === 2 ? stem(words[0], length - slug(words[1]).length) : '';
  const tail = words.length === 2 ? words[1] : name.match(/(?:^\S+|\s\p{Ll}\S*) (\p{Lu}\S*(?: \p{Lu}\S*)*)$/u)?.[1];
  return [
    start.length > 2 && [`${start} ${words[1]}`, start.length > 3 ? 1.5 : 3],
    tail?.length > 3 && [tail, 3],
  ].filter(Boolean);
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
