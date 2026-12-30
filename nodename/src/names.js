// The names offered for a place and the one that is chosen.
import { BELOW_SUMMIT, UNSURE, label, levels, nameHead, nodeName, pageName, respell, slug, suggestNames, townOf } from '../name.js';
import { hasNode } from './nodes.js';

const suggest = ({ address, area, landmarks, rules, namesakes }) => suggestNames(address, area, landmarks, { ...rules, namesakes });

// The municipality and the hill can have the same name as another one.
export function placesToCheck(place) {
  if (!place.rules.town) return [];
  return suggest(place).filter(n => !n.suffix).map(({ town, from }) => from.name ? from : { ...place.point, name: town, type: 'settlement' });
}

// What somebody has done about the name: "edit" is the chosen or typed one, "room"
// the own name of a room and "roomTown" if the town is in front of it, by the rules of
// the country until somebody decides. A node with "keepsName" has a name already. Then a
// typed code of the area and the number of offered names.
export const UNCHANGED = { edit: null, keepsName: false, room: '', roomTown: null, areaCode: '', shown: 6 };

const PLAIN = ['town', 'quarter'];

// The town and what is around it, outside settlements only the latter.
export function whereIs({ address, area }) {
  const around = area?.name ?? address.state ?? address.region ?? address.county;
  return [...new Set([townOf(address), around, address.country].filter(Boolean))];
}

// "Nodes" are those in the network, undefined before they are loaded and null if nobody has told.
export function chooseName(place, { kind, room, roomTown, edit, keepsName, areaCode, shown }, nodes, t) {
  const { address, rules, landmarks, missing } = place;
  const typedArea = levels(areaCode);
  const area = place.area ?? (typedArea ? { code: typedArea } : null);
  // People pick a room by what it is about, so the places around are only for repeaters.
  const isRoom = kind === 'room';
  const suggested = suggest({ ...place, area });
  const names = isRoom ? [] : suggested;
  const inTown = suggested.find(n => n.suffix);
  const hasTown = Boolean(isRoom && inTown && (roomTown ?? rules.roomTown));
  const picked = !isRoom ? !keepsName && edit || null : hasTown ? { place: inTown.place, suffix: room } : { place: room, suffix: '' };
  // Editing starts with the town alone, no suggestion is taken for somebody.
  const typed = picked ?? { place: inTown?.place ?? '', suffix: '' };
  const [first, suffix] = [typed.place, typed.suffix].map(text => respell(text, rules.letters));
  const short = label({ place: first, suffix });
  const isNamed = Boolean(picked && slug(hasTown ? suffix : first));
  const join = (place, suffix) => nodeName({ country: address.country_code, area: area?.code, place, suffix });
  const name = isNamed ? join(first, suffix) : '';

  const isTaken = name => Boolean(nodes && hasNode(nodes, name));

  const kindOf = type => t(`origin.${type}`) ?? '';
  const whole = names.find(n => label(n) === short) ?? { town: hasTown ? inTown.town : first, detail: suffix };
  // The station has often only the name of the town.
  const detail = whole.detail && whole.detail === whole.town ? `${kindOf(whole.from?.type)} ${whole.detail}`.trim() : whole.detail;
  // The town without a place is always there for those who do not want to say more.
  const plain = names.find(({ suffix, from }) => !suffix && !from.name && PLAIN.includes(from.type));
  const offered = names.slice(0, shown);
  if (plain && !offered.includes(plain)) offered.push(plain);

  const hill = landmarks.find(l => l.below > BELOW_SUMMIT && !names.some(({ from }) => from === l));

  return {
    name,
    use: nodes === undefined ? 'checking' : !nodes ? 'unknown' : isTaken(name) ? 'taken' : 'free',
    keepsName: !isRoom && keepsName,
    head: nameHead(address.country_code, area?.code),
    where: [whole.town, whole.detail !== whole.town && whole.detail].filter(Boolean).join(', '),
    label: name.slice(nameHead(address.country_code, area?.code).length),
    page: pageName(name, address.country_code, area?.code),
    area,
    typed,
    room: { town: isRoom && inTown ? inTown.town : '', hasTown },
    // Without a name what is before it, so that it is clear how much is left.
    length: isNamed ? name.length : (slug(first) ? join(first, 'X') : join('X')).length - 1,
    parts: isNamed ? partsOf(name, { country: address.country, code: address.country_code, area, town: whole.town, detail, isTown: !isRoom && !whole.from?.name }) : [],
    isCut: isNamed && !name.endsWith(short),
    choices: offered.map(n => ({ ...describe(n, n === plain ? () => t('choices.plain') : kindOf, t), isTaken: isTaken(join(n.place, n.suffix)), label: label(n), isChosen: isNamed && label(n) === short, place: n.place, suffix: n.suffix })),
    more: names.length - offered.length,
    notes: isRoom ? [] : [
      hill && t('choices.higher', { name: hill.name, height: hill.below }),
      missing ? t(`choices.${missing}`) : names[0]?.cost > UNSURE && t('choices.unsure'),
    ].filter(Boolean),
    // Room servers do not relay unless told to, so regions are for repeaters.
    regions: !isRoom && area ? (rules.regions ?? []).map(region => region.replace('{area}', area.code.toLowerCase())) : [],
  };
}

// What the name consists of and what each part stands for, "VYS" for Kraj Vysočina.
function partsOf(name, { country, code, area, town, detail, isTown }) {
  const head = nameHead(code, area?.code);
  const [first, ...rest] = name.slice(head.length).split('-');
  return [
    { type: 'country', text: code.toUpperCase(), meaning: country },
    { type: 'area', text: head.slice(code.length + 1, -1), meaning: area?.name },
    { type: rest.length || isTown ? 'town' : 'place', text: first, meaning: town },
    { type: 'place', text: rest.join('-'), meaning: detail },
  ].filter(part => part.text);
}

// "Harusův kopec, 741 m n. m." or "Nedvědice, obec"
function describe({ from, detail, town, namesakes }, kindOf, t) {
  const { type, elevation, distance, lat, lon } = from;
  const own = from.name ?? detail ?? town;
  // "U Červené lišky (U Srpů)" and "Moravský Krumlov (Pošta)", so that it is clear what the name comes from.
  const name = detail && !own.toLowerCase().includes(detail.toLowerCase()) ? `${own} (${detail})` : own;
  const kind = !name.toLowerCase().includes(kindOf(type)) && kindOf(type);
  return {
    title: name,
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

export function commandsFor(name, { lat, lon }, owner, regions, t) {
  return [
    ...name ? [{ command: `set name ${name}`, help: t('commands.name') }] : [],
    { command: `set lat ${lat.toFixed(4)}`, help: t('commands.lat') },
    { command: `set lon ${lon.toFixed(4)}`, help: t('commands.lon') },
    ...owner ? [{ command: `set owner.info ${owner}`, help: t('commands.owner') }] : [],
    ...regions.map(region => ({ command: `region put ${region}`, help: t('commands.region', { region: region.split(' ')[0] }) })),
    ...regions.length ? [{ command: 'region save', help: t('commands.save') }] : [],
  ];
}
