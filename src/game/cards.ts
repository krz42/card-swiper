// Every kind of question card. A generator returns data only (what to draw, a message key, the right answer):
// drawing lives in src/ui, words in src/i18n. A new kind = an entry in KINDS + a drawing for its art.

import type { Rng } from './rng';

export type Lang = 'en' | 'be';

/** A text to translate: a key of the dictionaries and the values to put into it. */
export interface Msg {
  key: string;
  params?: Record<string, string | number>;
}

export type Shape = 'circle' | 'triangle' | 'square' | 'star';
/** Four inks that stay apart for colour-blind eyes too: they differ in lightness, or as blue and yellow. */
export type Ink = 'yellow' | 'blue' | 'white' | 'black';
export const INKS: readonly Ink[] = ['yellow', 'blue', 'white', 'black'];

/** A drawn face: each field picks one of the variants in FACE_VARIANTS. */
export interface Face {
  skin: number;
  eyes: number;
  mouth: number;
  extra: number;
}
export const FACE_VARIANTS: Readonly<Face> = { skin: 5, eyes: 5, mouth: 5, extra: 4 };

export interface Token {
  shape: Shape;
  /** Centre, 0–1 of the drawing area. */
  x: number;
  y: number;
  turn: number;
  tint: number;
}

export type Art =
  | { type: 'lines'; lines: string[] }
  | { type: 'faces'; faces: Face[] }
  | { type: 'polygon'; points: [number, number][] }
  | { type: 'tokens'; tokens: Token[]; size: number }
  | { type: 'ink'; word: Ink; ink: Ink }
  | { type: 'clock'; hour: number; minute: number }
  | { type: 'twin'; cells: [number, number][]; turnA: number; turnB: number; mirrored: boolean }
  | { type: 'dice'; dice: number[] }
  | { type: 'word'; words: Record<Lang, string> }
  | { type: 'row'; numbers: number[] }
  | { type: 'meta' };

export type KindId =
  | 'sum'
  | 'parity'
  | 'than'
  | 'versus'
  | 'faces'
  | 'corners'
  | 'count'
  | 'ink'
  | 'clock'
  | 'twin'
  | 'dice'
  | 'word'
  | 'steps'
  | 'meta';

export type Family = 'numbers' | 'pictures' | 'tricks';

export interface Card {
  id: number;
  kind: KindId;
  art: Art;
  prompt: Msg;
  /** The right answer to the prompt. */
  answer: boolean;
  /** Finishes the sentence that the answer begins: “No, 2 + 2 = 4, not 5”. */
  because: Msg;
}

/** What a card may ask about the game itself. */
export interface Context {
  level: number;
  hearts: number;
  previous: Card | null;
}

type Draft = Omit<Card, 'id' | 'kind'>;

interface Kind {
  family: Family;
  /** The level whose deck brings the kind in. */
  from: number;
  /** Time a card of this kind needs, relative to a simple sum. */
  time: number;
  make(rng: Rng, d: number, yes: boolean, ctx: Context): Draft;
}

const says = (key: string, params: Msg['params'] = {}): Msg => ({ key: `b.${key}`, params });
/** “2 + 3 = 5, more than 4”, or not. */
const compared = (e: Expr, less: boolean, n: number, yes: boolean) => says(less ? (yes ? 'less' : 'notLess') : yes ? 'more' : 'notMore', { e: e.text, v: e.value, n });

// ---------- numbers ----------

export interface Expr {
  text: string;
  value: number;
}

/** A two-number expression; numbers grow with the difficulty `d` (0 on the first level). */
export function makeExpr(rng: Rng, d: number): Expr {
  if (rng.chance(Math.min(0.5, 0.2 + d * 0.04))) {
    const small = rng.int(2, Math.min(12, 5 + d));
    const big = rng.int(2, Math.min(25, 9 + d));
    const [a, b] = rng.chance(0.5) ? [small, big] : [big, small];
    return { text: `${a} × ${b}`, value: a * b };
  }
  const max = 10 + Math.min(80, d * 7);
  let a = rng.int(2, max);
  let b = rng.int(2, max);
  if (rng.chance(0.5)) return { text: `${a} + ${b}`, value: a + b };
  if (b > a) [a, b] = [b, a];
  return { text: `${a} − ${b}`, value: a - b };
}

