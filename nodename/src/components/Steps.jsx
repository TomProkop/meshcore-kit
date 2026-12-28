import { Fragment, useEffect, useRef } from 'react';
import { isEmbedded } from '../embed.js';
import { useTexts } from '../texts.js';
import { Button, CopyButton } from './Button.jsx';
import { Icon } from './Icon.jsx';

const STEPS = isEmbedded ? ['place', 'name'] : ['place', 'name', 'commands'];

// One step is on the screen, "last" is how far one can go.
export function Steps({ step, last, onGo }) {
  const t = useTexts();
  const current = useRef(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    document.querySelector('#root').scrollTo(0, 0);
    current.current.focus({ preventScroll: true });
  }, [step]);
  return (
    <ol className="steps">
      {STEPS.map((name, i) => (
        <li key={name}>
          <button type="button" ref={i === step ? current : null} aria-current={i === step ? 'step' : undefined} disabled={i > last} onClick={() => i !== step && onGo(i)}>
            <span>{i + 1}</span>{t(`step.${name}`)}
          </button>
        </li>
      ))}
    </ol>
  );
}

// What is known and the way forward, always at the bottom of the screen. "Copy" is
// the name in the step where it is chosen, empty until then. With "onUse" the name
// goes to the host tool, that is the only way forward from there.
export function BottomBar({ copy, onUse, onContinue, children }) {
  const t = useTexts();
  const canCopy = copy !== null;
  return (
    <div className="bottom">
      <div className="info" role="status">{children}</div>
      <div className="buttons">
        {canCopy && onUse ? <Button isMain disabled={!copy} onClick={onUse}>{t('use')}</Button> : (
          <>
            {canCopy && <CopyButton isMain text={copy} disabled={!copy}>{t('copy')}</CopyButton>}
            <Button isMain={!canCopy} disabled={!onContinue} onClick={onContinue}>{t('continue')}</Button>
          </>
        )}
      </div>
    </div>
  );
}

export function ChosenName({ chosen: { name, parts, isTaken, numbered }, analyzer, onNumber }) {
  const t = useTexts();
  return (
    <div className="name">
      {name
        ? <output>{parts.map(({ type, text }, i) => <Fragment key={i}>{i > 0 && '-'}<span data-part={type}>{text}</span></Fragment>)}</output>
        : <p className="title">{t('result.unchosen')}</p>}
      <ul className="parts">
        {!isTaken && parts.map(({ type, text, meaning }, i) => <li key={i} data-part={type}>{meaning || text}</li>)}
        {name && analyzer && (
          <li>
            <a className="badge check" data-state={isTaken === null ? undefined : isTaken ? 'taken' : 'free'} href={`${analyzer}/#/nodes?search=${encodeURIComponent(name)}`} target="_blank" rel="noopener" title={t('result.checkHelp')}>
              {t(isTaken === null ? 'result.check' : isTaken ? 'result.taken' : 'result.free')}<Icon name="external" />
            </a>
          </li>
        )}
        {numbered && <li><Button onClick={() => onNumber(numbered)}>{t('result.addNumber', { number: numbered.number })}</Button></li>}
      </ul>
    </div>
  );
}
