import { describe, expect, it } from 'vitest';
import { CONFIG, initialState, reduce, type Action, type GameState } from './engine';

const play = (s: GameState, ...actions: Action[]) => actions.reduce(reduce, s);
const started = () => play(initialState(42), { type: 'answer', yes: true });
const right = (s: GameState): Action => ({ type: 'answer', yes: s.card.answer });
const wrong = (s: GameState): Action => ({ type: 'answer', yes: !s.card.answer });

function answerRight(s: GameState, times = 1): GameState {
  for (let i = 0; i < times; i++) s = reduce(s, right(s));
  return s;
}
function answerWrong(s: GameState, times = 1): GameState {
  for (let i = 0; i < times; i++) s = reduce(s, wrong(s));
  return s;
}

describe('engine', () => {
  it('starts on the start card, where the clock waits and a yes begins the game', () => {
    const s = initialState(1);
    expect(s.phase).toBe('start');
    expect(reduce(s, { type: 'tick', dt: 100 }).phase).toBe('start');
    const begun = reduce(s, { type: 'answer', yes: true });
    expect(begun.phase).toBe('playing');
    expect(begun.timeLeft).toBe(CONFIG.clock.start);
  });

  it('gives speed points: 3 when fast, 2 in the middle, 1 when slow', () => {
    let s = started();
    s = answerRight(s);
    expect(s.score).toBe(3);
    s = play(s, { type: 'tick', dt: s.roundTime * 0.4 });
    s = answerRight(s);
    expect(s.score).toBe(5);
    s = play(s, { type: 'tick', dt: s.roundTime * 0.6 });
    s = answerRight(s); // third in a row: +1 and streak bonus +5
    expect(s.score).toBe(5 + 1 + CONFIG.points.correctStreak3);
  });

  it('adds the streak bonuses to the score and the clock (V0 showed them but did not add them)', () => {
    let s = answerRight(started(), 3);
    expect(s.score).toBe(9 + 5);
    expect(s.roundTime).toBe(16);
    expect(s.timeLeft).toBe(16);
    s = answerRight(s, 2);
    expect(s.score).toBe(15 + 5 + 10);
    expect(s.roundTime).toBe(19);
    expect(s.correctStreak).toBe(0);
    expect(s.lastEvent?.points).toEqual([3, 10]);
  });

  it('never lets the score go below zero and does not end the game for it', () => {
    const s = answerWrong(started());
    expect(s.score).toBe(0);
    expect(s.phase).toBe('playing');
    expect(s.lastEvent?.points).toEqual([-3]);
  });

  it('takes time for mistakes, more for streaks of mistakes', () => {
    let s = answerRight(started(), 4); // round 16
    s = answerWrong(s);
    expect(s.roundTime).toBe(15);
    expect(s.timeLeft).toBe(15);
    s = answerWrong(s, 2);
    expect(s.roundTime).toBe(11); // -1, then -3 on the third
    expect(s.timeLeft).toBe(11);
  });

  it('ends the game when the clock runs out', () => {
    let s = started();
    s = play(s, { type: 'tick', dt: CONFIG.clock.start + 0.01 });
    expect(s.phase).toBe('over');
    expect(s.endReason).toBe('timeout');
  });

  it('ends the game when a penalty takes the last second', () => {
    let s = play(started(), { type: 'tick', dt: CONFIG.clock.start - 0.5 });
    s = answerWrong(s);
    expect(s.phase).toBe('over');
    expect(s.endReason).toBe('timeout');
  });

  it('wins with a correct answer at the maximum round time', () => {
    let s: GameState = { ...started(), roundTime: CONFIG.clock.max, timeLeft: 20 };
    s = answerRight(s);
    expect(s.phase).toBe('over');
    expect(s.endReason).toBe('win');
    expect(s.winBonus).toBe(CONFIG.points.win + 200);
    expect(s.best).toBe(s.score);
  });

  it('can reach the win by streaks alone', () => {
    let s = started();
    let answers = 0;
    while (s.phase === 'playing' && answers < 100) {
      s = answerRight(s);
      answers++;
    }
    expect(s.endReason).toBe('win');
    expect(answers).toBeGreaterThan(10);
    expect(answers).toBeLessThan(30);
  });

  it('keeps the best score across games', () => {
    let s = play(answerRight(started(), 3), { type: 'tick', dt: 100 });
    const best = s.best;
    expect(best).toBe(14);
    s = play(s, { type: 'answer', yes: true });
    expect(s.phase).toBe('playing');
    expect(s.score).toBe(0);
    s = play(s, { type: 'tick', dt: 100 });
    expect(s.best).toBe(best);
  });

  it('on the game-over card only a right swipe starts again', () => {
    const over = play(started(), { type: 'tick', dt: 100 });
    expect(reduce(over, { type: 'answer', yes: false })).toBe(over);
    expect(reduce(over, { type: 'answer', yes: true }).phase).toBe('playing');
  });

  it('pause stops the clock and resume shows a new card', () => {
    const s = started();
    const paused = play(s, { type: 'pause' }, { type: 'tick', dt: 5 });
    expect(paused.timeLeft).toBe(s.timeLeft);
    expect(play(paused, { type: 'answer', yes: true })).toBe(paused);
    const resumed = reduce(paused, { type: 'resume' });
    expect(resumed.phase).toBe('playing');
    expect(resumed.card.id).not.toBe(s.card.id);
  });

  it('is deterministic for a seed', () => {
    const a = answerRight(started(), 7);
    const b = answerRight(started(), 7);
    expect(a.card).toEqual(b.card);
  });
});
