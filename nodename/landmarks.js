// Hills and well-known spots around a position, nearest first. They come from
// OpenStreetMap, heights from the public Terrain Tiles on AWS.

const OVERPASS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const TERRAIN = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

function landmarkQuery({ lat, lon }) {
  const around = metres => `(around:${metres},${lat},${lon})[name]`;
  return `[out:json][timeout:5];(
    node${around(5000)}[natural=peak];
    node${around(500)}[railway=station];
    node${around(300)}[railway=tram_stop];
    node${around(300)}[highway=bus_stop];
    nwr${around(300)}[place=square];
    nwr${around(300)}[landuse=industrial];
    nwr${around(300)}[leisure~"^(park|stadium)$"];
    nwr${around(300)}[shop=mall];
    nwr${around(300)}[historic=castle];
    nwr${around(300)}[man_made~"^(bridge|tower|water_tower|works)$"][wikidata];
  );out center;`;
}

function metresBetween(a, b) {
  const north = b.lat - a.lat;
  const east = (b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180);
  return Math.round(Math.hypot(north, east) * 111320);
}

function readLandmarks({ elements }, position) {
  return elements.map(({ tags, center, lat, lon }) => {
    const place = center ?? { lat, lon };
    return {
      type: tags.natural === 'peak' ? 'peak' : 'spot',
      name: tags.name,
      elevation: parseInt(tags.ele) || null,
      distance: metresBetween(position, place),
      lat: place.lat,
      lon: place.lon,
    };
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

if (typeof module !== 'undefined') module.exports = { landmarkQuery, readLandmarks, findLandmarks };
