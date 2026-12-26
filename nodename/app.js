const NOMINATIM = 'https://nominatim.openstreetmap.org';
const STATUS = {
  agreed: { cs: 'schváleno místní komunitou', en: 'agreed by the local community' },
  common: { cs: 'běžně používané', en: 'commonly used' },
  proposed: { cs: 'návrh', en: 'proposal' },
};

const TITLE = { cs: 'Generátor jmen zařízení MeshCore', en: 'MeshCore node name generator and repeater naming convention' };
const DESCRIPTION = {
  cs: 'Když se repeatery jmenují podle místa, je z cesty zprávy poznat, kudy šla. Generátor navrhne jméno podle polohy a připraví příkazy pro nastavení.',
  en: 'When repeaters are named after places, you can see which way a message went. The generator suggests a name for a MeshCore node from its position and prepares the setup commands.',
};

const ORIGIN = {
  peak: { cs: 'kopec', en: 'hill' },
  quarter: { cs: 'část obce', en: 'part of the town' },
  water: { cs: 'voda', en: 'water' },
  rock: { cs: 'skála', en: 'rock' },
  view: { cs: 'vyhlídka', en: 'viewpoint' },
  tower: { cs: 'věž', en: 'tower' },
  station: { cs: 'stanice', en: 'station' },
  airport: { cs: 'letiště', en: 'airfield' },
  school: { cs: 'škola', en: 'school' },
  kindergarten: { cs: 'školka', en: 'kindergarten' },
  stop: { cs: 'zastávka', en: 'stop' },
  street: { cs: 'ulice', en: 'street' },
  district: { cs: 'okres', en: 'district' },
  town: { cs: 'obec', en: 'municipality' },
  side: { cs: 'poloha v obci', en: 'position in the town' },
};

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let languageChosen; // otherwise it follows the country
const page = document.documentElement;

const BLUE = { color: '#1d5fae' };
const CLOSE = 14; // from this zoom the places around are apart from each other

// The canvas also takes clicks next to a point, a finger is not accurate.
const map = L.map('map', { renderer: L.canvas({ tolerance: 8 }) });
const pin = L.divIcon({
  className: 'pin',
  html: '<svg viewBox="0 0 28 36"><path d="M14 35C10 28 2 21 2 13.5a12 12 0 0 1 24 0C26 21 18 28 14 35z"/><circle cx="14" cy="13.5" r="4.5"/></svg>',
  iconSize: [28, 36],
  iconAnchor: [14, 35],
});
const marker = L.marker([0, 0], { icon: pin, draggable: true, autoPan: true });
const locate = L.control({ position: 'topright' });
locate.onAdd = () => $('locate');
locate.addTo(map);
L.DomEvent.disableClickPropagation($('locate'));
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const places = L.layerGroup().addTo(map);
let position, shifted, address, area, landmarks, namesakes, shown, edited;
let defaults, languages, country = {}, rules = {}, names = [], warning;
let turn = 0; // of the last search, a late answer to an older one is ignored
let click; // waits whether it is a double click

const translate = texts => texts[page.lang] ?? texts.en ?? Object.values(texts)[0];

function flag(country) {
  return country.toUpperCase().replace(/./g, c => String.fromCodePoint(c.charCodeAt(0) + 0x1F1A5));
}

function setLanguage(lang) {
  page.lang = lang;
  document.title = translate(TITLE);
  document.querySelector('[name=description]').content = translate(DESCRIPTION);
  document.querySelector('[rel=canonical]').href = document.querySelector(`[hreflang=${lang}]`).href;
  const names = new Intl.DisplayNames(lang, { type: 'region' });
  for (const option of $('country').options) {
    option.text = option.value
      ? `${flag(option.value)} ${names.of(option.value.toUpperCase())}`
      : translate({ cs: '🌍 Jiná země', en: '🌍 Other country' });
  }
  for (const link of document.querySelectorAll('[data-about]')) link.href = `about.html?lang=${lang}${link.dataset.about}`;
  $('lang').value = lang;
  showRegion();
  showStatus();
  showKind();
}

const countryName = () => $('country').selectedOptions[0].text.replace(/^\S+ /, ''); // without the flag

// The chosen country and language in the bar, on a phone only the language.
function showRegion() {
  $('region').querySelector('.wide').textContent = countryName();
  $('region').querySelector('.code').textContent = page.lang.toUpperCase();
}

function showStatus() {
  $('own-rules').hidden = !$('country').value;
  $('rules-source').hidden = !rules.status;
  if (!rules.status) return;
  $('ruled').textContent = countryName();
  $('status').textContent = translate(STATUS[rules.status]);
  $('source').href = rules.source;
}

