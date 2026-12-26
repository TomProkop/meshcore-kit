import { applyRules, languageOf } from '../name.js';

// All of them are a part of the page, together about 30 kB.
const files = import.meta.glob(['../../countries/**/*.json', '!../../countries/communities.json'], { eager: true, import: 'default' });
const read = name => files[`../../countries/${name}.json`];

export const { offered, own } = read('index');
export const defaults = read('default');

export const isKnown = code => offered.includes(code) || own.includes(code);
const readCountry = code => isKnown(code) ? read(code) : {};
export const rulesOf = code => applyRules(defaults, readCountry(code));

// The rules for one address: the defaults, words in the local language, the country and its part.
export function rulesAt(address) {
  const country = readCountry(address.country_code);
  const words = read(`words/${languageOf(country, address)}`) ?? {};
  return applyRules(applyRules(defaults, words), country, address);
}

// The time zone tells more than the language, many people have their phone in English.
export function guessCountry() {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const zones = code => {
    const locale = new Intl.Locale(`und-${code}`);
    return locale.getTimeZones?.() ?? locale.timeZones ?? [];
  };
  const code = offered.find(code => zones(code).includes(timeZone))
    ?? new Intl.Locale(navigator.language).maximize().region?.toLowerCase();
  return isKnown(code) ? code : '';
}

export const flag = code => code.toUpperCase().replace(/./g, c => String.fromCodePoint(c.charCodeAt(0) + 0x1F1A5));
