import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { MAX_LEVEL, QUESTION_KINDS, makeQuestion, type Question } from './questions';

// An independent check of each card: parse the text the player sees and work the answer out again.
function evalExpr(text: string): number {
  const m = text.trim().match(/^(-?\d+) ([+−×]) (-?\d+)$/);
  if (!m) throw new Error(`not an expression: "${text}"`);
  const a = Number(m[1]);
  const b = Number(m[3]);
  return m[2] === '+' ? a + b : m[2] === '−' ? a - b : a * b;
}

function expectedAnswer(q: Question): boolean {
  switch (q.kind) {
    case 'isCorrect':
    case 'isWrong': {
      const [left, shown] = q.statement.split(' = ');
      const right = evalExpr(left) === Number(shown);
      return q.kind === 'isCorrect' ? right : !right;
    }
    case 'isOdd':
      return Math.abs(evalExpr(q.statement)) % 2 === 1;
    case 'isEven':
      return Math.abs(evalExpr(q.statement)) % 2 === 0;
    case 'greaterThan':
    case 'lessThan': {
      const x = Number(q.prompt.match(/(-?\d+)\?$/)![1]);
      const v = evalExpr(q.statement);
      return q.kind === 'greaterThan' ? v > x : v < x;
    }
    case 'comparison': {
      const m = q.statement.match(/^(.+) ([<>=≤≥]) (.+)$/)!;
      const l = evalExpr(m[1]);
      const r = evalExpr(m[3]);
      const cmp = m[2];
      return cmp === '<' ? l < r : cmp === '>' ? l > r : cmp === '=' ? l === r : cmp === '≤' ? l <= r : l >= r;
    }
  }
}

describe('makeQuestion', () => {
  for (const kind of QUESTION_KINDS) {
    it(`${kind}: every card is answered right and "yes" is about half`, () => {
      const rng = createRng(1234);
      let yes = 0;
      const n = 4000;
      for (let i = 0; i < n; i++) {
        const q = makeQuestion(rng, i % (MAX_LEVEL + 1), i, kind);
        expect(q.answer, `${q.statement} | ${q.prompt}`).toBe(expectedAnswer(q));
        if (q.answer) yes++;
      }
      expect(yes / n).toBeGreaterThan(0.42);
      expect(yes / n).toBeLessThan(0.58);
    });
  }

  it('shows no negative answers on the first two levels', () => {
    const rng = createRng(99);
    for (let i = 0; i < 3000; i++) {
      const q = makeQuestion(rng, i % 2, i, 'isOdd');
      expect(evalExpr(q.statement)).toBeGreaterThanOrEqual(0);
    }
  });

  it('wrong results stay close enough to look believable', () => {
    const rng = createRng(7);
    for (let i = 0; i < 3000; i++) {
      const q = makeQuestion(rng, 3, i, 'isCorrect');
      const [left, shown] = q.statement.split(' = ');
      const v = evalExpr(left);
      const digitsSwapped = [...String(Math.abs(v))].reverse().join('') === String(Math.abs(Number(shown)));
      expect(Math.abs(v - Number(shown)) <= 10 || digitsSwapped, `${q.statement}`).toBe(true);
    }
  });
});
