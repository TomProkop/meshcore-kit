import { commandsFor } from '../names.js';
import { useTexts } from '../texts.js';
import { CopyButton } from './Button.jsx';
import { Disclosure } from './Disclosure.jsx';
import { Link, Text } from './Text.jsx';

// Commands for the node and further steps of the country.
export function Setup({ place, name, regions, isExact, onExact }) {
  const t = useTexts();
  const { point, shifted, rules: { guides = {}, steps = [] } } = place;
  const fill = text => text.replaceAll('{name}', name.toLowerCase());
  return (
    <>
      <Disclosure title={t('commands.title')}>
        <p><Text>{t('commands.how')}</Text></p>
        {guides.flasher && <p><Text>{t('commands.flasher', { url: guides.flasher })}</Text></p>}
        {guides.repeater && <p><Link href={guides.repeater}>{t('commands.guide')}</Link></p>}
        <fieldset>
          {['exact', 'shifted'].map(option => (
            <label key={option} className="option">
              <input type="radio" name="exact" checked={isExact === (option === 'exact')} onChange={() => onExact(option === 'exact')} />
              {t(`commands.${option}`)}
            </label>
          ))}
        </fieldset>
        <ul className="commands">
          {commandsFor(name, isExact ? point : shifted, regions, t).map(({ command, help }) => (
            <li key={command}>
              <span><code>{command}</code><small>{help}</small></span>
              <CopyButton text={command} />
            </li>
          ))}
        </ul>
        {regions.length > 0 && <p className="note"><Text>{t('commands.regions')}</Text></p>}
      </Disclosure>
      {steps.map(({ title, text, links = [] }) => (
        <Disclosure key={t.pick(title)} title={t.pick(title)}>
          <p><Text>{fill(t.pick(text))}</Text></p>
          <ul className="inline">
            {links.map(link => <li key={link.url}><Link href={fill(link.url)}>{t.pick(link)}</Link></li>)}
          </ul>
        </Disclosure>
      ))}
    </>
  );
}
