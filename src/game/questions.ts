import type { Rng } from './rng';

export type Op = '+' | '−' | '×';

export interface Expr {
  a: number;
  op: Op;
  b: number;
  value: number;
}

export type QuestionKind =
  | 'isCorrect'
  | 'isWrong'
  | 'isOdd'
  | 'isEven'
  | 'greaterThan'
  | 'lessThan'
  | 'comparison';

export const QUESTION_KINDS: readonly QuestionKind[] = [
  'isCorrect',
  'isWrong',
  'isOdd',
  'isEven',
  'greaterThan',
  'lessThan',
  'comparison',
];

export interface Question {
  id: number;
  kind: QuestionKind;
  /** The big line on the card, e.g. "7 × 8 = 54". */
  statement: string;
  /** The small line under it, e.g. "Is it correct?". */
  prompt: string;
  /** The right answer: true = swipe right (yes). */
  answer: boolean;
}

export const MAX_LEVEL = 6;

export function levelFor(correctAnswers: number): number {
  return Math.min(MAX_LEVEL, Math.floor(correctAnswers / 5));
}

export function evaluate(a: number, op: Op, b: number): number {
  switch (op) {
    case '+':
      return a + b;
    case '−':
      return a - b;
    case '×':
      return a * b;
  }
}

export function formatExpr(e: Expr): string {
  return `${e.a} ${e.op} ${e.b}`;
}

/** A random two-number expression; numbers grow with the level. */
export function randomExpr(rng: Rng, level: number): Expr {
  const mulChance = 0.25 + level * 0.04;
  if (rng.chance(mulChance)) {
    const small = rng.int(2, 5 + level);
    const big = rng.int(2, 10 + level * 2);
    const [a, b] = rng.chance(0.5) ? [small, big] : [big, small];
    return { a, op: '×', b, value: a * b };
  }
  const max = 10 + level * 6;
  let a = rng.int(1, max);
  let b = rng.int(1, max);
  if (rng.chance(0.5)) {
    return { a, op: '+', b, value: a + b };
  }
  // Negative answers only from level 2 on.
  if (level < 2 && b > a) [a, b] = [b, a];
  return { a, op: '−', b, value: a - b };
}

/** A believable wrong result: off by one or two, off by ten, or digits swapped. */
export function plausibleWrong(rng: Rng, value: number): number {
  const candidates = [value + 1, value - 1, value + 2, value - 2];
  if (Math.abs(value) >= 10) candidates.push(value + 10, value - 10);
  const abs = Math.abs(value);
  // Swap two digits (47 -> 74), but not for round numbers: 20 -> 02 is not a believable mistake.
  if (abs >= 10 && abs < 100 && abs % 10 !== 0) {
    const swapped = (abs % 10) * 10 + Math.floor(abs / 10);
    if (swapped !== abs) candidates.push(Math.sign(value) * swapped);
  }
  return rng.pick(candidates.filter((c) => c !== value));
}

function exprWithParity(rng: Rng, level: number, odd: boolean): Expr {
  for (let i = 0; i < 100; i++) {
    const e = randomExpr(rng, level);
    if ((Math.abs(e.value) % 2 === 1) === odd) return e;
  }
  // Practically unreachable; keep a valid fallback.
  return odd ? { a: 3, op: '+', b: 4, value: 7 } : { a: 3, op: '+', b: 5, value: 8 };
}

type Cmp = '<' | '>' | '=' | '≤' | '≥';

function compare(l: number, cmp: Cmp, r: number): boolean {
  switch (cmp) {
    case '<':
      return l < r;
    case '>':
      return l > r;
    case '=':
      return l === r;
    case '≤':
      return l <= r;
    case '≥':
      return l >= r;
  }
}

function closePair(rng: Rng, level: number): [Expr, Expr] {
  let best: [Expr, Expr] | null = null;
  for (let i = 0; i < 60; i++) {
    const l = randomExpr(rng, level);
    const r = randomExpr(rng, level);
    const gap = Math.abs(l.value - r.value);
    const allowed = Math.max(3, Math.round(Math.max(Math.abs(l.value), Math.abs(r.value)) * 0.2));
    if (gap <= allowed) return [l, r];
    if (!best || gap < Math.abs(best[0].value - best[1].value)) best = [l, r];
  }
  return best!;
}

export function makeQuestion(rng: Rng, level: number, id: number, kind?: QuestionKind): Question {
  const k = kind ?? rng.pick(QUESTION_KINDS);
  const yes = rng.chance(0.5);

  switch (k) {
    case 'isCorrect':
    case 'isWrong': {
      const e = randomExpr(rng, level);
      // For "is it correct" a yes-card shows the true value; for "is it wrong" a yes-card shows a wrong one.
      const showTrue = k === 'isCorrect' ? yes : !yes;
      const shown = showTrue ? e.value : plausibleWrong(rng, e.value);
      return {
        id,
        kind: k,
        statement: `${formatExpr(e)} = ${shown}`,
        prompt: k === 'isCorrect' ? 'Is it correct?' : 'Is it wrong?',
        answer: yes,
      };
    }
    case 'isOdd':
    case 'isEven': {
      const wantOdd = k === 'isOdd' ? yes : !yes;
      const e = exprWithParity(rng, level, wantOdd);
      return {
        id,
        kind: k,
        statement: formatExpr(e),
        prompt: k === 'isOdd' ? 'Is the answer odd?' : 'Is the answer even?',
        answer: yes,
      };
    }
    case 'greaterThan':
    case 'lessThan': {
      const e = randomExpr(rng, level);
      const spread = Math.max(2, Math.round(Math.abs(e.value) * 0.2));
      const offset = rng.int(1, spread);
      // greaterThan + yes: value > X, so X is below the value. lessThan + yes: X is above it.
      const below = k === 'greaterThan' ? yes : !yes;
      const x = below ? e.value - offset : e.value + offset;
      return {
        id,
        kind: k,
        statement: formatExpr(e),
        prompt: k === 'greaterThan' ? `Is it more than ${x}?` : `Is it less than ${x}?`,
        answer: yes,
      };
    }
    case 'comparison': {
      const [l, r] = closePair(rng, level);
      const all: Cmp[] = ['<', '>', '=', '≤', '≥'];
      // '=' is rarely true, so offer it only when it is true or as an occasional trap.
      const options = all.filter((c) => compare(l.value, c, r.value) === yes && (c !== '=' || yes || rng.chance(0.3)));
      const cmp = options.length > 0 ? rng.pick(options) : yes ? '≤' : '>';
      const answer = compare(l.value, cmp, r.value);
      return {
        id,
        kind: k,
        statement: `${formatExpr(l)} ${cmp} ${formatExpr(r)}`,
        prompt: 'Is it true?',
        answer,
      };
    }
  }
}
