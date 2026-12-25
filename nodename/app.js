const GEOCODER = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=und';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const lang = params.get('lang') ?? (/^(cs|sk)/.test(navigator.language) ? 'cs' : 'en');
document.documentElement.lang = lang;

const map = L.map('map').setView([49, 14], 4);
const marker = L.marker([0, 0]);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

let position, address, areas;
let rules = {}; // of the selected country

const translate = texts => texts[lang] ?? texts.en ?? Object.values(texts)[0];

function flag(country) {
  return country.toUpperCase().replace(/./g, c => String.fromCodePoint(c.charCodeAt(0) + 0x1F1A5));
}

async function listCountries() {
  const codes = await (await fetch('../countries/index.json')).json();
  const names = new Intl.DisplayNames(lang, { type: 'region' });
  const options = codes.map(code => new Option(`${flag(code)} ${names.of(code.toUpperCase())}`, code));
  $('country').append(...options, new Option(lang === 'cs' ? '🌍 jiná' : '🌍 other', ''));

  const home = params.get('country') ?? new Intl.Locale(navigator.language).maximize().region.toLowerCase();
  await selectCountry(home);
  if (!position && rules.center) map.setView(rules.center, 7);
}

async function selectCountry(code) {
  $('country').value = code;
  if (!$('country').value) $('country').value = '';
  const { value } = $('country');
  rules = value ? await (await fetch(`../countries/${value}.json`)).json() : {};
}

async function getAddress({ lat, lon }) {
  const res = await fetch(`${GEOCODER}&lat=${lat}&lon=${lon}`);
  const place = await res.json();
  if (!place.address?.country_code) throw new Error(place.error ?? 'No country here');
  return place.address;
}

async function pick(picked) {
  position = picked;
  marker.setLatLng(picked).addTo(map);
  $('result').hidden = $('failed').hidden = true;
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

  areas = [findArea(address, rules.areas), findArea(address, rules.districts)].filter(Boolean);
  $('area').value = areas.map(a => a.code).join('-');
  $('ask-area').hidden = areas.length > 0;
  $('place').value = suggestPlace(address, areas);
  $('key').value = '';
  $('result').hidden = false;
  render();
}

function render() {
  const area = $('area').value.trim();
  const place = $('place').value;
  const key = $('key').validity.valid ? $('key').value : '';
  $('named').hidden = !area || !slug(place);
  $('unnamed').hidden = !$('named').hidden;
  if ($('named').hidden) return;

  const name = nodeName({ country: address.country_code, area, place, key });
  $('name').textContent = name;
  $('meaning').textContent = [address.country, ...areas.map(a => a.name), place].join(' · ');
  $('cut').hidden = name.includes(slug(place));
  for (const link of document.querySelectorAll('.check')) {
    link.hidden = !rules.analyzer;
    link.href = `${rules.analyzer}/#/nodes?search=${name}`;
  }
  $('commands').replaceChildren(...commands(name));
  $('steps').replaceChildren(...(rules.steps ?? []).flatMap((step, i) => showStep(step, i + 4, name)));
}

function commands(name) {
  const rows = [row('name', `set name ${name}`)];
  if ($('share').checked) {
    rows.push(row('lat', `set lat ${position.lat.toFixed(4)}`), row('lon', `set lon ${position.lon.toFixed(4)}`));
  }
  for (const template of rules.regions ?? []) {
    const region = template.replace('{area}', areas[0]?.code.toLowerCase());
    rows.push(row('region', `region put ${region}`, region.split(' ')[0]));
  }
  if (rules.regions) rows.push(row('save', 'region save'));
  return rows;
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

function showStep({ title, text, links = [] }, number, name) {
  const fill = s => s.replaceAll('{name}', name.toLowerCase());
  const heading = document.createElement('h2');
  heading.textContent = `${number}. ${translate(title)}`;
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
  if (rules.center) map.setView(rules.center, 7);
};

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
listCountries();
