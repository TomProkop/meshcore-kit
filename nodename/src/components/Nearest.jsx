import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';
import { Disclosure } from './Disclosure.jsx';

export function Nearest({ repeaters, onShow }) {
  const t = useTexts();
  const inKm = distance => (distance / 1000).toLocaleString(t.lang, { maximumFractionDigits: distance < 10000 ? 1 : 0 });
  return (
    <Disclosure isOpen title={t('nearest.title')}>
      <ul className="nearest">
        {repeaters.map(({ key, name, distance }) => <li key={key}><span>{name}</span><small>{inKm(distance)} km</small></li>)}
      </ul>
      <Button className="wide" onClick={onShow}>{t('nearest.show')}</Button>
    </Disclosure>
  );
}
