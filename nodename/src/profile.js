// What a community keeps about each repeater, on its wiki or elsewhere.

// The fields are the same everywhere, a country chooses some of them. Labels are in the texts.
export const PROFILE_FIELDS = ['where', 'status', 'device', 'antenna', 'power', 'firmware', 'coverage'];
// The rest describes the repeater, it stays when somebody chooses another place for it.
export const PLACE_FIELDS = ['where', 'coverage'];

// Known from the name and the place, the rest somebody writes into the form.
export function knownValues({ name, page, where, area, regions }, { lat, lon }, owner) {
  return {
    name, page, where,
    area: area?.code,
    position: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
    admin: owner.name,
    contact: owner.contacts.join(', '),
    regions: ['*', ...regions.map(region => region.split(' ')[0])],
    date: new Date().toLocaleDateString('sv'), // 2026-12-31
  };
}

// Without "{text}" in the address the site cannot be given the text, it is copied by hand.
export function profileText({ template, url }, known, filled) {
  const values = { ...known, ...filled };
  const list = key => [values[key] ?? ''].flat()
    .map(value => value.trim().replace(/\s*\|\s*/g, ', ')) // it would be another cell of a table
    .filter(Boolean);
  // Markup around a list goes around each item, ''{regions}'' is ''*'', ''cz''.
  const fill = part => part.replace(/([`'*]*)\{(\w+)\}\1/g, (all, mark, key) => list(key).map(value => mark + value + mark).join(', '));
  const isKnown = part => [...part.matchAll(/\{(\w+)\}/g)].every(([, key]) => list(key).length);
  const text = template.filter(isKnown).map(fill).join('\n');
  return {
    text,
    isPrefilled: url.includes('{text}'),
    url: url.replace('{page}', known.page).replace('{text}', () => encodeURIComponent(`${text}\n`)),
  };
}