// Asks for a new version every time, an old one from the cache may not fit the script.
const read = async name => (await fetch(`../countries/${name}.json`, { cache: 'no-cache' })).json();

const readWords = language => languages.includes(language) ? read(`words/${language}`) : {};

// The time zone tells more than the language, many people have their phone in English.
function guessCountry(offered) {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const zones = code => {
    const locale = new Intl.Locale(`und-${code}`);
    return locale.getTimeZones?.() ?? locale.timeZones ?? [];
  };
  return offered.find(code => zones(code).includes(timeZone))
    ?? new Intl.Locale(navigator.language).maximize().region.toLowerCase();
}

// A browser with blocked storage throws, the page then asks every time.
function load() {
  try { return JSON.parse(localStorage.getItem('nodename')) ?? {}; } catch { return {}; }
}

function save() {
  try { localStorage.setItem('nodename', JSON.stringify({ country: $('country').value, lang: page.lang })); } catch {}
}

async function start() {
  const { offered, own, ...index } = await read('index');
  ({ languages } = index);
  defaults = await read('default');
  $('country').append(...['', ...offered, ...own].map(code => new Option(code, code)));
  for (const code of own) document.querySelector(`#country [value=${code}]`).hidden = true;
  const saved = load();
  languageChosen = [params.get('lang'), saved.lang].find(lang => /^(cs|en)$/.test(lang));
  await selectCountry(params.get('country') ?? saved.country ?? guessCountry(offered));
  setLanguage(languageChosen ?? rules.lang);
  showCountry();
  if (!params.has('country') && saved.country === undefined) openSettings();
}

