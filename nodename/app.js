const NOMINATIM = 'https://nominatim.openstreetmap.org';
const STATUS = {
  agreed: { cs: 'místní komunita se na tom dohodla', en: 'agreed by the local community' },
  common: { cs: 'běžný zvyk', en: 'common habit' },
  proposed: { cs: 'zatím jen návrh', en: 'only a proposal so far' },
};

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const page = document.documentElement;

const map = L.map('map');
const marker = L.marker([0, 0]);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const hills = L.layerGroup().addTo(map);
let position, shifted, address, area, landmarks, edited;
let rules = {}; // of the selected country

const translate = texts => texts[page.lang] ?? texts.en ?? Object.values(texts)[0];

function flag(country) {
  return country.toUpperCase().replace(/./g, c => String.fromCodePoint(c.charCodeAt(0) + 0x1F1A5));
}

function setLanguage(lang) {
  page.lang = lang;
  const names = new Intl.DisplayNames(lang, { type: 'region' });
  for (const option of $('country').options) {
    option.text = option.value
      ? `${flag(option.value)} ${names.of(option.value.toUpperCase())}`
      : translate({ cs: '🌍 jinde', en: '🌍 elsewhere' });
  }
  showStatus();
}

function showStatus() {
  if (!rules.status) return;
  $('status').textContent = translate(STATUS[rules.status]);
  $('status').href = rules.source;
}

async function start() {
  const codes = await (await fetch('../countries/index.json')).json();
  $('country').append(...['', ...codes].map(code => new Option(code, code)));
  await selectCountry(params.get('country') ?? new Intl.Locale(navigator.language).maximize().region.toLowerCase());
  setLanguage(params.get('lang') ?? rules.lang ?? 'en');
  showCountry();
}

async function selectCountry(code) {
  const known = [...$('country').options].some(option => option.value === code);
  $('country').value = known ? code : '';
  rules = $('country').value ? await (await fetch(`../countries/${code}.json`)).json() : {};

  $('own-rules').hidden = !$('country').value;
  $('default-rules').hidden = !$('own-rules').hidden;
  $('file').textContent = `countries/${code}.json`;
  $('file').href = `https://github.com/TomProkop/meshcore-kit/blob/master/countries/${code}.json`;
  showStatus();
  for (const link of document.querySelectorAll('[data-guide]')) {
    link.href = rules.guides?.[link.dataset.guide] ?? '';
    link.closest('p').hidden = !rules.guides?.[link.dataset.guide];
  }
}

function showCountry() {
  if (rules.center) map.setView(rules.center, 7);
  else map.setView([49, 14], 4);
}

async function getAddress({ lat, lon }) {
  const res = await fetch(`${NOMINATIM}/reverse?format=jsonv2&zoom=17&accept-language=und&lat=${lat}&lon=${lon}`);
  const place = await res.json();
  if (!place.address?.country_code) throw new Error(place.error ?? 'No country here');
  return place.address;
}

function getArea() {
  if (rules.area === 'postcode' && address.postcode) return { code: address.postcode };
  return findArea(address, rules.areas) ?? (rules.area ? null : isoArea(address));
}

async function findPlace(text) {
  const country = $('country').value && `&countrycodes=${$('country').value}`;
  const res = await fetch(`${NOMINATIM}/search?format=jsonv2&limit=1${country}&q=${encodeURIComponent(text)}`);
  const [place] = await res.json();
  return place && { lat: Number(place.lat), lon: Number(place.lon) };
}

// 150 to 250 m in a random direction
function shift({ lat, lon }) {
  const angle = Math.random() * 2 * Math.PI;
  const degrees = (150 + Math.random() * 100) / 111320;
  return { lat: lat + degrees * Math.cos(angle), lon: lon + degrees * Math.sin(angle) / Math.cos(lat * Math.PI / 180) };
}

const isExact = () => document.querySelector('[name=exact]:checked').value === 'yes';

async function pick(picked) {
  position = picked;
  shifted = shift(picked);
  marker.setLatLng(picked).addTo(map);
  $('result').hidden = $('failed').hidden = true;
  hills.clearLayers();
  const nearby = findLandmarks(picked);
  try {
    const found = await getAddress(picked);
    if (position !== picked) return; // clicked elsewhere meanwhile
    address = found;
    await selectCountry(found.country_code);
  } catch (err) {
    console.error(err);
    if (position === picked) $('failed').hidden = false;
    return;
  }

  area = getArea();
  $('area').value = area?.code ?? '';
  $('ask-area').hidden = area !== null;
  $('edit').open = area === null;
  landmarks = [];
  edited = false;
  suggest();
  $('result').hidden = false;

  const found = await nearby;
  if (position !== picked) return;
  landmarks = found;
  showHills();
  suggest();
}

// Offers names, but keeps the one that somebody has already chosen.
function suggest() {
  // The street would give away what the shift hides.
  const names = suggestNames(isExact() ? address : { ...address, road: undefined }, area, landmarks);
  $('choices').replaceChildren(...names.slice(0, 7).map(name => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = (name.hill ? '⛰ ' : '') + slug(`${name.place} ${name.suffix}`);
    button.onclick = () => {
      edited = true;
      use(name);
    };
    return button;
  }));
  if (edited) render();
  else use(names[0] ?? { place: '', suffix: '' });
}

