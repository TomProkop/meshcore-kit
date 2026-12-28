import { commandsFor } from '../names.js';
import { useTexts } from '../texts.js';
import { CopyButton } from './Button.jsx';
import { Disclosure } from './Disclosure.jsx';
import { Link, Text } from './Text.jsx';

// Commands for the node, where to enter them and what else to do in the country.
// Without a name the node keeps the one it has.
export function Setup({ place, chosen, kind, isExact, onExact }) {
  const t = useTexts();
  const { name, regions } = chosen;
  const { point, shifted, rules: { guides = {}, steps = [] } } = place;
  const further = steps.filter(step => (step.kind ?? kind) === kind && (name || !JSON.stringify(step).includes('{page}')));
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
      <ul className="commands">
        {commandsFor(name, isExact ? point : shifted, regions, t).map(({ command, help }) => (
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
      {further.map(step => <Further key={t.pick(step.title)} step={step} chosen={chosen} />)}
    </div>
  );
}

// "Template" is a text to copy with what is known about the node filled in.
function Further({ step: { title, text, template, links = [], isOpen }, chosen: { name, page, where, regions } }) {
  const t = useTexts();
  const values = {
    name, page, where,
    regions: ['*', ...regions.map(region => region.split(' ')[0])].map(region => `''${region}''`).join(', '),
    date: new Date().toLocaleDateString('sv'), // 2026-12-31
  };
  const fill = text => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
  return (
    <Disclosure title={t.pick(title)} isOpen={isOpen}>
      {[t.pick(text)].flat().map(text => <p key={text}><Text>{fill(text)}</Text></p>)}
      {template && (
        <>
          <pre className="code"><code>{fill(template.join('\n'))}</code></pre>
          <CopyButton className="wide" text={fill(template.join('\n'))}>{t('copyText')}</CopyButton>
        </>
      )}
      <ul className="inline">
        {links.map(link => <li key={link.url}><Link href={fill(link.url)}>{t.pick(link)}</Link></li>)}
      </ul>
    </Disclosure>
  );
}
