import { useRef, useState } from 'react';
import { RADIUS } from '../../landmarks.js';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';

export function Search({ onFind }) {
  const t = useTexts();
  const input = useRef(null);
  const [text, setText] = useState('');

  function submit(event) {
    event.preventDefault();
    if (!text.trim()) return input.current.focus();
    input.current.blur(); // the keyboard of a phone covers the map
    onFind(text);
  }

  return (
    <form className="search" onSubmit={submit}>
      <label htmlFor="search">{t('search.label')}</label>
      <input ref={input} id="search" value={text} onChange={event => setText(event.target.value)} placeholder="49.5725, 16.0437" enterKeyHint="search" autoComplete="off" />
      <Button type="submit">{t('search.find')}</Button>
    </form>
  );
}

// What the page is waiting for, the servers can take several seconds.
export function Loading({ step }) {
  const t = useTexts();
  return (
    <div className="loading" role="status">
      {t(`loading.${step}`, { radius: RADIUS })}
      <progress />
    </div>
  );
}
