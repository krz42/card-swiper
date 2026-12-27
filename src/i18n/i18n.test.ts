import { describe, expect, it } from 'vitest';
import { KIND_IDS, META_KINDS, makeCard, type Context } from '../game/cards';
import { CURSE_IDS, GIFT_IDS } from '../game/deals';
import { BOSS_IDS } from '../game/bosses';
import { NUDGES } from '../game/nudges';
import { createRng } from '../game/rng';
import { LANGS, WORDS, browserLang, translator } from './index';

const base = (key: string) => key.replace(/_(one|few|many|other)$/, '');
const holes = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe('words', () => {
  for (const { id } of LANGS) {
    it(`${id}: has every key, with the same parameters`, () => {
      const keys = new Set(Object.keys(WORDS[id]).map(base));
      expect(keys).toEqual(new Set(Object.keys(WORDS.en).map(base)));
      for (const [key, text] of Object.entries(WORDS[id])) {
        const en = WORDS.en[key] ?? WORDS.en[`${base(key)}_other`];
        expect(holes(text), key).toEqual(holes(en));
      }
    });

    it(`${id}: every card, gift, curse, boss and playful card has its words`, () => {
      const t = translator(id);
      const known = (key: string, params = {}) => {
        const text = t(key, params);
        expect(text, key).not.toBe(key);
        expect(text).not.toMatch(/[{}@]/);
      };
      const rng = createRng(3);
      const ctx: Context = { level: 9, hearts: 2, previous: makeCard(rng, 'dice', { level: 1, hearts: 3, previous: null }, 0) };
      for (const kind of KIND_IDS) {
        known(`kind.${kind}`);
        for (let i = 0; i < 300; i++) {
          const c = makeCard(rng, kind, ctx, i);
          known(c.prompt.key, c.prompt.params);
          known(c.because.key, c.because.params);
        }
      }
      for (const k of META_KINDS) known(`q.meta.had.${k}`);
      for (const g of GIFT_IDS) { known(`gift.${g}`); known(`gift.${g}.does`, { n: 2 }); }
      for (const c of CURSE_IDS) [`curse.${c}`, `curse.${c}.does`].forEach((k) => known(k));
      for (const b of BOSS_IDS) [`boss.${b}`, `boss.${b}.rule`].forEach((k) => known(k));
      for (const n of NUDGES) known(`nudge.${n.id}`);
    });
  }

  it('Belarusian counts hearts in its own forms', () => {
    const t = translator('be');
    expect(t('q.meta.hearts', { n: 1 })).toBe('У цябе роўна 1 сэрца?');
    expect(t('q.meta.hearts', { n: 3 })).toBe('У цябе роўна 3 сэрцы?');
    expect(t('q.meta.hearts', { n: 5 })).toBe('У цябе роўна 5 сэрцаў?');
  });

  it('an answer finishes the sentence', () => {
    const e = { e: '2 + 2', v: 4, n: 5 };
    expect(`${translator('be')('no')}, ${translator('be')('b.isNot', e)}`).toBe('Не, 2 + 2 = 4, а не 5');
    expect(`${translator('en')('no')}, ${translator('en')('b.isNot', e)}`).toBe('No, 2 + 2 = 4, not 5');
    expect(translator('be')('b.word', { w_be: 'казка', r_be: 'акзак', w_en: 'moon', r_en: 'noom' })).toBe('«казка» наадварот будзе «акзак»');
  });

  it('takes the first language of the browser that it speaks, English otherwise', () => {
    expect(browserLang(['pl-PL', 'be-BY', 'en-US'])).toBe('be');
    expect(browserLang(['en-GB', 'be'])).toBe('en');
    expect(browserLang(['fr'])).toBe('en');
  });
});
