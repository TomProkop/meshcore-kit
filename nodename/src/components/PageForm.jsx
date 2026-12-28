import { profileText } from '../profile.js';
import { useTexts } from '../texts.js';
import { Button, CopyButton } from './Button.jsx';
import { Disclosure } from './Disclosure.jsx';
import { Field } from './Field.jsx';
import { Link, Text } from './Text.jsx';

// The page about the repeater on the site of the community, up to everybody. "Filled" are the values of the fields.
export function PageForm({ profile, asksName, known, filled, onFill }) {
  const t = useTexts();
  const { text, url, isPrefilled } = profileText(profile, known, filled);
  return (
    <Disclosure title={<span>{t('profile.title', profile)} <small>{t('optional')}</small></span>}>
      <p><Text>{t.pick(profile.text).replaceAll('{page}', known.page || '…')}</Text></p>
      <p>
        <Text>{t('profile.account', profile)}</Text>
        {profile.example && <> <Link href={profile.example}>{t('profile.example')}</Link></>}
      </p>
      {asksName && <Field label={t('profile.name')} value={filled.name ?? ''} onChange={name => onFill({ ...filled, name })} maxLength={31} />}
      {profile.fields.map(field => (
        <Field
          key={field} label={t(`profile.fields.${field}.label`)} placeholder={t(`profile.fields.${field}.example`)} maxLength={300}
          value={filled[field] ?? known[field] ?? ''} onChange={value => onFill({ ...filled, [field]: value })}
        />
      ))}
      {/* What gets pasted is seen first, and can be selected if copying fails. */}
      {!isPrefilled && <pre className="code">{text}</pre>}
      <div className="buttons">
        {!isPrefilled && <CopyButton text={text}>{t('profile.copy')}</CopyButton>}
        <Button icon="external" href={known.page ? url : null} disabled={!known.page}>{t(isPrefilled ? 'profile.open' : 'profile.visit')}</Button>
      </div>
      <p className="note">{t(isPrefilled ? 'profile.saved' : 'profile.paste', profile)}</p>
    </Disclosure>
  );
}
