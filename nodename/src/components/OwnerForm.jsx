import { MAX_OWNER_BYTES } from '../../owner.js';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';
import { Field } from './Field.jsx';

// Who takes care of the repeater and how to reach them. A contact is added in a window.
export function OwnerForm({ owner, filled, onFill, onAdd }) {
  const t = useTexts();
  const { name = '', contacts = [] } = filled;
  return (
    <section>
      <h2>{t('owner.title')} <small>{t('optional')}</small></h2>
      <p>{t('owner.why')}</p>
      <Field label={t('owner.name')} value={name} onChange={name => onFill({ ...filled, name })} maxLength={60} />
      {contacts.length > 0 && (
        <ul className="contacts">
          {contacts.map(contact => (
            <li key={contact}>
              <span>{contact}</span>
              <Button icon="close" onClick={() => onFill({ ...filled, contacts: contacts.filter(other => other !== contact) })} aria-label={t('owner.remove', { contact })} />
            </li>
          ))}
        </ul>
      )}
      <Button icon="add" className="wide" onClick={onAdd}>{t('owner.add')}</Button>
      {owner.problem && <p className="problem">{t(`owner.${owner.problem}`)}</p>}
      {contacts.length > 0 && <p className="note">{t('owner.length', { length: owner.length, max: MAX_OWNER_BYTES })}</p>}
    </section>
  );
}
