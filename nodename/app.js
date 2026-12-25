const NOMINATIM = 'https://nominatim.openstreetmap.org';
const STATUS = {
  agreed: { cs: 'místní komunita se na tom dohodla', en: 'agreed by the local community' },
  common: { cs: 'běžný zvyk', en: 'common habit' },
  proposed: { cs: 'zatím jen návrh', en: 'only a proposal so far' },
};

const ORIGIN = {
  peak: { cs: 'kopec', en: 'hill' },
  water: { cs: 'voda', en: 'water' },
  rock: { cs: 'skála', en: 'rock' },
  castle: { cs: 'hrad', en: 'castle' },
  view: { cs: 'vyhlídka', en: 'viewpoint' },
  tower: { cs: 'věž', en: 'tower' },
  zoo: { cs: 'zoo', en: 'zoo' },
  factory: { cs: 'průmysl', en: 'industry' },
  bridge: { cs: 'most', en: 'bridge' },
  square: { cs: 'náměstí', en: 'square' },
  stadium: { cs: 'stadion', en: 'stadium' },
  park: { cs: 'park', en: 'park' },
  culture: { cs: 'kultura', en: 'culture' },
  mall: { cs: 'obchody', en: 'shops' },
  station: { cs: 'stanice', en: 'station' },
  hospital: { cs: 'nemocnice', en: 'hospital' },
  church: { cs: 'kostel', en: 'church' },
  artwork: { cs: 'socha', en: 'artwork' },
  school: { cs: 'škola', en: 'school' },
  locality: { cs: 'místo', en: 'place' },
  stop: { cs: 'zastávka', en: 'stop' },
  building: { cs: 'budova', en: 'building' },
};

// Networks in Europe that do not hear each other, from the presets in the app.
const NETWORKS = {
  EU: '869.618,62.5,8,8',
  CZ: '869.432,62.5,7,5',
  SK: '869.618,62.5,7,5',
  HU: '869.618,62.5,7,5',
  NL: '869.618,62.5,7,5',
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
let position, shifted, address, area, landmarks, namesakes, showAll, edited, home;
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
  showKind();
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
  showHome(NETWORKS[code.toUpperCase()] ? code.toUpperCase() : 'EU');
  showStatus();
  showKind();
  for (const link of document.querySelectorAll('[data-guide]')) {
    link.href = rules.guides?.[link.dataset.guide] ?? '';
    link.closest('p').hidden = !rules.guides?.[link.dataset.guide];
  }
}

// Side A is the network of the country, unless somebody picks another one.
function showHome(network) {
  if (network === home) return;
  home = network;
  $('side-a').value = home;
  $('side-b').value = home === 'EU' ? 'CZ' : 'EU';
  showSides();
}

function showSides() {
  for (const option of $('side-a').options) option.disabled = option.value === $('side-b').value;
  for (const option of $('side-b').options) option.disabled = option.value === $('side-a').value;
}

// A forwarded link opens with the same country and language. The position
// stays out, it may be somebody's home.
function updateLink() {
  const query = new URLSearchParams({ country: $('country').value, lang: page.lang });
  history.replaceState(null, '', `?${query}`);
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
  await new Promise(done => setTimeout(done, 1000)); // Nominatim allows one request per second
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
  $('result').hidden = $('setup').hidden = $('failed').hidden = true;
  $('loading').hidden = false;
  hills.clearLayers();
  const nearby = findLandmarks(picked);
  try {
    const found = await getAddress(picked);
    if (position !== picked) return; // clicked elsewhere meanwhile
    address = found;
    await selectCountry(found.country_code);
    updateLink();
  } catch (err) {
    console.error(err);
    if (position !== picked) return;
    $('loading').hidden = true;
    $('failed').hidden = false;
    return;
  }

  area = getArea();
  $('area').value = area?.code ?? '';
  $('ask-area').hidden = area !== null;
  $('edit').open = area === null;
  landmarks = [];
  namesakes = {};
  showAll = false;
  edited = false;

  // The name can still change with everything found, so it waits.
  const found = await inTime(nearby, 15);
  if (position !== picked) return;
  landmarks = found ?? [];
  showHills();
  const same = found && area?.name ? await inTime(findNamesakes(getNamed(), area.name, picked), 8) : {};
  if (position !== picked) return;
  namesakes = same ?? {};
  $('loading').hidden = true;
  $('result').hidden = false;
  suggest();
  if (!found) {
    $('above').textContent = translate({
      cs: 'Kopce a zastávky se teď nepodařilo načíst. Klikni za chvíli znovu, nabídka bude lepší.',
      en: 'Hills and stops could not be loaded now. Click again in a moment for better names.',
    });
  } else if (!same) {
    $('above').textContent += translate({
      cs: ' Jestli se jména v kraji neopakují, se teď nepodařilo ověřit.',
      en: ' Could not check whether the names repeat in the area.',
    });
  }
}

