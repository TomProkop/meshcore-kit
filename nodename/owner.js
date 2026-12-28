// The contact of the operator for "set owner.info", by ../owner-info.md.

export const MAX_OWNER_BYTES = 119; // the firmware cuts the rest without a word

const bare = text => text.replace(/^https?:\/\//i, '').replace(/\/$/, '');

// Each returns the part as it is written into the text, or null if it is not one. It is clear
// from the text alone which service a contact belongs to, "@name" could be any.
export const OWNER_PARTS = {
  name: text => text.replace(/\s*\|\s*/g, ' '),
  email: text => /^[^\s@|]+@[^\s@|]+\.[^\s@|.]+$/.test(text) ? text : null,
  telegram: text => {
    const [, user] = bare(text).match(/^(?:t\.me\/|@)?(\w{4,32})$/i) ?? [];
    return user ? `t.me/${user}` : null;
  },
  discord: text => {
    const [, user] = text.match(/^(?:discord:\s*|@)?([\w.]{2,32})$/i) ?? [];
    return user ? `Discord: ${user}` : null;
  },
};

// "Parts" are the names of the parts in the order of the country, "filled" what somebody has
// written. Without a contact there is no text, a name alone does not help anybody to reach them.
export function ownerInfo(parts, filled) {
  const written = parts.map(part => [part, (filled[part] ?? '').trim()]).filter(([, text]) => text);
  const read = written.map(([part, text]) => [part, OWNER_PARTS[part](text)]);
  const wrong = read.filter(([, text]) => !text).map(([part]) => part);
  const contacts = read.filter(([part, text]) => part !== 'name' && text).map(([, text]) => text);
  const text = read.map(([, text]) => text).filter(Boolean).join('|');
  const isLong = new TextEncoder().encode(text).length > MAX_OWNER_BYTES;
  return {
    text: contacts.length && !wrong.length && !isLong ? text : '',
    name: (filled.name ?? '').trim(),
    contacts,
    wrong,
    problem: isLong ? 'long' : written.length && !wrong.length && !contacts.length ? 'noContact' : null,
  };
}
