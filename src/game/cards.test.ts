import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { INKS, KIND_IDS, PALINDROMES, makeCard, polygon, type Card, type Context, type KindId } from './cards';

const N = 1500;
const LEVELS = [1, 4, 8, 20];

function sample(kind: KindId, level: number): { card: Card; ctx: Context }[] {
  const rng = createRng(level * 1000 + kind.length);
  let previous: Card | null = null;
  return Array.from({ length: N }, (_, i) => {
    const ctx: Context = { level, hearts: 1 + (i % 4), previous };
    const card = makeCard(rng, kind, ctx, i);
    previous = makeCard(rng, rng.pick(KIND_IDS.filter((k) => k !== 'meta')), ctx, i);
    return { card, ctx };
  });
}

/** The right answer worked out from what the player sees, by other means than the generator's. */
function solve({ prompt, art }: Card, ctx: Context): boolean {
  const p = prompt.params ?? {};
  const calc = (t: string) => {
    const [a, op, b] = t.split(' ');
    return op === '+' ? +a + +b : op === '×' ? +a * +b : +a - +b;
  };
  switch (art.type) {
    case 'lines': {
      const v = calc(art.lines[0]);
      if (art.lines.length === 3) return art.lines[1] === '>' ? v > calc(art.lines[2]) : v < calc(art.lines[2]);
      if (prompt.key === 'q.right') return art.lines[1] === `= ${v}`;
      if (prompt.key === 'q.wrong') return art.lines[1] !== `= ${v}`;
      if (prompt.key === 'q.even') return v % 2 === 0;
      if (prompt.key === 'q.odd') return v % 2 === 1;
      return prompt.key === 'q.more' ? v > +p.n : v < +p.n;
    }
    case 'faces':
      return new Set(art.faces.map((f) => JSON.stringify(f))).size === 1;
    case 'polygon':
      return prompt.key === 'q.cornersEven' ? art.points.length % 2 === 0 : art.points.length > +p.n;
    case 'tokens': {
      const of = (name: string | number) => art.tokens.filter((t) => `@shape.${t.shape}` === name).length;
      return of(p.a) > of(p.b);
    }
    case 'ink':
      return art.word === art.ink;
    case 'clock':
      return p.t === `${art.hour}:${String(art.minute).padStart(2, '0')}`;
    case 'twin':
      return !art.mirrored;
    case 'dice': {
      const sum = art.dice.reduce((a, b) => a + b);
      return prompt.key === 'q.diceSum' ? sum === p.n : sum > +p.n;
    }
    case 'word': {
      const back = (w: string) => [...w].reverse().join('') === w;
      expect(back(art.words.en)).toBe(back(art.words.be));
      return back(art.words.en);
    }
    case 'row':
      return new Set(art.numbers.slice(1).map((n, i) => n - art.numbers[i])).size === 1;
    case 'meta':
      if (prompt.key === 'q.meta.hearts') return p.n === ctx.hearts;
      if (prompt.key === 'q.meta.level') return p.n === ctx.level;
      if (prompt.key === 'q.meta.lastYes') return ctx.previous!.answer;
      if (prompt.key === 'q.meta.lastNo') return !ctx.previous!.answer;
      return prompt.key === `q.meta.had.${ctx.previous!.kind}`;
  }
}

describe('cards', () => {
  for (const kind of KIND_IDS) {
    it(`${kind}: every answer is right`, () => {
      for (const level of LEVELS)
        for (const { card, ctx } of sample(kind, level)) expect(solve(card, ctx), JSON.stringify(card)).toBe(card.answer);
    });
    it(`${kind}: about half of the cards are yes`, () => {
      for (const level of LEVELS) {
        const share = sample(kind, level).filter(({ card }) => card.answer).length / N;
        expect(share).toBeGreaterThan(0.44);
        expect(share).toBeLessThan(kind === 'meta' ? 0.6 : 0.56);
      }
    });
  }

  it('a polygon shows every corner: no two closer than half a step', () => {
    const rng = createRng(5);
    for (let i = 0; i < 2000; i++) {
      const n = 3 + (i % 7);
      const angles = polygon(rng, n).map(([x, y]) => Math.atan2(y, x)).sort((a, b) => a - b);
      const gaps = angles.map((a, j) => (j === 0 ? a + Math.PI * 2 - angles[n - 1] : a - angles[j - 1]));
      expect(Math.min(...gaps)).toBeGreaterThan(Math.PI / n);
    }
  });

  it('tokens never overlap and stay inside', () => {
    for (const level of LEVELS)
      for (const { card } of sample('count', level)) {
        if (card.art.type !== 'tokens') throw new Error();
        const { tokens, size } = card.art;
        tokens.forEach((a, i) => {
          expect(Math.min(a.x, a.y, 1 - a.x, 1 - a.y)).toBeGreaterThan(size / 2 - 0.001);
          for (const b of tokens.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(size);
        });
      }
  });

  it('the word lists hold what they say', () => {
    for (const { yes, no } of Object.values(PALINDROMES)) {
      const back = (w: string) => [...w].reverse().join('');
      for (const w of yes) expect(back(w)).toBe(w);
      for (const w of no) expect(back(w)).not.toBe(w);
    }
  });

  it('uses every ink', () => {
    const inks = new Set(sample('ink', 4).map(({ card }) => (card.art.type === 'ink' ? card.art.ink : '')));
    expect(inks).toEqual(new Set(INKS));
  });
});

describe('the end of the sentence', () => {
  it('tells what the card shows, not what it claims', () => {
    for (const kind of ['sum', 'parity', 'than', 'dice'] as const)
      for (const { card } of sample(kind, 8)) {
        const p = card.because.params!;
        const [first, ...rest] = String(p.e).split(/ ([+×−]) /);
        let v = +first;
        for (let i = 0; i < rest.length; i += 2) v = rest[i] === '+' ? v + +rest[i + 1] : rest[i] === '×' ? v * +rest[i + 1] : v - +rest[i + 1];
        expect(p.v).toBe(v);
        if (card.because.key === 'b.isNot') expect(p.n).not.toBe(v);
      }
  });

  it('agrees with the answer', () => {
    const pairs: [KindId, string][] = [['clock', 'b.clock'], ['ink', 'b.ink'], ['twin', 'b.turned'], ['faces', 'b.facesSame'], ['steps', 'b.steps'], ['versus', 'b.versus']];
    for (const [kind, yes] of pairs) for (const { card } of sample(kind, 8)) expect(card.because.key === yes).toBe(card.answer);
  });
});
