import { useEffect, useState } from 'react';
import { parsePosition } from '../name.js';
import { guessCountry, isKnown, rulesOf } from './countries.js';
import { embedQuery, isEmbedded } from './embed.js';
import { isLanguage, textsIn } from './texts.js';

// A browser with blocked storage throws, the page then asks every time.
function load() {
  try { return JSON.parse(localStorage.getItem('nodename')) ?? {}; } catch { return {}; }
}
function save(settings) {
  try { localStorage.setItem('nodename', JSON.stringify(settings)); } catch {}
}

// Other tools can open the page at a position. A node without one has zeros.
function readPosition(params) {
  const position = parsePosition(`${params.get('lat')}, ${params.get('lon')}`);
  return position && (position.lat || position.lon) ? position : null;
}

function start() {
  const params = new URLSearchParams(location.search);
  const position = readPosition(params);
  const saved = load();
  const country = params.get('country') ?? saved.country;
  return {
    country: country === undefined ? guessCountry() : isKnown(country) ? country : '',
    chosenLang: [params.get('lang'), saved.lang].find(isLanguage),
    position,
    isNew: country === undefined && !position && !isEmbedded, // the first visit starts with the settings
    isLinked: false,
  };
}

// Until it is chosen, the language follows the country.
function langOf({ country, chosenLang }) {
  const { lang } = rulesOf(country);
  return chosenLang ?? (isLanguage(lang) ? lang : 'en');
}

// The country and the language, from the address, the last visit or a guess.
export function useSettings() {
  const [settings, set] = useState(start);
  const { country, position, isNew, isLinked } = settings;
  const lang = langOf(settings);
  const change = changes => set(settings => ({ ...settings, ...changes, isLinked: true }));

  useEffect(() => {
    const t = textsIn(lang);
    document.documentElement.lang = lang;
    document.title = t('title');
    document.querySelector('[name=description]').content = t('description');
    const page = document.querySelector(`[hreflang=${lang}]`) ?? document.querySelector('[hreflang=x-default]');
    document.querySelector('[rel=canonical]').href = page.href;
  }, [lang]);

  return {
    country,
    lang,
    position,
    isNew,
    setCountry: country => change({ country: isKnown(country) ? country : '' }),
    // A click behind the border changes the rules, but not the language of the page.
    enterCountry: country => set(settings => ({ ...settings, country: isKnown(country) ? country : '', chosenLang: langOf(settings), isLinked: true })),
    setLang: chosenLang => change({ chosenLang }),
    confirm: () => {
      save({ country, lang });
      change({ isNew: false });
    },
    // A forwarded link opens with the same country and language. The position
    // stays out, also the one from the link, it may be somebody's home.
    query: isLinked ? `?${new URLSearchParams({ country, lang, ...embedQuery })}` : null,
  };
}
