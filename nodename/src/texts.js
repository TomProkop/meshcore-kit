import { createContext, useContext } from 'react';

const files = import.meta.glob('../texts/*.json', { eager: true, import: 'default' });
const texts = Object.fromEntries(Object.entries(files).map(([file, content]) => [file.match(/(\w+)\.json$/)[1], content]));

export const REPOSITORY = 'https://github.com/TomProkop/meshcore-kit';
export const languages = Object.entries(texts).map(([code, { language }]) => ({ code, name: language }));
export const isLanguage = code => code in texts;

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);

// t('choices.more', { count: 3 }), for a list of texts it returns the list.
function translator(lang) {
  const t = (key, values = {}) => {
    const found = key.split('.').reduce((from, name) => from?.[name], texts[lang]);
    return typeof found === 'string' ? fill(found, { repository: REPOSITORY, ...values }) : found;
  };
  // Texts that a country has in its file, { "cs": …, "en": … }.
  t.pick = found => found[lang] ?? found.en ?? Object.values(found)[0];
  t.fill = text => fill(text, { repository: REPOSITORY });
  t.country = code => code ? new Intl.DisplayNames(lang, { type: 'region' }).of(code.toUpperCase()) : t('settings.otherCountry');
  t.lang = lang;
  return t;
}

const translators = Object.fromEntries(Object.keys(texts).map(lang => [lang, translator(lang)]));
export const textsIn = lang => translators[lang];

export const Texts = createContext(translators.en);
export const useTexts = () => useContext(Texts);
