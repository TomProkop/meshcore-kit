import { createContext, useContext } from 'react';

// Opens a window of this page, links to them look like "#about".
export const OpenWindow = createContext(() => {});

export function Link({ href, children, ...rest }) {
  const open = useContext(OpenWindow);
  if (!href.startsWith('#')) return <a href={href} target="_blank" rel="noreferrer" {...rest}>{children}</a>;
  return <a href={href} onClick={event => { event.preventDefault(); open(href.slice(1)); }} {...rest}>{children}</a>;
}

// A text with [links](https://…) and `code`. Short Czech words and units do not
// stay alone at the end or beginning of a line.
export function Text({ children }) {
  const parts = children
    .replace(/(?<=(^|\s)[kvszouai]) /gi, '\u00a0')
    .replace(/(?<=\d) (?=%|k?m\b)/g, '\u00a0')
    .split(/(\[[^\]]+\]\([^)]+\)|`[^`]+`)/);
  return parts.map((part, i) => {
    const [, name, href] = part.match(/^\[(.+)\]\((.+)\)$/) ?? [];
    if (href) return <Link key={i} href={href}><Text>{name}</Text></Link>;
    if (/^`.+`$/.test(part)) return <code key={i}>{part.slice(1, -1)}</code>;
    return part;
  });
}
