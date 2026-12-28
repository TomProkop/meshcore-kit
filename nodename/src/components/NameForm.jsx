import { MAX_BYTES } from '../../name.js';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';
import { Disclosure } from './Disclosure.jsx';
import { Checkbox, Field, Switch } from './Field.jsx';
import { Link } from './Text.jsx';

// Everything that changes the name. A repeater is named after a place, a room has its own name.
// Without "onKind" somebody else has decided which one it is.
export function NameForm({ place, chosen, nearest, guides, kind, onKind, room, onRoom, onRoomTown, onNearest, onChange, onMore, areaCode, onAreaCode }) {
  const t = useTexts();
  const { name, typed, choices } = chosen;
  const areaField = !place.area && <Field label={t('edit.area')} value={areaCode} onChange={onAreaCode} maxLength={8} />;
  return (
    <section className="result">
      {onKind && (
        <>
          <Switch
            label={t('node.label')}
            value={kind}
            onChange={onKind}
            options={[{ value: 'repeater', name: 'Repeater' }, { value: 'room', name: 'Room server' }]}
          />
          <p className="note">{t(`node.${kind}`)} {guides?.glossary && <Link href={guides.glossary}>{t('node.glossary')}</Link>}</p>
        </>
      )}
      {kind === 'room' ? (
        <div className="room">
          {areaField}
          <Field label={t('result.room')} value={room} onChange={onRoom} placeholder="Hackerspace" />
          <Length chosen={chosen} />
          {chosen.isTaken && <p className="note">{t('result.second')}</p>}
          {chosen.room.town && <Checkbox label={t('result.roomTown', { town: chosen.room.town })} checked={chosen.room.hasTown} onChange={onRoomTown} />}
        </div>
      ) : (
        <>
          {choices.length > 0 ? <Choices choices={choices} onChoose={onChange} /> : <p>{t('result.unnamed')}</p>}
          {chosen.more > 0 && <Button className="more" onClick={onMore}>{t('choices.more', { count: chosen.more })}</Button>}
          {chosen.notes.length > 0 && <p className="note">{chosen.notes.join(' ')}</p>}
          {!chosen.area && (name || choices.length > 0) && <p className="note">{t('result.noArea')}</p>}
          <Disclosure title={t('edit.title')} isNeeded={!choices.length}>
            {areaField}
            <Field label={t('edit.place')} value={typed.place} onChange={place => onChange({ ...typed, place })} />
            <Field label={t('edit.suffix')} value={typed.suffix} onChange={suffix => onChange({ ...typed, suffix })} maxLength={16} />
            <Length chosen={chosen} />
            {chosen.isTaken && !choices.some(choice => choice.isChosen) && <p className="note">{t('result.second')}</p>}
          </Disclosure>
          {nearest.length > 0 && <Disclosure isNeeded title={t('nearest.title')}><Nearest repeaters={nearest} onShow={onNearest} /></Disclosure>}
        </>
      )}
    </section>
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

function Nearest({ repeaters, onShow }) {
  const t = useTexts();
  const inKm = distance => (distance / 1000).toLocaleString(t.lang, { maximumFractionDigits: distance < 10000 ? 1 : 0 });
  return (
    <>
      <ul className="nearest">
        {repeaters.map(({ key, name, distance }) => <li key={key}><span>{name}</span><small>{inKm(distance)} km</small></li>)}
      </ul>
      <Button className="more" onClick={onShow}>{t('nearest.show')}</Button>
    </>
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
          <span>
            <code>{choice.label}</code>{choice.isTaken && <> <span className="badge" data-state="taken">{t('result.taken')}</span></>}
            <small>{choice.origin}</small>
            {choice.isTaken && choice.isChosen && <small>{t('result.second')}</small>}
          </span>
          <small>{choice.distance}</small>
        </label>
      ))}
    </fieldset>
  );
}
