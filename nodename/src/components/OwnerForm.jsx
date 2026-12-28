import { useTexts } from '../texts.js';
import { Disclosure } from './Disclosure.jsx';
import { Field } from './Field.jsx';

const EXAMPLES = { email: 'name@example.org', telegram: 't.me/name', discord: 'name' };

// How to reach the operator, the parts and their order are in the rules of the country.
export function OwnerForm({ parts, owner, filled, onFill }) {
  const t = useTexts();
  return (
    <Disclosure title={t('owner.title')}>
      <p>{t('owner.why')}</p>
      {parts.map(part => (
        <Field
          key={part} label={t(`owner.${part}`)} placeholder={EXAMPLES[part]} maxLength={80} autoCapitalize="none" spellCheck={false}
          value={filled[part] ?? ''} onChange={value => onFill({ ...filled, [part]: value })}
          problem={owner.wrong.includes(part) && t('owner.wrong')}
        />
      ))}
      {owner.problem && <p className="problem" role="status">{t(`owner.${owner.problem}`)}</p>}
    </Disclosure>
  );
}
