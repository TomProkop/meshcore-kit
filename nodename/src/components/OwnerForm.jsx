import { useTexts } from '../texts.js';
import { Field } from './Field.jsx';
import { Text } from './Text.jsx';

// Who takes care of the repeater and how to reach them.
export function OwnerForm({ owner, filled, onFill }) {
  const t = useTexts();
  const field = part => ({
    label: t(`owner.${part}`), maxLength: 120, autoCapitalize: 'none', spellCheck: false,
    value: filled[part] ?? '', onChange: value => onFill({ ...filled, [part]: value }),
  });
  return (
    <section>
      <h2>{t('owner.title')} <small>{t('optional')}</small></h2>
      <p>{t('owner.why')}</p>
      <Field {...field('name')} />
      <Field {...field('contact')} placeholder={t('owner.example')} problem={owner.problem && t(`owner.${owner.problem}`)} />
      <p className="note"><Text>{t('owner.forms')}</Text></p>
    </section>
  );
}
