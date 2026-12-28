import { useState } from 'react';
import { MAX_OWNER_BYTES, SERVICES, ownerInfo, readContact } from '../../owner.js';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';
import { Field, Select } from './Field.jsx';
import { Modal } from './Modal.jsx';

// The service and the name on it, the text for the command is made from them.
export function AddContact({ parts, filled, onFill, onClose }) {
  const t = useTexts();
  const [service, setService] = useState('email');
  const [written, setWritten] = useState('');
  const { contacts = [] } = filled;
  const contact = readContact(service, written);
  const more = { ...filled, contacts: [...new Set([...contacts, contact])] };
  const isLong = contact && ownerInfo(parts, more).length > MAX_OWNER_BYTES;

  function add(event) {
    event.preventDefault();
    if (!contact || isLong) return;
    onFill(more);
    onClose();
  }

  return (
    <Modal title={t('owner.add')} onClose={onClose}>
      <form onSubmit={add}>
        <Select
          label={t('owner.service')} value={service} onChange={setService}
          options={Object.keys(SERVICES).map(value => ({ value, name: t(`services.${value}.name`) }))}
        />
        <Field
          label={t(`services.${service}.label`)} placeholder={t(`services.${service}.example`)}
          value={written} onChange={setWritten} maxLength={MAX_OWNER_BYTES} autoCapitalize="none" spellCheck={false}
          problem={isLong && t('owner.long')}
        />
        <p className="note">{contact ? <>{t('owner.result')} <code>{contact}</code></> : written ? t('owner.invalid', { example: t(`services.${service}.example`) }) : '\u00a0'}</p>
        <Button isMain type="submit" className="wide" disabled={!contact || isLong}>{t('owner.confirm')}</Button>
      </form>
    </Modal>
  );
}
