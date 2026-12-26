import { useEffect, useState } from 'react';

const WINDOWS = ['about', 'add', 'settings'];
const current = () => WINDOWS.find(name => location.hash === `#${name}`) ?? null;

// The open window is in the address, so it has a link and the back button of
// a phone closes it.
export function useWindow(query) {
  const [name, setName] = useState(current);

  useEffect(() => {
    const read = () => setName(current());
    addEventListener('popstate', read);
    return () => removeEventListener('popstate', read);
  }, []);

  useEffect(() => {
    if (query !== null) history.replaceState(history.state, '', query + location.hash);
  }, [query, name]);

  return {
    name,
    open: next => {
      if (current()) history.replaceState(history.state, '', `#${next}`);
      else history.pushState({ isOurs: true }, '', `#${next}`);
      setName(next);
    },
    close: () => {
      if (history.state?.isOurs) return history.back();
      history.replaceState(null, '', location.pathname + location.search);
      setName(null);
    },
  };
}
