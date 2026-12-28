import { useEffect, useState } from 'react';
import { guessCountry, isKnown, rulesOf } from './countries.js';
import { isLanguage, textsIn } from './texts.js';

// A browser with blocked storage throws, the page then asks every time.
function load() {
  try { return JSON.parse(localStorage.getItem('nodename')) ?? {}; } catch { return {}; }
}
function save(settings) {
  try { localStorage.setItem('nodename', JSON.stringify(settings)); } catch {}
}

function start() {
  const params = new URLSearchParams(location.search);
  const saved = load();
  const country = params.get('country') ?? saved.country;
  return {
    country: country === undefined ? guessCountry() : isKnown(country) ? country : '',
    chosenLang: [params.get('lang'), saved.lang].find(isLanguage),
    isNew: country === undefined, // the first visit starts with the settings
    isLinked: false,
  };
}

// The country and the language, from the address, the last visit or a guess.
export function useSettings() {
  const [{ country, chosenLang, isNew, isLinked }, set] = useState(start);
  const change = changes => set(settings => ({ ...settings, ...changes, isLinked: true }));
  const countryLang = rulesOf(country).lang;
  const lang = chosenLang ?? (isLanguage(countryLang) ? countryLang : 'en'); // until chosen it follows the country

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
    isNew,
    setCountry: country => change({ country: isKnown(country) ? country : '' }),
    // A click behind the border changes the rules, but not the language of the page.
    enterCountry: country => change({ country: isKnown(country) ? country : '', chosenLang: lang }),
    setLang: chosenLang => change({ chosenLang }),
    confirm: () => {
      save({ country, lang });
      change({ isNew: false });
    },
    // A forwarded link opens with the same country and language. The position
    // stays out, it may be somebody's home.
    query: isLinked ? `?${new URLSearchParams({ country, lang })}` : null,
  };
}
