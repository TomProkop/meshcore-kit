// Named hills and landmarks from OpenStreetMap, nearest first. Wikidata leaves
// out the ones called just "tower" or after a mobile operator.

const OVERPASS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter'];

function landmarkQuery({ lat, lon }) {
  const around = metres => `(around:${metres},${lat},${lon})[name]`;
  return `[out:json][timeout:5];(
    node${around(5000)}[natural=peak];
    nwr${around(700)}[man_made~"^(communications_tower|tower|water_tower|chimney)$"][wikidata];
    nwr${around(700)}[historic=castle][wikidata];
    node${around(700)}[railway=station];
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
      type: tags.natural ?? tags.man_made ?? tags.historic ?? tags.railway,
      name: tags.name,
      elevation: parseInt(tags.ele) || null,
      distance: metresBetween(position, place),
      lat: place.lat,
      lon: place.lon,
    };
  }).sort((a, b) => a.distance - b.distance);
}

async function findLandmarks(position) {
  const body = new URLSearchParams({ data: landmarkQuery(position) });
  for (const server of OVERPASS) {
    try {
      const res = await fetch(server, { method: 'POST', body, signal: AbortSignal.timeout(6000) });
      if (res.ok) return readLandmarks(await res.json(), position);
    } catch (err) {
      console.warn(server, err.message);
    }
  }
  return []; // the name still works without them
}

if (typeof module !== 'undefined') module.exports = { landmarkQuery, readLandmarks, findLandmarks };
