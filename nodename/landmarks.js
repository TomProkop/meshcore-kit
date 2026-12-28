// Hills and places worth a name around a position. They come from
// OpenStreetMap, heights from the public Terrain Tiles on AWS.

const OVERPASS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const TERRAIN = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

// Any named area or point can give a name, whatever it is. What matters is how
// many people know it, see readLandmarks. Kinds only move it up or down.
const KINDS = {
  peak: { weight: .5, tags: { natural: ['peak', 'volcano'] } },
  water: { tags: { natural: ['water'], waterway: ['dam'] } },
  rock: { weight: .5, tags: { natural: ['rock', 'cliff', 'cave_entrance'] } },
  castle: { weight: .5, tags: { historic: ['castle', 'fort', 'ruins', 'city_gate'] } },
  view: { weight: .5, tags: { tourism: ['viewpoint'], 'tower:type': ['observation'] } },
  tower: { weight: .5, tags: { man_made: ['tower', 'water_tower', 'communications_tower', 'mast', 'chimney', 'silo', 'lighthouse', 'observatory', 'windmill'] } },
  service: { weight: .5, tags: { amenity: ['fire_station'], man_made: ['water_works'] } },
  square: { weight: .5, tags: { place: ['square'] } },
  artwork: { weight: 6, tags: { tourism: ['artwork'], historic: ['memorial'] } },
  school: { weight: 2, tags: { amenity: ['school'] } },
  kindergarten: { weight: 4, tags: { amenity: ['kindergarten'] } },
  station: { weight: .5, tags: { railway: ['station', 'halt'] } },
  airport: { weight: .5, tags: { aeroway: ['aerodrome'] } },
  stop: { weight: 2, tags: { highway: ['bus_stop'], railway: ['tram_stop'] } },
};

// Real names, but nobody wants them on a repeater.
const UNWANTED = /hitler/i;

// How many people know a thing, less is better.
const KNOWN = { article: 1, stop: 1, wikidata: 1.5, public: 2, other: 3, business: 4, company: 8 };
// Restaurants and guest houses come and go.
const BUSINESS = /^(restaurant|cafe|pub|bar|fast_food|hotel|motel|hostel|guest_house|apartment)$/;

// Places where people go, unlike a warehouse or an office.
const PUBLIC = ['amenity', 'shop', 'leisure', 'tourism', 'historic', 'railway', 'aeroway', 'natural', 'place'];

const RADIUS = 600;
const TOWN_RADIUS = 2000; // to know if the school is the only one in the town
const SETTLEMENT = /^(city|town|village|suburb|quarter)$/;

// "Kinds" are tags of things that say enough even without a name, "man_made=mast".
function landmarkQuery({ lat, lon }, kinds = []) {
  const near = metres => `(around:${metres},${lat},${lon})`;
  const around = metres => `${near(metres)}[name]`;
  const tags = {};
  for (const [key, value] of kinds.map(kind => kind.split('='))) (tags[key] ??= []).push(value);
  const notable = '(length() > 300 || is_tag("wikidata") || is_tag("shop") && length() > 200)';
  return `[out:json][timeout:8];is_in(${lat},${lon})->.here;(
    way(pivot.here)[name][!highway];
    rel(pivot.here)[name][type=multipolygon];
  )->.inside;.inside out ids;
  area.here[boundary=administrative][admin_level=8]->.town;
  node(area.town)${near(1000)}[place];out ids;(
    .inside;
    rel(pivot.here)[name][boundary=administrative][admin_level~"^([789]|1[0-9])$"];
    rel(pivot.here)[name][boundary=cadastral];
    way${around(RADIUS)}[!highway](if: is_closed() && ${notable});
    rel${around(RADIUS)}[type=multipolygon](if: ${notable});
    way${around(RADIUS)}[place=square];
    way${around(RADIUS)}[~"^(waterway|highway)$"~"^(dam|raceway)$"];
    nwr${around(RADIUS)}[~"^(tourism|historic)$"~"^(viewpoint|castle|fort|ruins|alpine_hut)$"];
    node${near(5000)}[natural~"^(peak|volcano)$"][~"^name"~"."];
    node${around(1000)}[place];
    node${around(4000)}[place~"^(city|town|village)$"];
    node${around(RADIUS)}[natural][natural!=tree];
    node${around(RADIUS)}[wikidata][!highway][!public_transport];
    node${around(RADIUS)}[railway~"^(station|halt)$"];
    node${around(RADIUS)}[highway=bus_stop];
    node${around(RADIUS)}[railway=tram_stop];
    way${around(300)}[highway];
    ${Object.entries(tags).map(([key, values]) => `nwr${near(TOWN_RADIUS)}["${key}"~"^(${values.join('|')})$"];`).join('\n    ')}
  );out tags bb;`;
}

