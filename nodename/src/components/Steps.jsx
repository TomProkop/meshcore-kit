import { useEffect, useRef } from 'react';
import { useTexts } from '../texts.js';

// One step is on the screen, "last" is how far one can go.
export function Steps({ names, step, last, onGo }) {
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
      {names.map((name, i) => (
        <li key={name}>
          <button type="button" ref={i === step ? current : null} aria-current={i === step ? 'step' : undefined} disabled={i > last} onClick={() => i !== step && onGo(i)}>
            <span>{i + 1}</span>{t(`step.${name}`)}
          </button>
        </li>
      ))}
    </ol>
  );
}

// What is known and the way forward, always at the bottom of the screen. Children are the buttons.
export const BottomBar = ({ info, children }) => (
  <div className="bottom">
    <div className="info">{info}</div>
    <div className="buttons">{children}</div>
  </div>
);