const inTime = (promise, seconds) => Promise.race([promise, new Promise(done => setTimeout(done, seconds * 1000))]);

function getNames() {
  // Whoever shifts the position does not want the street in the name either.
  const known = isExact() ? address : { ...address, road: undefined };
  return suggestNames(known, area, landmarks, {
    reserved: kind() === 'forwarder' ? '-EU'.length : 0,
    short: rules.short,
    namesakes,
  });
}

// Names that stand alone, without a town in front.
function getNamed() {
  const places = getNames().filter(n => n.osm).slice(0, 12)
    .map(({ osm, from }) => from ? { ...from, name: osm } : { ...position, name: osm, type: 'settlement' });
  return places.filter((p, i) => places.findIndex(other => other.name === p.name) === i);
}

// Offers names, but keeps the one that somebody has already chosen.
function suggest() {
  const names = getNames();
  $('ask-room').hidden = kind() !== 'room' || Boolean(rules.example);
  const more = showAll ? 0 : names.length - 5;
  $('more').hidden = more < 1;
  $('more').textContent = translate({ cs: `Zobrazit další (${more})`, en: `Show more (${more})` });
  $('choices').replaceChildren(...names.slice(0, showAll ? names.length : 5).map(name => {
    const button = document.createElement('button');
    const from = document.createElement('small');
    button.type = 'button';
    button.value = label(name);
    from.textContent = [origin(name.from), repeats(name)].filter(Boolean).join(', ');
    button.append(button.value, from);
    button.onclick = () => {
      edited = true;
      $('room').value = '';
      use(name);
    };
    return button;
  }));
  const hill = landmarks.find(l => l.below > 20);
  $('above').textContent = hill ? translate({
    cs: `Kopec ${hill.name} je o ${hill.below} m výš, proto ho nenabízím.`,
    en: `${hill.name} is ${hill.below} m higher, so it is not offered.`,
  }) : '';
  if (edited) render();
  else use(roomName() ?? names[0] ?? { place: '', suffix: '' });
}

// People pick a room by what it is about, so its own name beats the place.
function roomName() {
  const place = $('room').value;
  return kind() === 'room' && slug(place) ? { place, suffix: '' } : null;
}

function origin(landmark) {
  if (!landmark) return '';
  const kind = translate(ORIGIN[landmark.type]);
  if (landmark.type === 'peak') return landmark.elevation ? `${kind} ${landmark.elevation} ${translate({ cs: 'm n. m.', en: 'm a.s.l.' })}` : kind;
  return landmark.distance ? `${kind} ${landmark.distance} m` : translate({ cs: 'přímo tady', en: 'right here' });
}

function repeats({ namesakes }) {
  return namesakes ? translate({ cs: `v kraji ještě ${namesakes}×`, en: `${namesakes} more in the area` }) : '';
}

function use({ place, suffix }) {
  $('place').value = place;
  $('suffix').value = suffix;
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
  if (rules.example) $('more').hidden = true;
  $('choices').hidden = $('above').hidden = $('edit').hidden = Boolean(rules.example);
  $('unnamed').hidden = !$('named').hidden || Boolean(rules.example);
  $('setup').hidden = document.querySelector('#where .next').hidden = $('named').hidden;
  document.querySelector('#where output').textContent = '';
  if ($('named').hidden) return;

  const parts = { country: address.country_code, area: code, place, suffix };
  const name = nodeName(parts);
  const names = kind() !== 'forwarder' ? [name] : sides().map(side =>
    nodeName({ ...parts, suffix: [suffix, side].filter(Boolean).join('-') }));
  $('name').textContent = names.join('\n');
  document.querySelector('#where output').textContent = names.join(', ');
  $('meaning').textContent = [address.country, area?.name, place, suffix].filter(Boolean).join(' · ');
  $('length').textContent = `${names[0].length}/${MAX_BYTES}`;
  $('cut').hidden = names[0].includes(slug(place));
  for (const button of $('choices').children) {
    button.ariaPressed = label({ place, suffix }) === button.value;
  }
  document.querySelector('.check').hidden = !rules.analyzer;
  document.querySelector('.check a').href = `${rules.analyzer}/#/nodes?search=${encodeURIComponent(name)}`;
  $('commands').replaceChildren(...commands(names));
  $('old-firmware').hidden = !regions().length;
  $('computer').hidden = !onComputer();
  $('console').hidden = $('exact').hidden = onComputer();
  $('zephcore').hidden = kind() !== 'forwarder' || onComputer();
  $('steps').replaceChildren(...(rules.steps ?? []).map(step => showStep(step, name)));
}

function showKind() {
  const [country] = $('country').selectedOptions;
  document.querySelector('#what output').textContent = `${country.text}, ${kind()}`;
}