function use({ place, suffix }) {
  $('place').value = place;
  $('suffix').value = kind() === 'room' ? `${suffix} Room`.trim() : suffix;
  render();
}

function showHills() {
  for (const { name, elevation, lat, lon } of landmarks.filter(l => l.type === 'peak').slice(0, 8)) {
    L.circleMarker([lat, lon], { radius: 4, interactive: false }).addTo(hills)
      .bindTooltip(document.createTextNode(elevation ? `${name} ${elevation} m` : name), { permanent: true, direction: 'top' });
  }
}

function render() {
  const code = $('area').value.trim();
  const place = $('place').value;
  const suffix = $('suffix').value;
  $('named').hidden = !code || !slug(place) || Boolean(rules.example);
  $('other').hidden = !rules.example;
  document.querySelector('#other code').textContent = rules.example ?? '';
  document.querySelector('#other a').href = rules.source ?? '';
  $('choices').hidden = $('edit').hidden = Boolean(rules.example);
  $('unnamed').hidden = !$('named').hidden || Boolean(rules.example);
  $('setup').hidden = $('named').hidden;
  if ($('named').hidden) return;

  const name = nodeName({ country: address.country_code, area: code, place, suffix });
  $('name').textContent = name;
  $('meaning').textContent = [address.country, area?.name, place, suffix].filter(Boolean).join(' · ');
  $('length').textContent = `${name.length}/${MAX_BYTES}`;
  $('cut').hidden = name.includes(slug(place));
  for (const button of $('choices').children) button.ariaPressed = name.endsWith(`-${button.textContent.replace('⛰ ', '')}`);
  document.querySelector('.check').hidden = !rules.analyzer;
  document.querySelector('.check a').href = `${rules.analyzer}/#/nodes?search=${name}`;
  $('commands').replaceChildren(...commands(name));
  $('old-firmware').hidden = !regions().length;
  $('steps').replaceChildren(...(rules.steps ?? []).flatMap(step => showStep(step, name)));
}

const kind = () => document.querySelector('[name=kind]:checked').value;

// Room servers do not relay unless told to, so regions are for repeaters.
function regions() {
  if (kind() !== 'repeater' || !area) return [];
  return (rules.regions ?? []).map(region => region.replace('{area}', area.code.toLowerCase()));
}

function commands(name) {
  const { lat, lon } = isExact() ? position : shifted;
  const rows = [
    row('name', `set name ${name}`),
    row('lat', `set lat ${lat.toFixed(4)}`),
    row('lon', `set lon ${lon.toFixed(4)}`),
  ];
  for (const region of regions()) rows.push(row('region', `region put ${region}`, region.split(' ')[0]));
  if (regions().length) rows.push(row('save', 'region save'));
  return rows;
}

function row(kind, command, region) {
  const code = document.createElement('code');
  code.textContent = command;
  const help = $('help').content.querySelector(`[data-for=${kind}]`).cloneNode(true);
  if (region) help.querySelector('b').textContent = region;
  const copy = $('help').content.querySelector('button').cloneNode(true);
  copy.onclick = async () => {
    await navigator.clipboard.writeText(command);
    copy.textContent = '✓';
  };
  const li = document.createElement('li');
  li.append(copy, code, help);
  return li;
}

function showStep({ title, text, links = [] }, name) {
  const fill = s => s.replaceAll('{name}', name.toLowerCase());
  const heading = document.createElement('h2');
  heading.className = 'step';
  heading.textContent = translate(title);
  const paragraph = document.createElement('p');
  paragraph.textContent = fill(translate(text));
  const anchors = links.map(link => {
    const a = document.createElement('a');
    a.textContent = translate(link);
    a.href = fill(link.url);
    a.target = '_blank';
    return a;
  });
  return [heading, paragraph, ...anchors];
}

function goTo(there) {
  map.setView(there, 14);
  pick(there);
}

map.on('click', event => {
  const { lat, lng } = event.latlng.wrap();
  pick({ lat, lon: lng });
});

$('country').onchange = async () => {
  $('result').hidden = true;
  marker.remove();
  await selectCountry($('country').value);
  setLanguage(rules.lang ?? 'en');
  showCountry();
};

for (const button of document.querySelectorAll('nav button')) {
  button.onclick = () => {
    setLanguage(button.dataset.to);
    if (!$('result').hidden) render();
  };
}

for (const radio of document.querySelectorAll('[name=kind]')) {
  radio.onchange = () => {
    $('fixed').hidden = kind() === 'companion';
    $('companion').hidden = !$('fixed').hidden;
    edited = false;
    if (!$('result').hidden) suggest();
    map.invalidateSize();
    if (!position) showCountry();
  };
}

$('locate').onclick = () => navigator.geolocation.getCurrentPosition(
  ({ coords }) => goTo({ lat: coords.latitude, lon: coords.longitude }),
  () => $('failed').hidden = false);

$('search').onsubmit = async event => {
  event.preventDefault();
  const text = $('position').value;
  const there = parsePosition(text) ?? await findPlace(text).catch(() => null);
  if (there) goTo(there);
  $('failed').hidden = Boolean(there);
  if (!there) $('result').hidden = true;
};

for (const radio of document.querySelectorAll('[name=exact]')) radio.onchange = suggest;

$('edit').oninput = () => edited = true;
$('result').oninput = render;
start();