function metresBetween(a, b) {
  const north = b.lat - a.lat;
  const east = (b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180);
  return Math.round(Math.hypot(north, east) * 111320);
}

// Distance to the nearest edge of an area, its middle and its size.
function measure({ bounds, lat, lon }, position) {
  if (!bounds) return { lat, lon, size: 0, distance: metresBetween(position, { lat, lon }) };
  const { minlat, minlon, maxlat, maxlon } = bounds;
  const middle = { lat: (minlat + maxlat) / 2, lon: (minlon + maxlon) / 2 };
  const edge = {
    lat: Math.min(Math.max(position.lat, minlat), maxlat),
    lon: Math.min(Math.max(position.lon, minlon), maxlon),
  };
  // Bounds of a crooked area can reach the position when the area does not.
  const least = Math.min(metresBetween(position, middle), RADIUS) / 2;
  return {
    ...middle,
    size: metresBetween({ lat: minlat, lon: minlon }, { lat: maxlat, lon: maxlon }),
    distance: Math.round(Math.max(metresBetween(position, edge), least)),
  };
}

function sideOf(middle, position) {
  if (metresBetween(middle, position) <= 150) return 'middle';
  const north = position.lat - middle.lat;
  const east = (position.lon - middle.lon) * Math.cos(position.lat * Math.PI / 180);
  if (Math.abs(north) > Math.abs(east)) return north > 0 ? 'north' : 'south';
  return east > 0 ? 'east' : 'west';
}

// A node name has only Latin letters, elsewhere people know the English name.
const isLatin = text => !/[^\P{L}\p{Script=Latin}]/u.test(text);
function inLatin(element) {
  const { tags } = element;
  if (!tags?.name || isLatin(tags.name)) return element;
  const name = [tags['name:en'], tags.int_name].find(other => other && isLatin(other));
  return { ...element, tags: { ...tags, name } };
}

const isPeak = tags => KINDS.peak.tags.natural.includes(tags?.natural);

// A summit on a border is "Śnieżka / Sněžka" in the map or has only the names by language.
function readNames({ tags }) {
  if (!isPeak(tags) || tags.name && !/ [/–-] /.test(tags.name)) return undefined;
  const names = Object.entries(tags).filter(([key, name]) => /^name:[a-z]{2}$/.test(key) && isLatin(name));
  return names.length ? Object.fromEntries(names.map(([key, name]) => [key.slice(5), name])) : undefined;
}

