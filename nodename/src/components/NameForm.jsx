import { MAX_BYTES } from '../../name.js';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';
import { Disclosure } from './Disclosure.jsx';
import { Field, Switch } from './Field.jsx';
import { Link } from './Text.jsx';

// Everything that changes the name.
export function NameForm({ place, chosen, guides, kind, onKind, room, onRoom, onChange, onMore, areaCode, onAreaCode }) {
  const t = useTexts();
  const { name, typed, choices } = chosen;
  const { analyzer } = place.rules;
  return (
    <section className="result">
      {choices.length > 0 && <Choices choices={choices} onChoose={onChange} />}
      {chosen.more > 0 && <Button className="more" onClick={onMore}>{t('choices.more', { count: chosen.more })}</Button>}
      {chosen.notes.length > 0 && <p className="note">{chosen.notes.join(' ')}</p>}
      {!name && !choices.length && <p>{t('result.unnamed')}</p>}
      {!chosen.area && (name || choices.length > 0) && <p className="note">{t('result.noArea')}</p>}
      {/* The line is there also without a name, so that choosing moves nothing. */}
      {analyzer && <p className="note check">{name && <Link href={`${analyzer}/#/nodes?search=${encodeURIComponent(name)}`}>{t('result.check')}</Link>}</p>}
      <Switch
        label={t('node.label')}
        value={kind}
        onChange={onKind}
        options={[{ value: 'repeater', name: 'Repeater' }, { value: 'room', name: 'Room server' }]}
      />
      <p className="note">{t(`node.${kind}`)} {guides?.glossary && <Link href={guides.glossary}>{t('node.glossary')}</Link>}</p>
      {kind === 'room' && <Field label={t('result.room')} value={room} onChange={onRoom} placeholder="Hackerspace" />}
      <Disclosure title={t('edit.title')} isNeeded={!choices.length}>
        {!place.area && <Field label={t('edit.area')} value={areaCode} onChange={onAreaCode} maxLength={8} />}
        <Field label={t('edit.place')} value={typed.place} onChange={place => onChange({ ...typed, place })} />
        <Field label={t('edit.suffix')} value={typed.suffix} onChange={suffix => onChange({ ...typed, suffix })} maxLength={16} />
        {name && <p className="note">{t('edit.length', { length: name.length, max: MAX_BYTES })}</p>}
        {chosen.isCut && <p role="alert">{t('result.cut')}</p>}
      </Disclosure>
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