/** “2 + 2 = 4”, or “2 + 2 = 4, not 5” when the card shows another result. */
const equals = (e: Expr, shown: number): Msg => (shown === e.value ? says('is', { e: e.text, v: e.value }) : says('isNot', { e: e.text, v: e.value, n: shown }));

/** A believable wrong result: off by one or two, off by ten, or with its digits swapped. */
export function nearMiss(rng: Rng, value: number): number {
  const options = [value + 1, value - 1, value + 2, value - 2];
  if (value >= 10) options.push(value + 10, value - 10);
  if (value >= 10 && value < 100 && value % 10 !== 0) options.push((value % 10) * 10 + Math.floor(value / 10));
  return rng.pick(options.filter((v) => v !== value && v >= 0));
}

function exprWhere(rng: Rng, d: number, ok: (value: number) => boolean, fallback: Expr): Expr {
  for (let i = 0; i < 200; i++) {
    const e = makeExpr(rng, d);
    if (ok(e.value)) return e;
  }
  return fallback;
}

/** A limit for "more than X?" that is close to the value, on the side the answer needs. */
function limitFor(rng: Rng, value: number, yes: boolean): number {
  if (!yes && rng.chance(0.2)) return value;
  const offset = rng.int(1, Math.max(2, Math.round(value * 0.15)));
  return yes ? value - offset : value + offset;
}

// ---------- pictures ----------

function makeFaces(rng: Rng, d: number, same: boolean): Draft {
  const count = [4, 6, 6, 9, 9, 9, 12][Math.min(6, Math.floor(d / 1.5))];
  const face: Face = {
    skin: rng.int(0, FACE_VARIANTS.skin - 1),
    eyes: rng.int(0, FACE_VARIANTS.eyes - 1),
    mouth: rng.int(0, FACE_VARIANTS.mouth - 1),
    extra: rng.int(0, FACE_VARIANTS.extra - 1),
  };
  const faces = Array.from({ length: count }, () => ({ ...face }));
  if (!same) {
    const odd = faces[rng.int(0, count - 1)];
    // Early the odd one stands out by two features; later by one small one.
    const features: (keyof Face)[] = d < 2 ? ['eyes', 'mouth'] : [rng.pick(d < 5 ? (['eyes', 'mouth', 'extra'] as const) : (['eyes', 'mouth'] as const))];
    for (const f of features) odd[f] = (odd[f] + rng.int(1, FACE_VARIANTS[f] - 1)) % FACE_VARIANTS[f];
  }
  return { art: { type: 'faces', faces }, prompt: { key: 'q.faces' }, answer: same, because: says(same ? 'facesSame' : 'facesOdd', { n: count }) };
}

/** A convex polygon with `n` corners that are all easy to see, inside a unit circle. */
export function polygon(rng: Rng, n: number): [number, number][] {
  const step = (Math.PI * 2) / n;
  const start = rng.next() * Math.PI * 2;
  // The jitter keeps neighbours at least 0.6 of a step apart, so no corner is flattened away.
  return Array.from({ length: n }, (_, i) => {
    const a = start + i * step + (rng.next() - 0.5) * 0.4 * step;
    return [Math.cos(a), Math.sin(a)];
  });
}

function makeCorners(rng: Rng, d: number, yes: boolean): Draft {
  const max = Math.min(9, 6 + Math.floor(d / 2));
  if (rng.chance(0.55)) {
    const options = [];
    for (let n = 3; n <= max; n++) if ((n % 2 === 0) === yes) options.push(n);
    const n = rng.pick(options);
    return { art: { type: 'polygon', points: polygon(rng, n) }, prompt: { key: 'q.cornersEven' }, answer: yes, because: says(yes ? 'cornersEven' : 'cornersOdd', { n }) };
  }
  const n = rng.int(4, max);
  const x = yes ? n - rng.int(1, 2) : n + rng.int(0, 1);
  return { art: { type: 'polygon', points: polygon(rng, n) }, prompt: { key: 'q.cornersMore', params: { n: x } }, answer: yes, because: says(yes ? 'cornersMore' : 'cornersNotMore', { n, x }) };
}

const SHAPES: readonly Shape[] = ['circle', 'triangle', 'square', 'star'];

