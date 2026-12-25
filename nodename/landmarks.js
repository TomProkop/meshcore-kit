// Hills and places worth a name around a position. They come from
// OpenStreetMap, heights from the public Terrain Tiles on AWS.

const OVERPASS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const TERRAIN = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

// Distance is multiplied by the weight, so a castle 300 m away beats a factory
// 200 m away. Stops and stations come after all of them. "Own" names make sense without the town, a castle has one,
// a main square does not. "Known" kinds count only with a Wikidata entry,
// otherwise every phone mast would get in.
const KINDS = {
  water: { weight: 2, own: true, tags: { natural: ['water'], waterway: ['dam'] } },
  rock: { weight: 1, own: true, tags: { natural: ['rock', 'cliff', 'cave_entrance'] } },
  castle: { weight: 1, own: true, tags: { historic: ['castle', 'fort', 'ruins', 'city_gate'] } },
  view: { weight: 1, own: true, tags: { tourism: ['viewpoint'], 'tower:type': ['observation'] } },
  tower: { weight: 1, own: true, known: true, tags: { man_made: ['tower', 'water_tower', 'communications_tower', 'mast', 'observatory', 'windmill'] } },
  zoo: { weight: 1, own: true, known: true, tags: { tourism: ['zoo'] } },
  factory: { weight: 2, tags: { landuse: ['industrial', 'quarry'], man_made: ['works'] } },
  bridge: { weight: 1.5, own: true, known: true, tags: { man_made: ['bridge'] } },
  square: { weight: 1.5, tags: { place: ['square'] } },
  stadium: { weight: 2, tags: { leisure: ['stadium'] } },
  park: { weight: 2, tags: { leisure: ['park', 'nature_reserve'] } },
  culture: { weight: 2, known: true, tags: { tourism: ['museum', 'gallery', 'attraction'], amenity: ['theatre'] } },
  mall: { weight: 2, tags: { shop: ['mall'] } },
  station: { weight: 2, tags: { railway: ['station'] } },
  hospital: { weight: 2.5, known: true, tags: { amenity: ['hospital'] } },
  church: { weight: 2, own: true, known: true, tags: { amenity: ['place_of_worship'] } },
  artwork: { weight: 4, own: true, known: true, tags: { tourism: ['artwork'] } },
  school: { weight: 2.5, known: true, tags: { amenity: ['university', 'library'] } },
  locality: { weight: 2.5, tags: { place: ['locality', 'hamlet', 'isolated_dwelling', 'farm', 'neighbourhood'], natural: ['spring', 'valley', 'ridge', 'saddle'] } },
  stop: { weight: 2.5, tags: { highway: ['bus_stop'], railway: ['tram_stop'] } },
  building: { weight: 2.5, own: true, known: true, tags: { building: [] } }, // any other
};

// Real names, but nobody wants them on a repeater.
const UNWANTED = /hitler/i;

const RADIUS = 600;
const SETTLEMENT = /^(city|town|village|hamlet|suburb|quarter)$/;

// Stops have a query of their own, they count only when they are near.
const TAGS = Object.values(KINDS).filter(kind => kind !== KINDS.stop).map(kind => kind.tags);
const KEYS = [...new Set(TAGS.flatMap(Object.keys))].join('|');
const VALUES = [...new Set(TAGS.flatMap(Object.values).flat())].join('|');

function landmarkQuery({ lat, lon }) {
  const around = metres => `(around:${metres},${lat},${lon})[name]`;
  return `[out:json][timeout:8];is_in(${lat},${lon})->.here;(
    node${around(5000)}[natural=peak];
    node${around(1000)}[place~"${SETTLEMENT.source}"];
    nwr${around(RADIUS)}[~"^(${KEYS})$"~"^(${VALUES})$"];
    nwr${around(RADIUS)}[building][wikidata];
    area.here[name][~"^(${KEYS})$"~"^(${VALUES})$"];
    node${around(300)}[highway=bus_stop];
    node${around(300)}[railway=tram_stop];
    way${around(300)}[highway];
  );out tags center;`;
}

function metresBetween(a, b) {
  const north = b.lat - a.lat;
  const east = (b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180);
  return Math.round(Math.hypot(north, east) * 111320);
}

function readLandmarks({ elements }, position) {
  const isStreet = e => e.type === 'way' && e.tags.highway;
  const streets = new Set(elements.filter(isStreet).map(e => e.tags.name));
  return elements.filter(e => !isStreet(e) && !UNWANTED.test(e.tags.name)).flatMap(({ type, tags, center, lat, lon }) => {
    // An area comes back only when the position is inside it.
    const place = type === 'area' ? position : center ?? { lat, lon };
    const landmark = {
      type: 'peak',
      name: tags.name,
      aliases: [tags.short_name, tags.alt_name, tags.loc_name].filter(Boolean).flatMap(names => names.split(';')),
      distance: metresBetween(position, place),
      lat: place.lat,
      lon: place.lon,
    };
    if (tags.natural === 'peak') return { ...landmark, elevation: parseInt(tags.ele) || null };
    if (SETTLEMENT.test(tags.place) && tags.place !== 'hamlet') return { ...landmark, type: 'settlement' };

    const kind = Object.keys(KINDS).find(k => Object.entries(KINDS[k].tags).some(([key, values]) =>
      values.length ? values.includes(tags[key]) : tags[key]));
    const { weight, own, known } = KINDS[kind] ?? {};
    if (!kind || known && !tags.wikidata) return [];
    if (kind !== 'water' && landmark.distance > 800) return [];
    const street = ['stop', 'station'].includes(kind) && streets.has(tags.name.split(/, ?/).pop());
    // The middle of a big lake may be far, its shore is not.
    const distance = kind === 'water' ? Math.min(landmark.distance, RADIUS) : landmark.distance;
    return { ...landmark, distance, type: kind, weight, own, street };
  }).sort((a, b) => a.distance - b.distance);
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
  const hills = landmarks.filter(l => l.type === 'peak' && l.distance <= 300);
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
      if (res.ok) return await res.json();
    } catch (err) {
      console.warn(server, err.message);
    }
    await new Promise(done => setTimeout(done, 700));
  }
  return null;
}

async function findLandmarks(position) {
  const found = await overpass(landmarkQuery(position));
  if (!found) return null; // the name still works without them
  const landmarks = readLandmarks(found, position);
  await addDepth(landmarks, position);
  return landmarks;
}

function namesakeQuery(names, area, { lat, lon }) {
  const same = names.map(name => `nwr(area.a)[name=${JSON.stringify(name)}][~"^(${KEYS})$"~"."];`);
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
      .filter(({ tags }) => tags.name === place.name && (place.type !== 'settlement' || SETTLEMENT.test(tags.place)))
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

if (typeof module !== 'undefined') module.exports = { KINDS, readLandmarks, countNamesakes };
