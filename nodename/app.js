const NOMINATIM = 'https://nominatim.openstreetmap.org';
const STATUS = {
  agreed: { cs: 'schváleno místní komunitou', en: 'agreed by the local community' },
  common: { cs: 'běžně používané', en: 'commonly used' },
  proposed: { cs: 'návrh', en: 'proposal' },
};

const TITLE = { cs: 'Generátor jmen zařízení MeshCore', en: 'MeshCore node name generator and repeater naming convention' };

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
const page = document.documentElement;

const map = L.map('map');
const marker = L.marker([0, 0]);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const hills = L.layerGroup().addTo(map);
let position, shifted, address, area, landmarks, namesakes, shown, edited;
let defaults, languages, country = {}, rules = {}, names = [], warning;
let turn = 0; // of the last search, a late answer to an older one is ignored

const translate = texts => texts[page.lang] ?? texts.en ?? Object.values(texts)[0];

function flag(country) {
  return country.toUpperCase().replace(/./g, c => String.fromCodePoint(c.charCodeAt(0) + 0x1F1A5));
}

function setLanguage(lang) {
  page.lang = lang;
  document.title = translate(TITLE);
  document.querySelector('[name=description]').content = document.querySelector(`#summary [lang=${lang}]`).textContent;
  document.querySelector('[rel=canonical]').href = document.querySelector(`[hreflang=${lang}]`).href;
  const names = new Intl.DisplayNames(lang, { type: 'region' });
  for (const option of $('country').options) {
    option.text = option.value
      ? `${flag(option.value)} ${names.of(option.value.toUpperCase())}`
      : translate({ cs: '🌍 jiná země', en: '🌍 other country' });
  }
  showStatus();
  showKind();
}

function showStatus() {
  if (!rules.status) return;
  $('status').textContent = translate(STATUS[rules.status]);
  $('status').href = rules.source;
}

// Asks for a new version every time, an old one from the cache may not fit the script.
const read = async name => (await fetch(`../countries/${name}.json`, { cache: 'no-cache' })).json();

const readWords = language => languages.includes(language) ? read(`words/${language}`) : {};

async function start() {
  const { offered, own, ...index } = await read('index');
  ({ languages } = index);
  defaults = await read('default');
  $('country').append(...['', ...offered, ...own].map(code => new Option(code, code)));
  for (const code of own) document.querySelector(`#country [value=${code}]`).hidden = true;
  await selectCountry(params.get('country') ?? new Intl.Locale(navigator.language).maximize().region.toLowerCase());
  setLanguage(/^(cs|en)$/.test(params.get('lang')) ? params.get('lang') : rules.lang);
  showCountry();
}

