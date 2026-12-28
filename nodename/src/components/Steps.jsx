import { useEffect, useRef } from 'react';
import { useTexts } from '../texts.js';
import { Button, CopyButton } from './Button.jsx';
import { Icon } from './Icon.jsx';

const STEPS = ['place', 'name', 'commands'];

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
// the name in the step where it is chosen, empty until then.
export function BottomBar({ copy, onContinue, children }) {
  const t = useTexts();
  const canCopy = copy !== null;
  return (
    <div className="bottom">
      <div className="info" role="status">{children}</div>
      <div className="buttons">
        {canCopy && <CopyButton isMain text={copy} disabled={!copy}>{t('copy')}</CopyButton>}
        <Button isMain={!canCopy} disabled={!onContinue} onClick={onContinue}>{t('continue')}</Button>
      </div>
    </div>
  );
}

export function ChosenName({ chosen, analyzer }) {
  const t = useTexts();
  if (!chosen.name) return <p className="title">{t('result.unchosen')}</p>;
  return (
    <div className="name">
      <output>{chosen.name}</output>
      <div className="under">
        <p className="note line">{chosen.meaning}</p>
        {analyzer && (
          <a className="check" href={`${analyzer}/#/nodes?search=${encodeURIComponent(chosen.name)}`} target="_blank" rel="noopener" title={t('result.checkHelp')}>
            {t('result.check')}<Icon name="external" />
          </a>
        )}
      </div>
    </div>
  );
}
