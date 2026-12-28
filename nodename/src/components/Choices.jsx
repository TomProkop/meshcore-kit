import { useTexts } from '../texts.js';

// Names to choose from. The last row, if there is "onKeep", is for a node that has a name already.
export function Choices({ head, choices, keepsName, onChoose, onKeep }) {
  const t = useTexts();
  return (
    <fieldset className="choices">
      <legend>{t('choices.label')} <small>{t('choices.head')} <code>{head}</code></small></legend>
      {choices.map(choice => (
        <Choice key={choice.label} isChosen={choice.isChosen} onChoose={() => onChoose(choice)} note={choice.origin} distance={choice.distance}>
          <code>{choice.label}</code>{choice.isTaken && <> <span className="badge">{t('choices.taken')}</span></>}
        </Choice>
      ))}
      {onKeep && <Choice isChosen={keepsName} onChoose={onKeep} note={t('choices.keepHelp')}>{t('choices.keep')}</Choice>}
    </fieldset>
  );
}

function Choice({ isChosen, onChoose, note, distance, children }) {
  return (
    <label>
      <input type="radio" name="choice" checked={isChosen} onChange={onChoose} />
      <span>{children}<small>{note}</small></span>
      <small>{distance}</small>
    </label>
  );
}
