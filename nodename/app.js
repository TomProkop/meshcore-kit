const GEOCODER = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=und';

const $ = id => document.getElementById(id);
const lang = new URLSearchParams(location.search).get('lang') ?? (/^(cs|sk)/.test(navigator.language) ? 'cs' : 'en');
document.documentElement.lang = lang;

const map = L.map('map').setView([49.8, 15.5], 7);
const marker = L.marker([0, 0]);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

let position, address, territory;

async function getAddress({ lat, lon }) {
  const res = await fetch(`${GEOCODER}&lat=${lat}&lon=${lon}`);
  const place = await res.json();
  if (!place.address?.country_code) throw new Error(place.error ?? 'No country here');
  return place.address;
}

async function getTerritory(country) {
  const res = await fetch(`../territories/${country}.json`);
  return res.ok ? res.json() : { areas: {} };
}

async function pick(picked) {
  position = picked;
  marker.setLatLng(picked).addTo(map);
  $('result').hidden = $('failed').hidden = true;
  try {
    const found = await getAddress(picked);
    const rules = await getTerritory(found.country_code);
    if (position !== picked) return; // clicked elsewhere meanwhile
    address = found;
    territory = rules;
  } catch (err) {
    console.error(err);
    if (position === picked) $('failed').hidden = false;
    return;
  }

  const area = findArea(address, territory.areas);
  $('area').value = area;
  $('ask-area').hidden = area !== '';
  $('place').value = address.village ?? address.town ?? address.suburb ?? address.city ?? address.municipality ?? '';
  $('key').value = '';
  $('result').hidden = false;
  render();
}

function render() {
  const country = address.country_code;
  const area = $('area').value.trim();
  const place = $('place').value;
  const key = $('key').validity.valid ? $('key').value : '';
  $('named').hidden = !area || !slug(place);
  if ($('named').hidden) return;

  const name = nodeName({ country, area, place, key });
  $('name').textContent = name;
  const areaName = $('ask-area').hidden && (address.region ?? address.state ?? address.city);
  $('meaning').textContent = [address.country, areaName, place].filter(Boolean).join(' · ');
  for (const link of document.querySelectorAll('.check')) {
    link.hidden = !territory.analyzer;
    link.href = `${territory.analyzer}/#/nodes?search=${name}`;
  }

  const rows = [row('name', `set name ${name}`)];
  if ($('share').checked) {
    rows.push(row('lat', `set lat ${position.lat.toFixed(4)}`), row('lon', `set lon ${position.lon.toFixed(4)}`));
  }
  for (const template of territory.regions ?? []) {
    const region = template.replace('{area}', area.toLowerCase());
    rows.push(row('region', `region put ${region}`, region.split(' ')[0]));
  }
  if (territory.regions) rows.push(row('save', 'region save'));
  $('commands').replaceChildren(...rows);
}

function row(kind, command, region) {
  const code = document.createElement('code');
  code.textContent = command;
  const help = $('help').content.querySelector(`[data-for=${kind}]`).cloneNode(true);
  if (region) help.querySelector('b').textContent = region;
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = lang === 'cs' ? 'Kopírovat' : 'Copy';
  copy.onclick = async () => {
    await navigator.clipboard.writeText(command);
    copy.textContent = '✓';
  };
  const li = document.createElement('li');
  li.append(copy, code, help);
  return li;
}

function goTo(there) {
  map.setView(there, 14);
  pick(there);
}

map.on('click', event => {
  const { lat, lng } = event.latlng.wrap();
  pick({ lat, lon: lng });
});

$('locate').onclick = () => navigator.geolocation.getCurrentPosition(
  ({ coords }) => goTo({ lat: coords.latitude, lon: coords.longitude }),
  () => $('failed').hidden = false);

$('search').onsubmit = event => {
  event.preventDefault();
  const typed = parsePosition($('position').value);
  if (typed) goTo(typed);
  else $('failed').hidden = false;
};

$('result').oninput = render;
