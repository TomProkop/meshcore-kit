import { useEffect, useRef } from 'react';
import { useTexts } from '../texts.js';
import { Button, CopyButton } from './Button.jsx';

const STEPS = ['place', 'name', 'commands'];

// One step is on the screen, "last" is how far one can go.
export function Steps({ step, last, onGo }) {
  const t = useTexts();
  const current = useRef(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    scrollTo(0, 0);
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

// The name and the way forward, always at the bottom of the screen.
export function BottomBar({ chosen, canCopy, onContinue, children }) {
  const t = useTexts();
  return (
    <div className="bottom">
      {children}
      {chosen?.name && (
        <div className="name">
          <output>{chosen.name}</output>
          {!canCopy && <p className="note">{chosen.meaning}</p>}
        </div>
      )}
      {onContinue && (
        <div className="buttons">
          {canCopy && <CopyButton isMain text={chosen.name}>{t('copy')}</CopyButton>}
          <Button isMain={!canCopy} onClick={onContinue}>{t('continue')}</Button>
        </div>
      )}
    </div>
  );
}