async function selectCountry(code) {
  const known = [...$('country').options].some(option => option.value === code);
  $('country').value = known ? code : '';
  country = $('country').value ? await read(code) : {};
  rules = applyRules(defaults, country);

  $('file').href = `https://github.com/TomProkop/meshcore-kit/blob/master/countries/${code}.json`;
  showStatus();
  showKind();
  for (const link of document.querySelectorAll('[data-guide]')) {
    link.href = rules.guides?.[link.dataset.guide] ?? '';
    (link.closest('p:not(.note)') ?? link).hidden = !rules.guides?.[link.dataset.guide];
  }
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

// A busy server refuses some requests, so there is one more try.
async function nominatim(query) {
  const ask = async () => (await fetch(`${NOMINATIM}/${query}`)).json();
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

const pause = ms => new Promise(done => setTimeout(done, ms));

// Nominatim allows one request per second.
async function findAddress(position) {
  let language = 'und';
  let border = await getAddress(position, 10, language);
  await pause(1000);
  if (border.country && !isLatin(border.country)) {
    language = 'en';
    border = await getAddress(position, 10, language);
    await pause(1000);
  }
  const joined = joinAddress(border, await getAddress(position, 17, language));
  return Object.fromEntries(Object.entries(joined).filter(([, name]) => name && isLatin(name)));
}

async function findPlace(text) {
  const search = async (country = '') => {
    const [found] = await nominatim(`search?format=jsonv2&limit=1&countrycodes=${country}&q=${encodeURIComponent(text)}`);
    await pause(1000);
    return found;
  };
  const place = await search($('country').value) ?? await search();
  return place && { lat: Number(place.lat), lon: Number(place.lon) };
}

// 150 to 250 m in a random direction
function shift({ lat, lon }) {
  const angle = Math.random() * 2 * Math.PI;
  const degrees = (150 + Math.random() * 100) / 111320;
  return { lat: lat + degrees * Math.cos(angle), lon: lon + degrees * Math.sin(angle) / Math.cos(lat * Math.PI / 180) };
}

const isExact = () => document.querySelector('[name=exact]:checked').value === 'yes';

// What the page is waiting for, the servers can take several seconds.
const STEPS = {
  here: { cs: 'Zjišťování polohy zařízení', en: 'Finding the position of the device' },
  place: { cs: 'Vyhledávání zadaného místa', en: 'Searching for the place' },
  town: { cs: 'Zjišťování obce', en: 'Finding the town' },
  nearby: { cs: `Vyhledávání známých míst do ${RADIUS} m`, en: `Searching for known places within ${RADIUS} m` },
  unique: { cs: 'Ověřování, zda se jméno v oblasti neopakuje', en: 'Checking that the name is unique in the area' },
};

function showLoading(step) {
  $('loading').firstElementChild.textContent = translate(STEPS[step]);
  for (const id of ['result', 'setup', 'rough', 'failed', 'offline', 'denied', 'unlocated']) $(id).hidden = true;
  $('loading').hidden = false;
}

function showError(id) {
  $('loading').hidden = true;
  $(id).hidden = false;
}

async function pick(picked) {
  turn++;
  position = picked;
  shifted = shift(picked);
  marker.setLatLng(picked).addTo(map);
  map.panInside(picked, { padding: [80, 80] });
  showLoading('town');
  places.clearLayers();
  const nearby = findLandmarks(picked, Object.keys(defaults.words));
  try {
    const found = await findAddress(picked);
    if (position !== picked) return; // clicked elsewhere meanwhile
    if (!found.country_code) return showError('failed'); // out at sea
    address = found;
    await selectCountry(found.country_code);
    if (position !== picked) return;
    const words = await readWords(languageOf(country, address));
    if (position !== picked) return;
    rules = applyRules(applyRules(defaults, words), country, address);
    updateLink();
  } catch (err) {
    console.error(err);
    if (position === picked) showError('offline');
    return;
  }

  showArea(getArea(address, rules));
  landmarks = [];
  namesakes = {};
  shown = 6;
  edited = false;

  // The name can still change with everything found, so it waits.
  showLoading('nearby');
  const found = await inTime(nearby, 15);
  if (position !== picked) return;
  landmarks = found ?? [];
  // Nominatim does not say which municipality a village in Belgium or Croatia belongs to.
  const [municipality, district] = ['municipality', 'district'].map(type => landmarks.find(l => l.type === type)?.name);
  if (rules.area !== 'municipality' && district) showArea(getArea({ ...address, district }, rules));
  else if (!area && municipality) showArea(getArea({ ...address, municipality }, rules));
  showLoading('unique');
  const same = area?.name ? await inTime(findNamesakes(getNamed(), area.name, picked), 8) : {};
  if (position !== picked) return;
  namesakes = same ?? {};
  $('loading').hidden = true;
  $('result').hidden = false;
  warning = !found
    ? { cs: 'Místa v okolí se nepodařilo načíst.', en: 'Nearby places could not be loaded.' }
    : !same && { cs: 'Jedinečnost jména v oblasti se nepodařilo ověřit.', en: 'Could not verify that the name is unique in the area.' };
  suggest();
  $('copy').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // on a phone it is below the map
}

function showArea(found) {
  area = found;
  $('area').value = area?.code ?? '';
  $('ask-area').hidden = area !== null;
}

const inTime = (promise, seconds) => Promise.race([promise, new Promise(done => setTimeout(done, seconds * 1000))]);

function getNames() {
  // Whoever shifts the position does not want the street in the name either.
  const known = isExact() ? address : { ...address, road: undefined };
  return suggestNames(known, area, landmarks, { ...rules, namesakes });
}

// The municipality and the hill can have the same name as another one.
function getNamed() {
  if (!rules.town) return [];
  return getNames().filter(n => !n.suffix).map(({ town, from }) => from.name ? from : { ...position, name: town, type: 'settlement' });
}

// Offers names, but keeps the one that somebody has already chosen.
function suggest() {
  names = getNames();
  $('ask-room').hidden = kind() !== 'room' || Boolean(rules.example);
  const more = names.length - shown;
  $('more').hidden = more < 1;
  $('more').textContent = translate({ cs: `Zobrazit další (${more})`, en: `Show more (${more})` });
  document.querySelector('#choices div').replaceChildren(...names.slice(0, shown).map(showChoice));
  const hill = landmarks.find(l => l.below > BELOW_SUMMIT && !names.some(({ from }) => from === l));
  $('above').textContent = [hill && {
    cs: `Kopec ${hill.name} je o ${hill.below} m výše, proto není v nabídce.`,
    en: `${hill.name} is ${hill.below} m higher, so it is not offered.`,
  }, warning, !warning && !roomName() && names[0]?.cost > UNSURE && {
    cs: 'Tento návrh je méně jistý. Pokud se tam používá jiný název, lze ho zadat v ruční úpravě.',
    en: 'This suggestion is less certain. If people there use another name, enter it in the manual edit.',
  }].filter(Boolean).map(translate).join(' ');
  if (edited) render();
  else use(roomName() ?? names[0] ?? { place: '', suffix: '' });
}

function showChoice(name) {
  const option = document.createElement('label');
  const input = document.createElement('input');
  const text = document.createElement('span');
  const code = document.createElement('code');
  const from = document.createElement('small');
  const away = document.createElement('small');
  input.type = 'radio';
  input.name = 'choice';
  input.value = code.textContent = label(name);
  input.oninput = () => choose(name);
  from.textContent = [origin(name), repeats(name)].filter(Boolean).join(', ');
  away.textContent = distance(name);
  text.append(code, from);
  option.append(input, text, away);
  return option;
}

function choose(name) {
  edited = true;
  $('room').value = '';
  use(name);
}

// People pick a room by what it is about, so its own name beats the place.
function roomName() {
  const place = $('room').value;
  return kind() === 'room' && slug(place) ? { place, suffix: '' } : null;
}

const kindOf = type => ORIGIN[type] ? translate(ORIGIN[type]) : '';

// "Harusův kopec, 741 m n. m." or "Nedvědice, obec"
function origin({ from, detail, town }) {
  const { type, name = detail ?? town, elevation } = from;
  const kind = !name.toLowerCase().includes(kindOf(type)) && kindOf(type);
  const above = type === 'peak' && elevation && `${elevation} ${translate({ cs: 'm n. m.', en: 'm a.s.l.' })}`;
  return [name, kind, above].filter(Boolean).join(', ');
}

function distance({ from }) {
  return from.distance ? `${from.distance} m` : from.distance === 0 ? translate({ cs: 'v místě', en: 'at the position' }) : '';
}

function repeats({ namesakes }) {
  return namesakes ? translate({ cs: `v oblasti další ${namesakes}×`, en: `${namesakes} more in the area` }) : '';
}

function use({ place, suffix }) {
  $('place').value = place;
  $('suffix').value = suffix;
  render();
}

// The offered places can be chosen in the map too.
function showPlaces(chosen) {
  places.clearLayers();
  const offered = rules.example ? [] : names.slice(0, shown).filter(({ from }) => from.lat);
  for (const name of offered) {
    const { lat, lon } = name.from;
    const isChosen = label(name) === chosen;
    L.circleMarker([lat, lon], { ...BLUE, radius: isChosen ? 8 : 6, weight: 2, fillColor: isChosen ? BLUE.color : '#fff', fillOpacity: 1, bubblingMouseEvents: false })
      .addTo(places)
      .bindTooltip(document.createTextNode(label(name)), { permanent: isChosen, direction: 'bottom', offset: [0, 6] })
      .on('click', () => choose(name));
    if (isChosen && !map.getBounds().contains([lat, lon])) map.fitBounds([position, [lat, lon]], { padding: [40, 40] });
  }
}

function render() {
  const [place, suffix] = ['place', 'suffix'].map(id => respell($(id).value, rules.letters));
  $('named').hidden = !slug(place) || Boolean(rules.example);
  $('other').hidden = !rules.example;
  document.querySelector('#other code').textContent = rules.example ?? '';
  document.querySelector('#other a').href = rules.source ?? '';
  if (rules.example) $('more').hidden = true;
  const choices = document.querySelectorAll('[name=choice]');
  $('above').hidden = $('edit').hidden = Boolean(rules.example);
  $('choices').hidden = Boolean(rules.example) || !choices.length;
  $('unnamed').hidden = !$('named').hidden || Boolean(rules.example);
  if (!$('unnamed').hidden) $('edit').open = true;
  $('no-area').hidden = Boolean(area) || $('named').hidden;
  $('setup').hidden = $('named').hidden;
  showPlaces(label({ place, suffix }));
  if ($('named').hidden) return;

  const name = nodeName({ country: address.country_code, area: area?.code, place, suffix });
  $('name').textContent = name;
  $('copy').classList.remove('copied');
  const whole = names.find(n => label(n) === label({ place, suffix })) ?? { town: place, detail: suffix };
  // The station has often only the name of the town.
  const detail = whole.detail && whole.detail === whole.town ? `${kindOf(whole.from?.type)} ${whole.detail}`.trim() : whole.detail;
  $('meaning').textContent = [address.country, area?.name, whole.town, detail].filter(Boolean).join(' · ');
  $('length').textContent = translate({ cs: `${name.length} z ${MAX_BYTES} znaků.`, en: `${name.length} of ${MAX_BYTES} characters.` });
  $('cut').hidden = name.endsWith(label({ place, suffix }));
  for (const choice of choices) choice.checked = label({ place, suffix }) === choice.value;
  $('check').hidden = !rules.analyzer;
  $('check').href = `${rules.analyzer}/#/nodes?search=${encodeURIComponent(name)}`;
  $('commands').replaceChildren(...commands(name));
  $('old-firmware').hidden = !regions().length;
  $('steps').replaceChildren(...(rules.steps ?? []).map(step => showStep(step, name)));
}

function showKind() {
  $('fixed').hidden = $('map').inert = kind() === 'companion';
  for (const text of document.querySelectorAll('[data-kind]')) text.hidden = text.dataset.kind !== kind();
  map.invalidateSize();
}

const kind = () => $('kind').value;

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
  const li = document.createElement('li');
  const button = $('help').content.querySelector('button').cloneNode(true);
  button.onclick = () => copy(button, command);
  li.append(button, code, help);
  return li;
}

async function copy(button, text) {
  await navigator.clipboard.writeText(text);
  button.classList.add('copied');
}

function showStep({ title, text, links = [] }, name) {
  const fill = s => s.replaceAll('{name}', name.toLowerCase());
  const step = document.createElement('details');
  step.className = 'more';
  const summary = document.createElement('summary');
  summary.textContent = translate(title);
  const paragraph = document.createElement('p');
  paragraph.textContent = fill(translate(text));
  const anchors = links.map(link => {
    const a = document.createElement('a');
    a.textContent = translate(link);
    a.href = fill(link.url);
    a.target = '_blank';
    return a;
  });
  step.append(summary, paragraph, ...anchors);
  return step;
}

function goTo(there) {
  map.fitBounds(L.latLng(there).toBounds(2 * RADIUS));
  pick(there);
}

// A click always moves the pin. The first of a double click waits, that one only zooms.
map.on('click', ({ latlng }) => {
  clearTimeout(click);
  click = setTimeout(() => {
    const { lat, lng } = latlng.wrap();
    if (map.getZoom() < CLOSE) goTo({ lat, lon: lng });
    else pick({ lat, lon: lng });
  }, 250);
});
map.on('dblclick', () => clearTimeout(click));
marker.on('dragend', () => {
  const { lat, lng } = marker.getLatLng().wrap();
  pick({ lat, lon: lng });
});

$('country').onchange = async () => {
  turn++; // stops a search that is still running
  position = null;
  $('loading').hidden = $('result').hidden = $('setup').hidden = true;
  marker.remove();
  places.clearLayers();
  await selectCountry($('country').value);
  setLanguage(languageChosen ?? rules.lang);
  updateLink();
  showCountry();
};

$('lang').onchange = () => {
  languageChosen = $('lang').value;
  setLanguage(languageChosen);
  updateLink();
  if (!$('result').hidden) suggest();
};

// The first field would get the focus and look as if it was already being changed.
function openSettings() {
  $('settings').showModal();
  $('settings').focus();
}

$('region').onclick = openSettings;
$('settings').onclick = ({ target }) => {
  if (target === $('settings')) $('settings').close(); // next to the window
};
$('settings').onclose = () => {
  save();
  updateLink();
};

$('kind').onchange = () => {
  edited = false;
  showKind();
  if (!$('result').hidden) suggest();
};

$('locate').onclick = () => {
  const mine = ++turn;
  position = null;
  showLoading('here');
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (mine !== turn) return;
    const there = { lat: coords.latitude, lon: coords.longitude };
    if (coords.accuracy <= RADIUS) return goTo(there);
    showError('rough'); // a phone may give only this
    map.fitBounds(L.latLng(there).toBounds(2 * coords.accuracy));
  }, error => {
    if (mine === turn) showError(error.code === error.PERMISSION_DENIED ? 'denied' : 'unlocated');
  }, { timeout: 15000, maximumAge: 60000 });
};

$('search').onsubmit = async event => {
  event.preventDefault();
  const text = $('position').value;
  $('position').blur(); // the keyboard of a phone covers the map
  const mine = ++turn;
  position = null;
  showLoading('place');
  try {
    const there = parsePosition(text) ?? await findPlace(text);
    if (mine !== turn) return;
    if (there) goTo(there);
    else showError('failed');
  } catch (err) {
    console.error(err);
    if (mine === turn) showError('offline');
  }
};

$('more').onclick = () => {
  shown += 20;
  suggest();
};
for (const radio of document.querySelectorAll('[name=exact]')) radio.onchange = suggest;

$('copy').onclick = () => copy($('copy'), $('name').textContent);

$('edit').oninput = () => edited = true;
$('area').oninput = event => {
  event.stopPropagation(); // it is not the name that was edited
  const code = levels($('area').value);
  area = code ? { code } : null;
  suggest();
};
$('room').oninput = () => {
  edited = false;
  suggest();
};
$('result').oninput = render;
start();