function readLandmarks({ elements: found }, position, kinds = []) {
  const elements = found.map(inLatin).map(element => {
    const names = readNames(element);
    return names ? { ...element, names, tags: { ...element.tags, name: element.tags.name ?? Object.values(names)[0] } } : element;
  });
  const kindOf = tags => kinds.find(kind => tags[kind.split('=')[0]] === kind.split('=')[1]);
  const id = e => `${e.type}/${e.id}`;
  // Without tags come the areas around the node and the villages of its municipality.
  const inside = new Set(elements.filter(e => !e.tags && e.type !== 'node').map(id));
  const members = new Set(elements.filter(e => !e.tags && e.type === 'node').map(id));
  const isStreet = ({ type, tags }) => type === 'way' && tags.highway && tags.highway !== 'raceway' && tags.place !== 'square';
  const named = elements.filter(e => e.tags?.name);
  const nameless = elements.filter(e => e.tags && !e.tags.name && kindOf(e.tags));
  const plain = name => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const stops = named.filter(e => KINDS.stop.tags.highway.includes(e.tags.highway) || KINDS.stop.tags.railway.includes(e.tags.railway)).map(e => plain(e.tags.name));
  return [...named, ...nameless].filter(e => !isStreet(e) && !UNWANTED.test(e.tags.name)).flatMap(element => {
    const { tags } = element;
    const landmark = {
      kind: kindOf(tags),
      name: tags.name,
      names: element.names,
      aliases: [tags.short_name, tags.alt_name, tags.loc_name].filter(names => names && isLatin(names)).flatMap(names => names.split(';')),
      ...measure(element, position),
    };
    const { size, distance } = landmark;
    // "hrad Trosky" with the article "cs:Trosky (hrad)" is known as "Trosky".
    const title = tags.wikipedia?.replace(/^\w+:| \(.*\)$/g, '');
    if (title && (tags.natural || tags.historic || tags.tourism === 'attraction')) landmark.knownAs = tags.name?.endsWith(title) ? title : tags.name;
    landmark.isVisited = tags.tourism === 'attraction' || Boolean(tags.opening_hours || tags.website);
    // Croatian municipalities have level 7, in most countries those are districts.
    if (tags.boundary === 'administrative' && tags.admin_level === '7') return { type: 'district', name: tags.name };
    if (tags.boundary === 'administrative' && tags.admin_level === '8') return { type: 'municipality', name: tags.name };
    // Borders of the quarter, the most detailed ones have the highest level.
    if (/^(administrative|cadastral)$/.test(tags.boundary)) return { type: 'quarter', name: tags.name, level: Number(tags.admin_level ?? 99), isCadastral: tags.boundary === 'cadastral' };
    if (SETTLEMENT.test(tags.place)) return { ...landmark, type: 'settlement', isVillage: tags.place === 'village', side: sideOf(landmark, position), isMember: members.has(id(element)) };

    // A river runs through many towns, its name does not say where.
    const isRiver = /^(river|stream|canal)$/.test(tags.water);
    const type = isPeak(tags) && tags.name ? 'peak' : !isRiver && Object.keys(KINDS).find(kind => kind !== 'peak' &&
      Object.entries(KINDS[kind].tags).some(([key, values]) => values.includes(tags[key])))
      || 'place';
    // A nature park or a military area around half of the district says nothing.
    if (type !== 'water' && size > 10000 || tags.boundary && !tags.leisure || tags.historic === 'district') return [];
    if (landmark.kind && distance > RADIUS) return { ...landmark, type: 'other' };
    if (type !== 'peak' && distance > 1000 || tags.brand && !element.bounds) return [];

    // Stops are named after places that people there know, "Brněnská, Nákupní park".
    const hasStop = type !== 'stop' && tags.name?.length > 3 && stops.some(stop => stop.includes(plain(tags.name)));
    const isPublic = PUBLIC.some(key => tags[key]) || /^(retail|cemetery)$/.test(tags.landuse);
    const isHamlet = /^(neighbourhood|hamlet)$/.test(tags.place);
    const isCompany = !landmark.kind && (tags.landuse === 'industrial' || tags.office || tags.industrial || tags.craft || tags.power);
    const isBusiness = BUSINESS.test(tags.amenity) || BUSINESS.test(tags.tourism) || tags.shop && tags.shop !== 'mall';
    const known = tags.wikipedia ? KNOWN.article
      : hasStop || isHamlet || tags.brand && tags.shop ? KNOWN.stop
      : isCompany ? KNOWN.company
      : isBusiness ? KNOWN.business
      : tags.wikidata ? KNOWN.wikidata
      : isPublic || landmark.kind ? KNOWN.public : KNOWN.other;
    return {
      ...landmark,
      type,
      distance: inside.has(id(element)) ? 0 : distance,
      elevation: parseInt(tags.ele) || null,
      weight: known * (size > 100 || landmark.kind && distance < 30 || /^(station|airport|peak)$/.test(type) || inside.has(id(element)) ? 1 : 1.5) * (KINDS[type]?.weight ?? 1),
      far: distance > (type === 'stop' ? 300 : RADIUS),
      chain: Boolean(tags.brand),
      subway: tags.station === 'subway',
      international: Boolean(tags.iata),
      own: Boolean(tags.wikidata) && !['square', 'station', 'airport'].includes(type),
    };
  }).sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0)); // areas around have none
}

