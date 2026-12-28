// The contact of the operator for "set owner.info", by ../owner-info.md.

export const MAX_OWNER_BYTES = 119; // the firmware cuts the rest without a word

const link = text => text.match(/^(?:https?:\/\/)?([\w-]+(?:\.[\w-]+)+(?::\d+)?(?:\/[^\s|]+)?)\/?$/i)?.[1].replace(/\/$/, '');
const on = (site, text) => link(text)?.startsWith(`${site}/`) ? link(text) : null;
const named = (service, name) => name ? `${service}: ${name}` : null;

// Each returns the contact as it is written into the text, or null if it is not one. It is
// clear from the text alone which service it is, "@name" could be any.
export const SERVICES = {
  email: text => /^[^\s@|]+@[^\s@|]+\.[^\s@|.]+$/.test(text) ? text : null,
  discord: text => named('Discord', text.match(/^@?([\w.]{2,32})$/)?.[1]),
  telegram: text => {
    const name = (on('t.me', text)?.slice(5) ?? text).match(/^@?(\w{4,32})$/)?.[1];
    return name ? `t.me/${name}` : null;
  },
  signal: text => on('signal.me', text) ?? named('Signal', text.match(/^@?(\w{3,32}\.\d{2,})$/)?.[1]),
  matrix: text => on('matrix.to', text) ?? named('Matrix', text.match(/^@[^\s:|]+:[^\s|]+$/)?.[0]),
  web: text => link(text) ?? null,
  other: text => {
    const [, service, name] = text.match(/^(\p{L}[\p{L} ]*?)\s*:\s*([^\s/|][^|]*)$/u) ?? [];
    return named(service, name);
  },
};

export const readContact = (service, text) => SERVICES[service](text.trim());

// "Parts" are "name" and "contact" in the order of the country, "contacts" are already read.
// Without a contact there is no text, a name alone does not help anybody to reach them.
export function ownerInfo(parts, { name: written = '', contacts = [] }) {
  const name = written.replace(/\s*\|\s*/g, ' ').trim();
  const text = parts.flatMap(part => part === 'name' ? name || [] : contacts).join('|');
  const length = new TextEncoder().encode(text).length;
  const problem = name && !contacts.length ? 'noContact' : length > MAX_OWNER_BYTES ? 'long' : null;
  return { text: contacts.length && !problem ? text : '', length, name, contacts, problem };
}
