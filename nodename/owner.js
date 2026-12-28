// The contact of the operator for "set owner.info", by ../owner-info.md.

export const MAX_OWNER_BYTES = 119; // the firmware cuts the rest without a word

// One contact as it is written into the text, or null if the text does not tell which
// service it belongs to. "@name" and "name" could be any.
export function readContact(text) {
  if (/^[^\s@:/]+@[^\s@:/]+\.[^\s@:/.]+$/.test(text)) return text; // name@example.org
  const link = text.match(/^(https?:\/\/)?([\w-]+(?:\.[\w-]+)+(?::\d+)?(\/\S+)?)\/?$/i);
  if (link && (link[1] || link[3])) return link[2].replace(/\/$/, ''); // t.me/name
  const [, service, name] = text.match(/^(\p{L}[\p{L} ]*?)\s*:\s*([^\s/].*)$/u) ?? [];
  return service ? `${service}: ${name}` : null; // Discord: name
}

const split = text => (text ?? '').split(/[|,;\n]/).map(part => part.trim()).filter(Boolean);

// "Parts" are "name" and "contact" in the order of the country, "filled" what somebody has
// written. Without a contact there is no text, a name alone does not help anybody to reach them.
export function ownerInfo(parts, filled) {
  const name = split(filled.name).join(' ');
  const read = split(filled.contact).map(readContact);
  const contacts = read.filter(Boolean);
  const text = parts.flatMap(part => part === 'name' ? name || [] : contacts).join('|');
  const problem = read.includes(null) ? 'unclear'
    : name && !contacts.length ? 'noContact'
    : new TextEncoder().encode(text).length > MAX_OWNER_BYTES ? 'long' : null;
  return { text: contacts.length && !problem ? text : '', name, contacts, problem };
}
