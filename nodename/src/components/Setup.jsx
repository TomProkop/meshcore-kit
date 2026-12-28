import { commandsFor } from '../names.js';
import { useTexts } from '../texts.js';
import { CopyButton } from './Button.jsx';
import { Disclosure } from './Disclosure.jsx';
import { OwnerForm } from './OwnerForm.jsx';
import { Link, Text } from './Text.jsx';

// Commands for the node, where to enter them and what else to do in the country.
// Without a name the node keeps the one it has.
// "Owner" is null for a room, nobody can ask it for the contact.
export function Setup({ place, chosen, isExact, onExact, owner, contact, onContact }) {
  const t = useTexts();
  const { name, regions } = chosen;
  const { point, shifted, rules: { guides = {}, steps = [], owner: parts } } = place;
  return (
    <div className="setup">
      <h2>{t('commands.title')}</h2>
      <fieldset>
        <legend>{t('commands.position')}</legend>
        {['exact', 'shifted'].map(option => (
          <label key={option} className="option">
            <input type="radio" name="exact" checked={isExact === (option === 'exact')} onChange={() => onExact(option === 'exact')} />
            {t(`commands.${option}`)}
          </label>
        ))}
      </fieldset>
      {owner && <OwnerForm parts={parts} owner={owner} filled={contact} onFill={onContact} />}
      <ul className="commands">
        {commandsFor(name, isExact ? point : shifted, owner?.text, regions, t).map(({ command, help }) => (
          <li key={command}>
            <span><code>{command}</code><small>{help}</small></span>
            <CopyButton text={command} />
          </li>
        ))}
      </ul>
      {regions.length > 0 && <p className="note"><Text>{t('commands.regions')}</Text></p>}
      <Disclosure isOpen title={t('commands.where')}>
        <p><Text>{t('commands.how')}</Text></p>
        {guides.flasher && <p><Text>{t('commands.flasher', { url: guides.flasher })}</Text></p>}
        {guides.repeater && <p><Link href={guides.repeater}>{t('commands.guide')}</Link></p>}
      </Disclosure>
      {steps.map(step => <Further key={t.pick(step.title)} step={step} />)}
    </div>
  );
}

function Further({ step: { title, text, links = [] } }) {
  const t = useTexts();
  return (
    <Disclosure title={t.pick(title)}>
      <p><Text>{t.pick(text)}</Text></p>
      <ul className="inline">
        {links.map(link => <li key={link.url}><Link href={link.url}>{t.pick(link)}</Link></li>)}
      </ul>
    </Disclosure>
  );
}
