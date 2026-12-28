import { useRef, useState } from 'react';
import { RADIUS } from '../../landmarks.js';
import { whereIs } from '../names.js';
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
      <input ref={input} id="search" value={text} onChange={event => setText(event.target.value)} placeholder={t('search.example')} enterKeyHint="search" autoComplete="off" />
      <Button type="submit">{t('search.find')}</Button>
    </form>
  );
}

// What the page is waiting for, why it failed or what it has found.
export function Status({ search }) {
  const t = useTexts();
  const { step, error, place, isTown } = search;
  if (error) return <p role="alert">{t(`error.${error}`)}</p>;
  if (step) return <div className="loading" role="status">{t(`loading.${step}`, { radius: RADIUS })}<progress /></div>;
  if (!place) return <p className="note"><Text>{t('privacy')}</Text></p>;
  if (place.rules.example) return <p><Text>{t('result.example', place.rules)}</Text></p>;
  const [where, ...around] = whereIs(place);
  return (
    <div role="status">
      <p className="title line">{where}</p>
      {around.length > 0 && <p className="note line">{around.join(' · ')}</p>}
      {isTown && <p className="note">{t('search.exact')}</p>}
    </div>
  );
}
