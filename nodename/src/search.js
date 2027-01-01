// Everything that is asked from public servers about a position.
import { getArea, joinAddress } from '../name.js';
import { findLandmarks, findNamesakes, isLatin } from '../landmarks.js';
import { defaults, rulesAt } from './countries.js';
import { placesToCheck } from './names.js';

const NOMINATIM = 'https://nominatim.openstreetmap.org';

const pause = ms => new Promise(done => setTimeout(done, ms));
const inTime = (promise, seconds) => Promise.race([promise, pause(seconds * 1000)]);

// A busy server refuses some requests, so there is one more try.
async function nominatim(query) {
  const ask = async () => (await fetch(`${NOMINATIM}/${query}`, { signal: AbortSignal.timeout(10000) })).json();
  return ask().catch(async () => {
    await pause(3000);
    return ask();
  });
}

async function getAddress({ lat, lon }, zoom, language) {
  const { address = {}, addresstype, extratags } = await nominatim(`reverse?format=jsonv2&extratags=1&zoom=${zoom}&accept-language=${language}&lat=${lat}&lon=${lon}`);
  // Nominatim says "city" also when it does not know the size, Schwangau is a village.
  if (addresstype !== 'city' || extratags?.linked_place || extratags?.place) return address;
  return Object.fromEntries(Object.entries(address).map(([key, name]) => [key === 'city' ? 'town' : key, name]));
}

// Nominatim allows one request per second.
async function findAddress(point) {
  let language = 'und';
  let border = await getAddress(point, 10, language);
  await pause(1000);
  if (border.country && !isLatin(border.country)) {
    language = 'en';
    border = await getAddress(point, 10, language);
    await pause(1000);
  }
  const joined = joinAddress(border, await getAddress(point, 17, language));
  return Object.fromEntries(Object.entries(joined).filter(([, name]) => name && isLatin(name)));
}

export async function findPlace(text, country) {
  const search = async (country = '') => {
    const [found] = await nominatim(`search?format=jsonv2&limit=1&countrycodes=${country}&q=${encodeURIComponent(text)}`);
    await pause(1000);
    return found;
  };
  const place = await search(country) ?? await search();
  return place && { lat: Number(place.lat), lon: Number(place.lon) };
}

// 150 to 250 m in a random direction
function shift({ lat, lon }) {
  const angle = Math.random() * 2 * Math.PI;
  const degrees = (150 + Math.random() * 100) / 111320;
  return { lat: lat + degrees * Math.cos(angle), lon: lon + degrees * Math.sin(angle) / Math.cos(lat * Math.PI / 180) };
}

// All that a name is made of, null out at sea. The signal stops it when somebody clicks elsewhere.
export async function explore(point, { signal, onStep, onCountry }) {
  onStep('town');
  const nearby = findLandmarks(point, Object.keys(defaults.words));
  const address = await findAddress(point);
  signal.throwIfAborted();
  if (!address.country_code) return null;
  const rules = rulesAt(address);
  onCountry(address.country_code);

  // The name can still change with everything found, so it waits.
  onStep('nearby');
  const found = await inTime(nearby, 15);
  signal.throwIfAborted();
  const landmarks = found ?? [];
  const place = { point, shifted: shift(point), address, rules, landmarks, area: areaOf(address, rules, landmarks), namesakes: {} };

  onStep('unique');
  const namesakes = place.area?.name ? await inTime(findNamesakes(placesToCheck(place), place.area.name, point), 8) : {};
  signal.throwIfAborted();
  return { ...place, namesakes: namesakes ?? {}, missing: !found ? 'noNearby' : !namesakes ? 'noUnique' : null };
}

// Nominatim does not say which municipality a village in Belgium or Croatia belongs to.
// Where it knows the district, the one from the map can be another level of offices.
function areaOf(address, rules, landmarks) {
  const [municipality, district] = ['municipality', 'district'].map(type => landmarks.find(l => l.type === type)?.name);
  if (rules.area !== 'municipality' && district && !address.district) return getArea({ ...address, district }, rules);
  return getArea(address, rules) ?? (municipality ? getArea({ ...address, municipality }, rules) : null);
}
