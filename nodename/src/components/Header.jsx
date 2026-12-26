import { useTexts } from '../texts.js';
import { Icon } from './Icon.jsx';

export function Header({ country, onOpen }) {
  const t = useTexts();
  return (
    <header className="bar">
      <img src="./meshcore.svg" alt="MeshCore" />
      <h1>{t('name')}</h1>
      <nav>
        <button type="button" className="only-wide" onClick={() => onOpen('about')}><Icon name="help" />{t('about.title')}</button>
        <button type="button" onClick={() => onOpen('settings')}>
          <Icon name="settings" />{t('settings.title')}<span className="only-wide quiet">{t.country(country)}</span>
        </button>
      </nav>
    </header>
  );
}