async function selectCountry(code) {
  const known = [...$('country').options].some(option => option.value === code);
  $('country').value = known ? code : '';
  country = $('country').value ? await read(code) : {};
  rules = applyRules(defaults, country);

  $('own-rules').hidden = !$('country').value;
  $('default-rules').hidden = !$('own-rules').hidden;
  $('file').textContent = `countries/${code}.json`;
  $('file').href = `https://github.com/TomProkop/meshcore-kit/blob/master/countries/${code}.json`;
  showStatus();
  showKind();
  for (const link of document.querySelectorAll('[data-guide]')) {
    link.href = rules.guides?.[link.dataset.guide] ?? '';
    link.closest('p').hidden = !rules.guides?.[link.dataset.guide];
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
  for (const id of ['result', 'setup', 'failed', 'offline', 'denied', 'unlocated']) $(id).hidden = true;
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
  showLoading('town');
  hills.clearLayers();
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
  showHills();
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
  document.querySelector('#choices div').replaceChildren(...names.slice(0, shown).map(name => {
    const option = document.createElement('label');
    const input = document.createElement('input');
    const code = document.createElement('code');
    const from = document.createElement('small');
    option.className = 'option';
    input.type = 'radio';
    input.name = 'choice';
    input.value = code.textContent = label(name);
    from.textContent = [origin(name), repeats(name)].filter(Boolean).join(', ');
    option.append(input, code, from);
    input.oninput = () => {
      edited = true;
      $('room').value = '';
      use(name);
    };
    return option;
  }));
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

// People pick a room by what it is about, so its own name beats the place.
function roomName() {
  const place = $('room').value;
  return kind() === 'room' && slug(place) ? { place, suffix: '' } : null;
}

const kindOf = type => ORIGIN[type] ? translate(ORIGIN[type]) : '';

// "Harusův kopec, 120 m, 741 m n. m." or "Nedvědice, obec"
function origin({ from, detail, town }) {
  const { type, name = detail ?? town, elevation, distance } = from;
  const kind = name.toLowerCase().includes(kindOf(type)) ? '' : kindOf(type);
  const away = distance ? `${distance} m` : distance === 0 && translate({ cs: 'v místě', en: 'at the position' });
  const above = type === 'peak' && elevation && `${elevation} ${translate({ cs: 'm n. m.', en: 'm a.s.l.' })}`;
  return [name, [kind, away].filter(Boolean).join(' '), above].filter(Boolean).join(', ');
}

function repeats({ namesakes }) {
  return namesakes ? translate({ cs: `v oblasti další ${namesakes}×`, en: `${namesakes} more in the area` }) : '';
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
  $('setup').hidden = document.querySelector('#where .next').hidden = $('named').hidden;
  document.querySelector('#where output').textContent = '';
  if ($('named').hidden) return;

  const name = nodeName({ country: address.country_code, area: area?.code, place, suffix });
  $('name').textContent = document.querySelector('#where output').textContent = name;
  $('copy').className = '';
  const whole = names.find(n => label(n) === label({ place, suffix })) ?? { town: place, detail: suffix };
  // The station has often only the name of the town.
  const detail = whole.detail && whole.detail === whole.town ? `${kindOf(whole.from?.type)} ${whole.detail}`.trim() : whole.detail;
  $('meaning').textContent = [address.country, area?.name, whole.town, detail].filter(Boolean).join(' · ');
  $('length').textContent = `${name.length}/${MAX_BYTES}`;
  $('cut').hidden = name.endsWith(label({ place, suffix }));
  for (const choice of choices) choice.checked = label({ place, suffix }) === choice.value;
  $('check').hidden = !rules.analyzer;
  $('check').href = `${rules.analyzer}/#/nodes?search=${encodeURIComponent(name)}`;
  $('commands').replaceChildren(...commands(name));
  $('old-firmware').hidden = !regions().length;
  $('steps').replaceChildren(...(rules.steps ?? []).map(step => showStep(step, name)));
}

function showKind() {
  const [country] = $('country').selectedOptions;
  document.querySelector('#what output').textContent = `${country.text}, ${kind()}`;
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
  const li = document.createElement('li');
  const button = $('help').content.querySelector('button').cloneNode(true);
  button.onclick = () => copy(button, command);
  li.append(button, code, help);
  return li;
}

async function copy(button, text) {
  await navigator.clipboard.writeText(text);
  button.className = 'copied';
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
  turn++; // stops a search that is still running
  position = null;
  $('loading').hidden = $('result').hidden = $('setup').hidden = true;
  marker.remove();
  await selectCountry($('country').value);
  setLanguage(rules.lang);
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
    edited = false;
    showKind();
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

$('locate').onclick = () => {
  const mine = ++turn;
  position = null;
  showLoading('here');
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (mine === turn) goTo({ lat: coords.latitude, lon: coords.longitude });
  }, error => {
    if (mine === turn) showError(error.code === error.PERMISSION_DENIED ? 'denied' : 'unlocated');
  }, { timeout: 15000, maximumAge: 60000 });
};

$('search').onsubmit = async event => {
  event.preventDefault();
  const text = $('position').value;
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
