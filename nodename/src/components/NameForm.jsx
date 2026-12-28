import { MAX_BYTES } from '../../name.js';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';
import { Choices } from './Choices.jsx';
import { Disclosure } from './Disclosure.jsx';
import { Checkbox, Field, Switch } from './Field.jsx';
import { Link } from './Text.jsx';

const KINDS = [{ value: 'repeater', name: 'Repeater' }, { value: 'room', name: 'Room server' }];

// Everything that changes the name. A repeater is named after a place, a room has its own name.
// Without "onKind" somebody else has decided which one it is, "endField" is the last part of the name.
export function NameForm({ place, chosen, guides, kind, onKind, areaCode, onAreaCode, endField, ...rest }) {
  const t = useTexts();
  const areaField = !place.area && <Field label={t('edit.area')} value={areaCode} onChange={onAreaCode} maxLength={8} />;
  const Form = kind === 'room' ? RoomForm : RepeaterForm;
  return (
    <section className="result">
      {onKind && (
        <>
          <Switch label={t('node.label')} value={kind} onChange={onKind} options={KINDS} />
          <p className="note">{t(`node.${kind}`)} {guides?.glossary && <Link href={guides.glossary}>{t('node.glossary')}</Link>}</p>
        </>
      )}
      <Form chosen={chosen} areaField={areaField} endField={endField} {...rest} />
    </section>
  );
}

function RoomForm({ chosen, areaField, endField, room, onRoom, onRoomTown }) {
  const t = useTexts();
  const { town, hasTown } = chosen.room;
  return (
    <div className="room">
      {areaField}
      <Field ref={endField} label={t('result.room')} value={room} onChange={onRoom} placeholder="Hackerspace" />
      <Length chosen={chosen} />
      {town && <Checkbox label={t('result.roomTown', { town })} checked={hasTown} onChange={onRoomTown} />}
    </div>
  );
}

function RepeaterForm({ chosen, areaField, endField, onChange, onKeep, onMore }) {
  const t = useTexts();
  const { typed, choices, more, notes } = chosen;
  return (
    <>
      {choices.length > 0
        ? <Choices head={chosen.head} choices={choices} keepsName={chosen.keepsName} onChoose={onChange} onKeep={onKeep} />
        : <p>{t('result.unnamed')}</p>}
      {more > 0 && <Button className="wide" onClick={onMore}>{t('choices.more', { count: more })}</Button>}
      {notes.length > 0 && <p className="note">{notes.join(' ')}</p>}
      {!chosen.area && (chosen.name || choices.length > 0) && <p className="note">{t('result.noArea')}</p>}
      <Disclosure title={t('edit.title')} isOpen={!choices.length}>
        {areaField}
        <Field label={t('edit.place')} value={typed.place} onChange={place => onChange({ ...typed, place })} />
        <Field ref={endField} label={t('edit.suffix')} value={typed.suffix} onChange={suffix => onChange({ ...typed, suffix })} maxLength={16} />
        <Length chosen={chosen} />
      </Disclosure>
    </>
  );
}

// One cell for each character that fits in the name.
function Length({ chosen: { length, isCut, room } }) {
  const t = useTexts();
  const left = MAX_BYTES - length;
  return (
    <div className="length" data-state={isCut ? 'over' : left <= 3 ? 'low' : 'fits'}>
      <div className="cells" aria-hidden="true">
        {Array.from({ length: MAX_BYTES }, (_, i) => <span key={i} className={isCut || i < length ? 'used' : ''} />)}
      </div>
      <p className="note" aria-live="polite">{isCut ? t(room.hasTown ? 'result.cutTown' : 'result.cut') : t('edit.left', { left, max: MAX_BYTES })}</p>
    </div>
  );
}
