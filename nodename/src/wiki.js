// The page of a repeater on the wiki of the country.

// "Filled" is what somebody has written, the rest is known from the name and place.
export function wikiPage({ template, url }, { name, page, where, regions }, filled) {
  const values = {
    name, page, where,
    regions: ['*', ...regions.map(region => region.split(' ')[0])].map(region => `''${region}''`).join(', '),
    date: new Date().toLocaleDateString('sv'), // 2026-12-31
    ...filled,
  };
  const valueOf = key => (values[key] ?? '').trim().replace(/\s*\|\s*/g, ', '); // it would be another cell of the table
  const fill = text => text.replace(/\{(\w+)\}/g, (all, key) => valueOf(key));
  const isKnown = part => [...part.matchAll(/\{(\w+)\}/g)].every(([, key]) => valueOf(key));
  const text = template.filter(isKnown).map(fill).join('\n');
  return { text, url: url.replace('{page}', page).replace('{text}', () => encodeURIComponent(`${text}\n`)) };
}
