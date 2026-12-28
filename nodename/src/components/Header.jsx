import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';

export function Header({ country, onOpen }) {
  const t = useTexts();
  return (
    <header className="bar">
      <img src="./meshcore.svg" alt="MeshCore" />
      <h1 className="line">{t('name')}</h1>
      <nav>
        <Button isPlain icon="help" className="only-wide" onClick={() => onOpen('about')}>{t('about.title')}</Button>
        <Button isPlain icon="settings" onClick={() => onOpen('settings')}>{t('settings.title')}<span className="only-wide quiet"> {t.country(country)}</span></Button>
      </nav>
    </header>
  );
}