function shuffle<T>(rng: Rng, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function makeCount(rng: Rng, d: number, yes: boolean): Draft {
  const [a, b] = shuffle(rng, [...SHAPES]);
  const less = rng.int(2, Math.min(8, 3 + Math.floor(d * 0.7)));
  const more = less + rng.int(1, d < 3 ? 2 : 1);
  const [na, nb] = yes ? [more, less] : [less, more];
  const grid = Math.ceil(Math.sqrt(na + nb + 1));
  const cells = shuffle(rng, Array.from({ length: grid * grid }, (_, i) => i));
  const tokens: Token[] = cells.slice(0, na + nb).map((cell, i) => ({
    shape: i < na ? a : b,
    x: ((cell % grid) + 0.5 + (rng.next() - 0.5) * 0.25) / grid,
    y: (Math.floor(cell / grid) + 0.5 + (rng.next() - 0.5) * 0.25) / grid,
    turn: (rng.next() - 0.5) * 50,
    // Early each shape has its own colour; later the colours mislead.
    tint: d < 2 ? (i < na ? 0 : 1) : rng.int(0, 2),
  }));
  return {
    art: { type: 'tokens', tokens, size: 0.7 / grid },
    prompt: { key: 'q.count', params: { a: `@shape.${a}`, b: `@shape.${b}` } },
    answer: yes,
    because: says('count', { a: `@shape.${a}`, b: `@shape.${b}`, na, nb }),
  };
}

/** Shapes that differ from their mirror image, as grid cells. */
const CHIRAL: [number, number][][] = [
  [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [1, 1]],
  [[1, 0], [1, 1], [0, 2], [1, 2], [0, 3]],
];

function makeTwin(rng: Rng, d: number, yes: boolean): Draft {
  const cells = rng.pick(d < 5 ? CHIRAL.slice(0, 4) : CHIRAL);
  const step = d < 6 ? 90 : 45;
  const turnA = d < 4 ? 0 : rng.int(0, 3) * 90;
  const turnB = turnA + step * rng.int(1, 360 / step - 1);
  return {
    art: { type: 'twin', cells, turnA, turnB, mirrored: !yes },
    prompt: { key: 'q.twin' },
    answer: yes,
    because: says(yes ? 'turned' : 'mirrored'),
  };
}

function makeClock(rng: Rng, d: number, yes: boolean): Draft {
  const hour = rng.int(1, 12);
  const minute = d < 5 ? rng.int(0, 3) * 15 : rng.int(0, 11) * 5;
  const text = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`;
  const wrap = (h: number) => ((h - 1 + 12) % 12) + 1;
  const shown = yes
    ? text(hour, minute)
    : rng.pick(
        [
          text(wrap(hour + 1), minute),
          text(wrap(hour - 1), minute),
          text(hour, (minute + 15) % 60),
          text(hour, (minute + 45) % 60),
          // The hands read the wrong way round.
          text(minute === 0 ? 12 : minute / 5, (hour % 12) * 5),
        ].filter((t) => t !== text(hour, minute)),
      );
  return { art: { type: 'clock', hour, minute }, prompt: { key: 'q.clock', params: { t: shown } }, answer: yes, because: says(yes ? 'clock' : 'clockNot', { t: text(hour, minute), ...(yes ? {} : { x: shown }) }) };
}

function makeDice(rng: Rng, d: number, yes: boolean): Draft {
  const dice = Array.from({ length: d < 4 ? 2 : d < 8 ? 3 : 4 }, () => rng.int(1, 6));
  const sum = dice.reduce((a, b) => a + b, 0);
  const art: Art = { type: 'dice', dice };
  const all: Expr = { text: dice.join(' + '), value: sum };
  if (rng.chance(0.5)) {
    const n = yes ? sum : Math.max(1, sum + rng.pick([-2, -1, 1, 2]));
    return { art, prompt: { key: 'q.diceSum', params: { n } }, answer: yes, because: equals(all, n) };
  }
  const n = yes ? sum - rng.int(1, 2) : sum + rng.int(0, 2);
  return { art, prompt: { key: 'q.diceMore', params: { n } }, answer: yes, because: compared(all, false, n, yes) };
}

// ---------- tricks ----------

export const PALINDROMES: Record<Lang, { yes: string[]; no: string[] }> = {
  en: {
    yes: ['level', 'kayak', 'radar', 'civic', 'rotor', 'refer', 'noon', 'racecar', 'madam', 'tenet', 'stats', 'solos'],
    no: ['lever', 'karate', 'radio', 'civil', 'motor', 'reefer', 'moon', 'raccoon', 'modem', 'tent', 'status', 'solo', 'banana', 'papaya'],
  },
  be: {
    yes: ['казак', 'шалаш', 'радар', 'мадам', 'кабак', 'заказ', 'наган', 'шабаш', 'кок', 'тут'],
    no: ['казка', 'шалік', 'радыё', 'мадэм', 'кабан', 'закон', 'нагар', 'шашкі', 'сокал', 'банан', 'патоп', 'каток', 'барабан', 'топат'],
  },
};

const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

function makeSteps(rng: Rng, d: number, yes: boolean): Draft {
  const step = rng.int(2, Math.min(14, 4 + d)) * (rng.chance(d < 5 ? 0 : 0.4) ? -1 : 1);
  const start = step > 0 ? rng.int(1, 12 + d) : rng.int(5, 12) - step * 4;
  const numbers = Array.from({ length: 5 }, (_, i) => start + step * i);
  let odd = step;
  if (!yes) {
    // Shift everything from one place on: exactly one step is different.
    const from = rng.int(2, 4);
    const by = rng.pick([-1, 1]);
    for (let i = from; i < 5; i++) numbers[i] += by;
    odd = step + by;
  }
  return {
    art: { type: 'row', numbers },
    prompt: { key: 'q.steps' },
    answer: yes,
    because: says(yes ? 'steps' : 'stepsOdd', { s: signed(step), ...(yes ? {} : { o: signed(odd) }) }),
  };
}

const is = (yes: boolean, key: string, v: number, n: number) => (yes ? says(key, { v }) : says(`${key}Not`, { v, n }));

function makeMeta(rng: Rng, _d: number, yes: boolean, ctx: Context): Draft {
  const art: Art = { type: 'meta' };
  const prev = ctx.previous;
  const about = rng.pick([
    'hearts',
    'level',
    ...(prev ? (['answer'] as const) : []),
    // Only after a kind that a question can name; otherwise the answer would always be no.
    ...(prev && META_KINDS.includes(prev.kind) ? (['kind', 'kind', 'kind'] as const) : []),
  ] as const);
  switch (about) {
    case 'answer': {
      const askYes = prev!.answer === yes;
      return { art, prompt: { key: askYes ? 'q.meta.lastYes' : 'q.meta.lastNo' }, answer: yes, because: says(prev!.answer ? 'lastYes' : 'lastNo') };
    }
    case 'kind': {
      const kind = yes ? prev!.kind : rng.pick(META_KINDS.filter((k) => k !== prev!.kind));
      return { art, prompt: { key: `q.meta.had.${kind}` }, answer: yes, because: says('lastKind', { k: `@kind.${prev!.kind}` }) };
    }
    case 'hearts': {
      const n = yes ? ctx.hearts : Math.max(1, ctx.hearts + rng.pick([-1, 1]));
      return { art, prompt: { key: 'q.meta.hearts', params: { n } }, answer: n === ctx.hearts, because: is(n === ctx.hearts, 'hearts', ctx.hearts, n) };
    }
    case 'level': {
      const n = yes ? ctx.level : ctx.level + rng.pick([-1, 1]);
      return { art, prompt: { key: 'q.meta.level', params: { n } }, answer: yes, because: is(yes, 'level', ctx.level, n) };
    }
  }
}

/** Kinds a "did the last card have … on it?" question can name. */
export const META_KINDS: KindId[] = ['faces', 'dice', 'clock', 'corners', 'word'];

// ---------- the table of kinds ----------

export const KINDS: Record<KindId, Kind> = {
  sum: {
    family: 'numbers',
    from: 1,
    time: 1,
    make(rng, d, yes) {
      const e = makeExpr(rng, d);
      const askWrong = d >= 3 && rng.chance(0.35);
      const shown = yes !== askWrong ? e.value : nearMiss(rng, e.value);
      return {
        art: { type: 'lines', lines: [e.text, `= ${shown}`] },
        prompt: { key: askWrong ? 'q.wrong' : 'q.right' },
        answer: yes,
        // “Is it wrong?” about a right sum: a bare sum after “no” would read as a denial.
        because: askWrong && !yes ? says('fine', { e: e.text, v: e.value }) : equals(e, shown),
      };
    },
  },
  faces: { family: 'pictures', from: 1, time: 0.95, make: makeFaces },
  count: { family: 'pictures', from: 1, time: 1, make: makeCount },
  parity: {
    family: 'numbers',
    from: 2,
    time: 1,
    make(rng, d, yes) {
      const odd = rng.chance(0.5);
      const e = exprWhere(rng, d, (v) => (v % 2 === 1) === (odd === yes), odd === yes ? { text: '3 + 4', value: 7 } : { text: '3 + 5', value: 8 });
      return { art: { type: 'lines', lines: [e.text] }, prompt: { key: odd ? 'q.odd' : 'q.even' }, answer: yes, because: says(e.value % 2 ? 'odd' : 'even', { e: e.text, v: e.value }) };
    },
  },
  corners: { family: 'pictures', from: 2, time: 0.95, make: makeCorners },
  ink: {
    family: 'tricks',
    from: 4,
    time: 0.8,
    make(rng, _d, yes) {
      const word = rng.pick(INKS);
      const ink = yes ? word : rng.pick(INKS.filter((c) => c !== word));
      return { art: { type: 'ink', word, ink }, prompt: { key: 'q.ink' }, answer: yes, because: says(yes ? 'ink' : 'inkNot', { w: `@ink.${word}`, i: `@ink.${ink}` }) };
    },
  },
  dice: { family: 'pictures', from: 4, time: 1, make: makeDice },
  than: {
    family: 'numbers',
    from: 4,
    time: 1.05,
    make(rng, d, yes) {
      const e = makeExpr(rng, d);
      const less = rng.chance(0.4);
      const n = less ? e.value + (yes ? 1 : -1) * rng.int(1, Math.max(2, Math.round(e.value * 0.15))) : limitFor(rng, e.value, yes);
      return { art: { type: 'lines', lines: [e.text] }, prompt: { key: less ? 'q.less' : 'q.more', params: { n } }, answer: yes, because: compared(e, less, n, yes) };
    },
  },
  twin: { family: 'pictures', from: 5, time: 1.2, make: makeTwin },
  clock: { family: 'pictures', from: 5, time: 1.05, make: makeClock },
  word: {
    family: 'tricks',
    from: 7,
    time: 1,
    make(rng, _d, yes) {
      const pick = (l: Lang) => rng.pick(PALINDROMES[l][yes ? 'yes' : 'no']);
      const words = { en: pick('en'), be: pick('be') };
      const back = (w: string) => [...w].reverse().join('');
      const because = says('word', { w_en: words.en, w_be: words.be, r_en: back(words.en), r_be: back(words.be) });
      return { art: { type: 'word', words }, prompt: { key: 'q.word' }, answer: yes, because };
    },
  },
  meta: { family: 'tricks', from: 7, time: 0.95, make: makeMeta },
  steps: { family: 'numbers', from: 8, time: 1.25, make: makeSteps },
  versus: {
    family: 'numbers',
    from: 8,
    time: 1.45,
    make(rng, d, yes) {
      const l = makeExpr(rng, d);
      const near = Math.max(3, Math.round(l.value * 0.2));
      const r = exprWhere(rng, d, (v) => v !== l.value && Math.abs(v - l.value) <= near, { text: `${l.value} + 2`, value: l.value + 2 });
      const cmp = l.value > r.value === yes ? '>' : '<';
      return {
        art: { type: 'lines', lines: [l.text, cmp, r.text] },
        prompt: { key: 'q.right' },
        answer: yes,
        because: says(yes ? 'versus' : 'versusNot', { a: l.value, c: l.value > r.value ? '>' : '<', b: r.value }),
      };
    },
  },
};

export const KIND_IDS = Object.keys(KINDS) as KindId[];

/** Kinds that come in with this level's deck. */
export function newKinds(level: number): KindId[] {
  return KIND_IDS.filter((k) => KINDS[k].from === level);
}

export function makeCard(rng: Rng, kind: KindId, ctx: Context, id: number): Card {
  const yes = rng.chance(0.5);
  return { id, kind, ...KINDS[kind].make(rng, ctx.level - 1, yes, ctx) };
}
