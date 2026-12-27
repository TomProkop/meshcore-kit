// The names offered for a place and the one that is chosen.
import { BELOW_SUMMIT, UNSURE, label, levels, nodeName, pageName, respell, slug, suggestNames } from '../name.js';

// Whoever shifts the position does not want the street in the name either.
const suggest = ({ address, area, landmarks, rules, namesakes }, isExact = true) =>
  suggestNames(isExact ? address : { ...address, road: undefined }, area, landmarks, { ...rules, namesakes });

// The municipality and the hill can have the same name as another one.
export function placesToCheck(place) {
  if (!place.rules.town) return [];
  return suggest(place).filter(n => !n.suffix).map(({ town, from }) => from.name ? from : { ...place.point, name: town, type: 'settlement' });
}

// What somebody has changed about the suggestion: "edit" of the name, a typed code
// of the area, the number of offered names.
export const UNCHANGED = { edit: null, areaCode: '', shown: 6 };

export function chooseName(place, { kind, isExact, room, edit, areaCode, shown }, t) {
  const { address, rules, landmarks, missing } = place;
  const typedArea = levels(areaCode);
  const area = place.area ?? (typedArea ? { code: typedArea } : null);
  const names = rules.example ? [] : suggest({ ...place, area }, isExact);

  // People pick a room by what it is about, so its own name beats the place.
  const own = kind === 'room' && slug(room) ? { place: room, suffix: '' } : null;
  const typed = edit ?? own ?? names[0] ?? { place: '', suffix: '' };
  const [first, suffix] = [typed.place, typed.suffix].map(text => respell(text, rules.letters));
  const chosen = label({ place: first, suffix });
  const isNamed = Boolean(slug(first)) && !rules.example;
  const name = isNamed ? nodeName({ country: address.country_code, area: area?.code, place: first, suffix }) : '';

  const kindOf = type => t(`origin.${type}`) ?? '';
  const whole = names.find(n => label(n) === chosen) ?? { town: first, detail: suffix };
  // The station has often only the name of the town.
  const detail = whole.detail && whole.detail === whole.town ? `${kindOf(whole.from?.type)} ${whole.detail}`.trim() : whole.detail;
  const hill = landmarks.find(l => l.below > BELOW_SUMMIT && !names.some(({ from }) => from === l));

  return {
    name,
    page: pageName(name, address.country_code, area?.code),
    area,
    typed,
    meaning: [address.country, area?.name, whole.town, detail].filter(Boolean).join(' · '),
    isCut: isNamed && !name.endsWith(chosen),
    choices: names.slice(0, shown).map(n => ({ ...describe(n, kindOf, t), label: label(n), isChosen: label(n) === chosen, place: n.place, suffix: n.suffix })),
    more: Math.max(names.length - shown, 0),
    notes: [
      hill && t('choices.higher', { name: hill.name, height: hill.below }),
      missing ? t(`choices.${missing}`) : !own && names[0]?.cost > UNSURE && t('choices.unsure'),
    ].filter(Boolean),
    // Room servers do not relay unless told to, so regions are for repeaters.
    regions: kind === 'repeater' && area ? (rules.regions ?? []).map(region => region.replace('{area}', area.code.toLowerCase())) : [],
  };
}

// "Harusův kopec, 741 m n. m." or "Nedvědice, obec"
function describe({ from, detail, town, namesakes }, kindOf, t) {
  const { type, name = detail ?? town, elevation, distance, lat, lon } = from;
  const kind = !name.toLowerCase().includes(kindOf(type)) && kindOf(type);
  return {
    origin: [
      name,
      kind,
      type === 'peak' && elevation && t('choices.height', { height: elevation }),
      namesakes && t('choices.repeats', { count: namesakes }),
    ].filter(Boolean).join(', '),
    distance: distance ? `${distance} m` : distance === 0 ? t('choices.here') : '',
    at: lat ? { lat, lon } : null,
  };
}

export function commandsFor(name, { lat, lon }, regions, t) {
  return [
    { command: `set name ${name}`, help: t('commands.name') },
    { command: `set lat ${lat.toFixed(4)}`, help: t('commands.lat') },
    { command: `set lon ${lon.toFixed(4)}`, help: t('commands.lon') },
    ...regions.map(region => ({ command: `region put ${region}`, help: t('commands.region', { region: region.split(' ')[0] }) })),
    ...regions.length ? [{ command: 'region save', help: t('commands.save') }] : [],
  ];
}