async function heightAt({ lat, lon }) {
  const tiles = 2 ** 12;
  const x = (lon + 180) / 360 * tiles;
  const y = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * tiles;
  const res = await fetch(`${TERRAIN}/12/${Math.floor(x)}/${Math.floor(y)}.png`, { signal: AbortSignal.timeout(4000) });
  const tile = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none' });
  const canvas = new OffscreenCanvas(1, 1).getContext('2d');
  canvas.drawImage(tile, -Math.floor(x % 1 * 256), -Math.floor(y % 1 * 256));
  const [red, green, blue] = canvas.getImageData(0, 0, 1, 1).data;
  return red * 256 + green + blue / 256 - 32768;
}

// How far below the summit the node stands, for hills it could be on.
async function addDepth(landmarks, position) {
  const hills = landmarks.filter(l => l.type === 'peak' && l.distance <= 500);
  if (!hills.length) return;
  try {
    const [here, ...tops] = await Promise.all([position, ...hills].map(heightAt));
    hills.forEach((hill, i) => { hill.below = Math.round(tops[i] - here); });
  } catch (err) {
    console.warn(TERRAIN, err.message);
  }
}

// Public servers refuse when asked too often, so the first one gets another try.
async function overpass(query) {
  const body = new URLSearchParams({ data: query });
  for (const server of [...OVERPASS, OVERPASS[0]]) {
    try {
      const res = await fetch(server, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
      const found = res.ok && await res.json();
      if (found && !found.remark) return found; // an error also comes as a remark
    } catch (err) {
      console.warn(server, err.message);
    }
    await new Promise(done => setTimeout(done, 700));
  }
  return null;
}

async function findLandmarks(position, kinds) {
  const found = await overpass(landmarkQuery(position, kinds));
  if (!found) return null; // the name still works without them
  const landmarks = readLandmarks(found, position, kinds);
  await addDepth(landmarks, position);
  return landmarks;
}

function namesakeQuery(names, area, { lat, lon }) {
  const same = names.map(name => `nwr(area.a)[name=${JSON.stringify(name)}][!highway][!route][!boundary];`);
  return `[out:json][timeout:8];is_in(${lat},${lon})->.here;
    area.here[name=${JSON.stringify(area)}][boundary=administrative]->.a;(
    ${same.join('\n    ')}
  );out tags center;`;
}

// How many other places in the area have the same name. Pieces of one place
// lie close to each other, those of a long reservoir less so.
function countNamesakes({ elements }, places) {
  const counts = {};
  for (const place of places) {
    const spread = place.type === 'water' ? 20000 : 5000;
    const same = elements
      .filter(({ tags }) => tags.name === place.name && (SETTLEMENT.test(tags.place) || place.type !== 'settlement' && (tags.natural || tags.place || tags.waterway)))
      .map(({ center, lat, lon }) => center ?? { lat, lon })
      .sort((a, b) => metresBetween(place, a) - metresBetween(place, b));
    // The middle of a big town is far from its edge, but still the nearest.
    const known = place.type === 'settlement' ? same.splice(0, 1) : [place];
    const own = known.length;
    for (const there of same) if (known.every(k => metresBetween(k, there) > spread)) known.push(there);
    counts[place.name] = known.length - own;
  }
  return counts;
}

async function findNamesakes(places, area, position) {
  if (!places.length) return {};
  const found = await overpass(namesakeQuery(places.map(p => p.name), area, position));
  return found && countNamesakes(found, places);
}

export { RADIUS, KINDS, isLatin, metresBetween, readLandmarks, countNamesakes, findLandmarks, findNamesakes };
