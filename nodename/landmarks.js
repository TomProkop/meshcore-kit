// Hills and places worth a name around a position. They come from
// OpenStreetMap, heights from the public Terrain Tiles on AWS.

const OVERPASS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const TERRAIN = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

// Distance is multiplied by the weight, so a castle 300 m away beats a bus stop
// around the corner. "Own" names make sense without the town, a castle has one,
// a main square does not. "Known" kinds count only with a Wikidata entry, the
// others are mostly phone masts and school buildings.
const KINDS = {
  water: { weight: 2, own: true, tags: { natural: ['water'], waterway: ['dam'] } },
  rock: { weight: 1, own: true, tags: { natural: ['rock', 'cliff', 'cave_entrance'] } },
  castle: { weight: 1, own: true, tags: { historic: ['castle', 'fort', 'ruins', 'city_gate'] } },
  view: { weight: 1, own: true, tags: { tourism: ['viewpoint'] } },
  tower: { weight: 1, own: true, known: true, tags: { man_made: ['tower', 'water_tower', 'observatory', 'windmill'] } },
  zoo: { weight: 1, own: true, known: true, tags: { tourism: ['zoo'] } },
  factory: { weight: 2, tags: { landuse: ['industrial', 'quarry'], man_made: ['works'] } },
  bridge: { weight: 1.5, own: true, known: true, tags: { man_made: ['bridge'] } },
  square: { weight: 1.5, tags: { place: ['square'] } },
  stadium: { weight: 2, tags: { leisure: ['stadium'] } },
  park: { weight: 2, tags: { leisure: ['park'] } },
  culture: { weight: 2, known: true, tags: { tourism: ['museum'], amenity: ['theatre'] } },
  mall: { weight: 2, tags: { shop: ['mall'] } },
  station: { weight: 2, tags: { railway: ['station'] } },
  hospital: { weight: 2.5, known: true, tags: { amenity: ['hospital'] } },
  locality: { weight: 2.5, tags: { place: ['locality'] } },
  stop: { weight: 2.5, tags: { highway: ['bus_stop'], railway: ['tram_stop'] } },
};

const RADIUS = 600;

function landmarkQuery({ lat, lon }) {
  const around = metres => `(around:${metres},${lat},${lon})[name]`;
  const values = {};
  for (const { tags } of Object.values(KINDS).filter(kind => kind !== KINDS.stop)) {
    for (const key in tags) values[key] = [...values[key] ?? [], ...tags[key]];
  }
  const filters = Object.keys(values).map(key => `[${key}~"^(${values[key].join('|')})$"]`);
  return `[out:json][timeout:8];is_in(${lat},${lon})->.here;(
    node${around(5000)}[natural=peak];
    ${filters.map(filter => `nwr${around(RADIUS)}${filter};area.here[name]${filter};`).join('\n    ')}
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
  return elements.filter(e => !isStreet(e)).flatMap(({ type, tags, center, lat, lon }) => {
    // An area comes back only when the position is inside it.
    const place = type === 'area' ? position : center ?? { lat, lon };
    const landmark = {
      type: 'peak',
      name: tags.name,
      aliases: [tags.alt_name, tags.loc_name].filter(Boolean).flatMap(names => names.split(';')),
      distance: metresBetween(position, place),
      lat: place.lat,
      lon: place.lon,
    };
    if (tags.natural === 'peak') return { ...landmark, elevation: parseInt(tags.ele) || null };

    const kind = Object.keys(KINDS).find(k => Object.entries(KINDS[k].tags).some(([key, values]) => values.includes(tags[key])));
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

async function findLandmarks(position) {
  const body = new URLSearchParams({ data: landmarkQuery(position) });
  for (const server of OVERPASS) {
    try {
      const res = await fetch(server, { method: 'POST', body, signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const landmarks = readLandmarks(await res.json(), position);
      await addDepth(landmarks, position);
      return landmarks;
    } catch (err) {
      console.warn(server, err.message);
    }
  }
  return null; // the name still works without them
}

if (typeof module !== 'undefined') module.exports = { KINDS, landmarkQuery, readLandmarks, findLandmarks };