const kind = () => document.querySelector('[name=kind]:checked').value;
const onComputer = () => kind() === 'forwarder' && document.querySelector('[name=software]:checked').value === 'computer';
const sides = () => [$('side-a').value, $('side-b').value];

// Room servers do not relay unless told to, so regions are for repeaters.
function regions() {
  if (kind() !== 'repeater' || !area) return [];
  return (rules.regions ?? []).map(region => region.replace('{area}', area.code.toLowerCase()));
}

// Radios for the config file of meshcore-forwarder.
function config(names) {
  return sides().map((network, i) => {
    const [freq, bw, sf, cr] = NETWORKS[network].split(',');
    return `{ name: '${names[i]}', port: '', freq: ${freq}, bw: ${bw}, sf: ${sf}, cr: ${cr} },`;
  }).join('\n');
}

function commands(names) {
  if (onComputer()) return [row('config', config(names))];
  const { lat, lon } = isExact() ? position : shifted;
  const rows = kind() === 'forwarder' ? sides().flatMap((network, i) => [
    row('side', `set name.${'ab'[i]} ${names[i]}`, 'AB'[i]),
    row('radio', `set radio.${'ab'[i]} ${NETWORKS[network]}`, network),
  ]) : [row('name', `set name ${names[0]}`)];
  rows.push(
    row('lat', `set lat ${lat.toFixed(4)}`),
    row('lon', `set lon ${lon.toFixed(4)}`),
  );
  for (const region of regions()) rows.push(row('region', `region put ${region}`, region.split(' ')[0]));
  if (regions().length) rows.push(row('save', 'region save'));
  if (kind() === 'forwarder') rows.push(row('reboot', 'reboot'));
  return rows;
}

function row(kind, command, detail) {
  const code = document.createElement('code');
  code.textContent = command;
  const help = $('help').content.querySelector(`[data-for=${kind}]`).cloneNode(true);
  if (detail) help.querySelector('b').textContent = detail;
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
  const step = document.createElement('details');
  step.className = step.name = 'step';
  const heading = document.createElement('summary');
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
  step.append(heading, paragraph, ...anchors);
  return step;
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
  position = null; // stops a search that is still running
  $('loading').hidden = $('result').hidden = $('setup').hidden = true;
  marker.remove();
  await selectCountry($('country').value);
  setLanguage(rules.lang ?? 'en');
  updateLink();
  showCountry();
};

for (const button of document.querySelectorAll('nav button')) {
  button.onclick = () => {
    setLanguage(button.dataset.to);
    updateLink();
    if (!$('result').hidden) suggest();
  };
}

for (const radio of document.querySelectorAll('[name=kind]')) {
  radio.onchange = () => {
    $('fixed').hidden = document.querySelector('#what .next').hidden = kind() === 'companion';
    $('companion').hidden = !$('fixed').hidden;
    $('forwarder').hidden = $('software').hidden = kind() !== 'forwarder';
    $('guides').hidden = !$('forwarder').hidden;
    edited = false;
    showKind();
    if (!$('result').hidden) suggest();
  };
}

for (const select of [$('side-a'), $('side-b')]) {
  select.append(...Object.entries(NETWORKS).map(([network, settings]) => {
    const [frequency, , sf] = settings.split(',');
    return new Option(`${network}, ${frequency} MHz, SF${sf}`, network);
  }));
  select.onchange = () => {
    showSides();
    if (!$('result').hidden) suggest();
  };
}

for (const button of document.querySelectorAll('.next')) {
  button.onclick = () => {
    const steps = [...document.querySelectorAll('.step')];
    const next = steps[steps.indexOf(button.closest('.step')) + 1];
    next.open = true;
    next.scrollIntoView({ block: 'start' });
  };
}

$('where').ontoggle = () => {
  map.invalidateSize();
  if (!position) showCountry();
};

$('locate').onclick = () => navigator.geolocation.getCurrentPosition(
  ({ coords }) => goTo({ lat: coords.latitude, lon: coords.longitude }),
  () => $('failed').hidden = false);

$('search').onsubmit = async event => {
  event.preventDefault();
  const text = $('position').value;
  position = null;
  $('failed').hidden = $('result').hidden = $('setup').hidden = true;
  $('loading').hidden = false;
  const there = parsePosition(text) ?? await findPlace(text).catch(() => null);
  if (position) return; // clicked the map meanwhile
  if (there) goTo(there);
  $('failed').hidden = Boolean(there);
  if (!there) $('loading').hidden = true;
};

$('more').onclick = () => {
  showAll = true;
  suggest();
};
for (const radio of document.querySelectorAll('[name=exact]')) radio.onchange = suggest;
for (const radio of document.querySelectorAll('[name=software]')) radio.onchange = render;

$('edit').oninput = () => edited = true;
$('room').oninput = () => {
  edited = false;
  suggest();
};
$('result').oninput = render;
start();
