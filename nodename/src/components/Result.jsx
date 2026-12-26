import { useEffect, useRef } from 'react';
import { MAX_BYTES } from '../../name.js';
import { useTexts } from '../texts.js';
import { Button, CopyButton } from './Button.jsx';
import { Disclosure } from './Disclosure.jsx';
import { Field } from './Field.jsx';
import { Link, Text } from './Text.jsx';

export function Result({ place, chosen, kind, room, onRoom, onChange, onMore, areaCode, onAreaCode, children }) {
  const t = useTexts();
  const top = useRef(null);
  const { rules, area } = place;
  const { name, typed, choices } = chosen;
  // On a phone the name is below the map.
  useEffect(() => { top.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [place]);

  if (rules.example) {
    return <section className="result" ref={top}><p><Text>{t('result.example', { example: rules.example, source: rules.source })}</Text></p></section>;
  }
  return (
    <section className="result">
      {kind === 'room' && <Field label={t('result.room')} value={room} onChange={onRoom} placeholder="Hackerspace" />}
      {name && (
        <div className="name" ref={top}>
          <span className="label">{t('result.label')}</span>
          <output>{name}</output>
          <p className="note">{chosen.meaning}</p>
          <CopyButton isMain text={name}>{t('result.copy')}</CopyButton>
          {rules.analyzer && <p className="note"><Link href={`${rules.analyzer}/#/nodes?search=${encodeURIComponent(name)}`}>{t('result.check')}</Link></p>}
          {chosen.isCut && <p role="alert">{t('result.cut')}</p>}
        </div>
      )}
      {choices.length > 0 && <Choices choices={choices} onChoose={onChange} />}
      {chosen.more > 0 && <Button className="more" onClick={onMore}>{t('choices.more', { count: chosen.more })}</Button>}
      {chosen.notes.length > 0 && <p className="note">{chosen.notes.join(' ')}</p>}
      {!name && <p>{t('result.unnamed')}</p>}
      {name && !chosen.area && <p className="note">{t('result.noArea')}</p>}

      <div className="disclosures">
        <Disclosure title={t('edit.title')} isNeeded={!name}>
          {!area && <Field label={t('edit.area')} value={areaCode} onChange={onAreaCode} maxLength={8} />}
          <Field label={t('edit.place')} value={typed.place} onChange={place => onChange({ ...typed, place })} />
          <Field label={t('edit.suffix')} value={typed.suffix} onChange={suffix => onChange({ ...typed, suffix })} maxLength={16} />
          {name && <p className="note">{t('edit.length', { length: name.length, max: MAX_BYTES })}</p>}
        </Disclosure>
        {name && children}
      </div>
    </section>
  );
}

function Choices({ choices, onChoose }) {
  const t = useTexts();
  return (
    <fieldset className="choices">
      <legend>{t('choices.label')}</legend>
      {choices.map(choice => (
        <label key={choice.label}>
          <input type="radio" name="choice" value={choice.label} checked={choice.isChosen} onChange={() => onChoose(choice)} />
          <span><code>{choice.label}</code><small>{choice.origin}</small></span>
          <small>{choice.distance}</small>
        </label>
      ))}
    </fieldset>
  );
}
