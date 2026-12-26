import { useRef, useState } from 'react';
import { RADIUS } from '../../landmarks.js';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';
import { Text } from './Text.jsx';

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

// What the page is waiting for, or why there is no name.
export function Status({ search, chosen }) {
  const t = useTexts();
  const { step, error, place } = search;
  if (error) return <p role="alert">{t(`error.${error}`)}</p>;
  if (step) return <div className="loading" role="status">{t(`loading.${step}`, { radius: RADIUS })}<progress /></div>;
  if (!place) return <p className="note"><Text>{t('privacy')}</Text></p>;
  if (!chosen) return <p><Text>{t('result.example', place.rules)}</Text></p>;
  return !chosen.name && <p>{t('result.unnamed')}</p>;
}
