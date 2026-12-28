import { useEffect, useState } from 'react';

const WINDOWS = ['about', 'add', 'contact', 'embed', 'settings'];
const read = () => ({
  opened: WINDOWS.find(name => location.hash === `#${name}`) ?? null,
  step: history.state?.step ?? 0,
});

// The open window and the step are in the history, the back button
// returns from them. Only a window has a link, a step would need the position.
export function useNavigation(query) {
  const [current, setCurrent] = useState(() => {
    history.replaceState({ ...history.state, step: 0 }, ''); // nothing is found after a reload
    return read();
  });

  useEffect(() => {
    const update = () => setCurrent(read());
    addEventListener('popstate', update);
    return () => removeEventListener('popstate', update);
  }, []);

  useEffect(() => {
    if (query !== null) history.replaceState(history.state, '', query + location.hash);
  }, [query, current]);

  const { opened, step } = current;
  return {
    opened,
    step,
    open: name => {
      if (opened) history.replaceState(history.state, '', `#${name}`);
      else history.pushState({ step, isOurs: true }, '', `#${name}`);
      setCurrent(read());
    },
    close: () => {
      if (history.state?.isOurs) return history.back();
      history.replaceState({ step }, '', location.pathname + location.search);
      setCurrent(read());
    },
    // "From" is 0 if another place was found since the last step.
    goTo: (next, from) => {
      if (next < from) return history.go(next - from);
      history.replaceState({ ...history.state, step: from }, '');
      for (let i = from + 1; i <= next; i++) history.pushState({ step: i }, '');
      setCurrent(read());
    },
  };
}
