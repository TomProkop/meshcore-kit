import { useRef, useState } from 'react';
import { RADIUS } from '../landmarks.js';
import { parsePosition } from '../name.js';
import { explore, findPlace } from './search.js';

const TWO_NUMBERS = /^\s*-?\d+(\.\d+)?\s*[,;]\s*-?\d+(\.\d+)?\s*$/; // not a place, a position out of range

// One search at a time, a newer one stops the older one. "View" is where the map
// should go, "point" where the pin is.
export function useSearch({ country, onCountry }) {
  const running = useRef(new AbortController());
  const [state, setState] = useState({});

  async function run(step, work) {
    running.current.abort();
    const { signal } = running.current = new AbortController();
    const update = changes => signal.aborted || setState(state => ({ ...state, ...changes }));
    update({ step, error: null, place: null, isTown: false });
    try {
      await work({ signal, update });
    } catch (err) {
      if (!signal.aborted && !err.reason) console.error(err);
      update({ step: null, error: err.reason ?? 'offline' });
    }
  }

  const goTo = async (point, { signal, update }) => {
    update({ point });
    const place = await explore(point, { signal, onStep: step => update({ step }), onCountry });
    update({ step: null, place, error: place ? null : 'failed' });
  };
  const around = (point, radius = RADIUS) => ({ point, radius });

  return {
    ...state,
    // From afar the map also comes closer, to see where exactly the pin is.
    pick: (point, isFar) => run('town', search => {
      if (isFar) search.update({ view: around(point) });
      return goTo(point, search);
    }),
    find: text => run('place', async search => {
      const point = parsePosition(text) ?? (TWO_NUMBERS.test(text) ? null : await findPlace(text, country));
      search.signal.throwIfAborted();
      const isTown = point && !parsePosition(text);
      if (!point) return search.update({ step: null, error: 'failed' });
      search.update({ view: around(point), isTown });
      return goTo(point, search);
    }),
    locate: () => run('here', async search => {
      const { latitude: lat, longitude: lon, accuracy } = await whereAmI();
      search.signal.throwIfAborted();
      const isRough = accuracy > RADIUS; // a phone may give only this
      search.update({ view: around({ lat, lon }, isRough ? accuracy : RADIUS) });
      if (isRough) return search.update({ step: null, error: 'rough' });
      return goTo({ lat, lon }, search);
    }),
    show: (point, radius) => setState(state => ({ ...state, view: around(point, radius) })),
    clear: () => {
      running.current.abort();
      setState({});
    },
  };
}

const whereAmI = () => new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
  ({ coords }) => resolve(coords),
  error => reject(Object.assign(new Error(error.message), { reason: error.code === error.PERMISSION_DENIED ? 'denied' : 'unlocated' })),
  { timeout: 15000, maximumAge: 60000 },
));
