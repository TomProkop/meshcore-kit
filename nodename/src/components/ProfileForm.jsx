import { profileText } from '../profile.js';
import { useTexts } from '../texts.js';
import { Button, CopyButton } from './Button.jsx';
import { Field } from './Field.jsx';
import { BottomBar } from './Steps.jsx';
import { Link, Text } from './Text.jsx';

// What the site of the community says about the repeater. "Filled" are the values of the fields.
export function ProfileForm({ profile, known, filled, onFill }) {
  const t = useTexts();
  const { text, url, isPrefilled } = profileText(profile, known, filled);
  return (
    <>
      <div className="setup">
        <h2>{t('profile.title', profile)}</h2>
        <p><Text>{t.pick(profile.text).replaceAll('{page}', known.page)}</Text></p>
        <p>
          <Text>{t('profile.account', profile)}</Text>
          {profile.example && <> <Link href={profile.example}>{t('profile.example')}</Link></>}
        </p>
        <p className="note">{t('profile.fields')}</p>
        {profile.fields.map(field => (
          <Field
            key={field.id} label={t.pick(field)} placeholder={field.example} maxLength={300}
            value={filled[field.id] ?? known[field.id] ?? ''} onChange={value => onFill({ ...filled, [field.id]: value })}
          />
        ))}
        {/* What gets pasted is seen first, and can be selected if copying fails. */}
        {!isPrefilled && <pre className="code">{text}</pre>}
      </div>
      {isPrefilled ? (
        <BottomBar info={<p className="note">{t('profile.saved', profile)}</p>}>
          <Button isMain icon="external" href={url}>{t('profile.open')}</Button>
        </BottomBar>
      ) : (
        <BottomBar info={<p className="note">{t('profile.paste')}</p>}>
          <CopyButton isMain text={text}>{t('profile.copy')}</CopyButton>
          <Button icon="external" href={url}>{t('profile.visit')}</Button>
        </BottomBar>
      )}
    </>
  );
}
