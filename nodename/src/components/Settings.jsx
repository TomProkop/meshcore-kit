import { flag, isKnown, offered, rulesOf } from '../countries.js';
import { REPOSITORY, languages, useTexts } from '../texts.js';
import { Button } from './Button.jsx';
import { Select } from './Field.jsx';
import { Icon } from './Icon.jsx';
import { Modal } from './Modal.jsx';
import { Link } from './Text.jsx';

export function Settings({ settings, onClose }) {
  const t = useTexts();
  const { country, lang, isNew, setCountry, setLang } = settings;
  const codes = offered.includes(country) || !country ? offered : [...offered, country];
  const countries = codes.map(code => ({ value: code, name: `${flag(code)} ${t.country(code)}` }));
  return (
    <Modal title={t(isNew ? 'settings.first' : 'settings.title')} onClose={onClose}>
      <p className="note">{t('settings.note')}</p>
      <Select label={t('settings.country')} value={country} onChange={setCountry} options={[{ value: '', name: `🌍 ${t.country('')}` }, ...countries]} />
      <Select label={t('settings.language')} value={lang} onChange={setLang} options={languages.map(({ code, name }) => ({ value: code, name }))} />
      {isNew ? (
        <>
          <Button isMain onClick={onClose}>{t('continue')}</Button>
          <p><Link href="#add">{t('settings.add')}</Link></p>
        </>
      ) : <Rules country={country} />}
    </Modal>
  );
}

function Rules({ country }) {
  const t = useTexts();
  const { status, source } = rulesOf(country);
  return (
    <>
      <h3>{t('settings.rules')}</h3>
      <ul className="links">
        <Item href="#about">{t('about.title')}</Item>
        {isKnown(country) && <Item href={`${REPOSITORY}/blob/master/countries/${country}.json`} icon="github">{t('settings.edit', { country: t.country(country) })}</Item>}
        {source && <Item href={source}>{t('settings.source', { status: t(`status.${status}`) })}</Item>}
        <Item href={`${REPOSITORY}/blob/master/naming.md`}>{t('settings.general')}</Item>
        <Item href="#add">{t('settings.add')}</Item>
        <Item href="#embed">{t('embed.title')}</Item>
        <Item href={REPOSITORY} icon="github">{t('settings.code')}</Item>
      </ul>
    </>
  );
}

const Item = ({ href, icon = href.startsWith('#') ? 'forward' : 'external', children }) =>
  <li><Link href={href}>{children}<Icon name={icon} /></Link></li>;
