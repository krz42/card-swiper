// Words of the game. One JSON file per language; en.json is the complete list of keys (checked in i18n.test.ts).
// A key may have plural forms: "key_one", "key_few", "key_many", "key_other", chosen by the parameter `n`.
// A parameter that starts with "@" is a key itself and is translated too; "w_be" fills {w} in Belarusian only.

import type { Lang, Msg } from '../game/cards';
import en from './en.json';
import be from './be.json';

export const LANGS: readonly { id: Lang; name: string }[] = [
  { id: 'be', name: 'Беларуская' },
  { id: 'en', name: 'English' },
];

export const WORDS: Record<Lang, Record<string, string>> = { en, be };

const plurals: Record<Lang, Intl.PluralRules> = { en: new Intl.PluralRules('en'), be: new Intl.PluralRules('be') };

export type T = (key: string, params?: Msg['params']) => string;

export function translator(lang: Lang): T {
  const words = WORDS[lang];
  const t: T = (key, params = {}) => {
    const text = words[key] ?? words[`${key}_${plurals[lang].select(Number(params.n))}`] ?? words[`${key}_other`] ?? key;
    const filled = text.replace(/\{(\w+)\}/g, (_, name) => {
      const v = String(params[name] ?? params[`${name}_${lang}`] ?? '');
      return v.startsWith('@') ? t(v.slice(1)) : v;
    });
    return filled;
  };
  return t;
}

export function numberFormat(lang: Lang): (n: number) => string {
  const f = new Intl.NumberFormat('en-US');
  const gap = lang === 'be' ? ' ' : ',';
  return (n) => f.format(n).replace(/,/g, gap);
}

export function browserLang(languages: readonly string[]): Lang {
  const first = languages.map((l) => l.slice(0, 2).toLowerCase()).find((l) => l === 'be' || l === 'en');
  return (first as Lang) ?? 'en';
}
