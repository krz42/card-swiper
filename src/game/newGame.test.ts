import { describe, expect, it } from 'vitest';
import { cardKey, initialState, questionText, reduce, type Action, type GameState } from './engine';

const yes: Action = { type: 'answer', yes: true };
const no: Action = { type: 'answer', yes: false };

/** The playful card texts, written out here so a change of wording is a deliberate change of this spec. */
const PLAYFUL = [
  'Are you sure you don’t want to start a new game?',
  'Really? Not even one?',
  'The cards are getting lonely. New game?',
  'Just one quick game?',
  'Your brain called. It wants a game. Start?',
  'Fine. But how about now?',
];

const gameOver = (seed: number) => reduce(reduce(initialState(seed), yes), { type: 'tick', dt: 100 });

/** Answers no `times` times and returns the texts shown after each no, and the last state. */
function sayNo(s: GameState, times: number) {
  const shown: (string | null)[] = [];
  for (let i = 0; i < times; i++) {
    s = reduce(s, no);
    shown.push(questionText(s));
  }
  return { s, shown };
}

describe('the new-game question', () => {
  it('the start card asks "Start a new game?"', () => {
    expect(questionText(initialState(1))).toBe('Start a new game?');
  });

  it('a yes on the start card starts a game', () => {
    expect(reduce(initialState(1), yes).phase).toBe('playing');
  });

  it('a no on the start card keeps the player there and shows a playful card', () => {
    const s = reduce(initialState(1), no);
    expect(s.phase).toBe('start');
    expect(PLAYFUL).toContain(questionText(s));
  });

  it('the game-over card asks "Play again?"; a yes starts a game, a no shows a playful card', () => {
    const over = gameOver(1);
    expect(over.phase).toBe('over');
    expect(questionText(over)).toBe('Play again?');
    expect(reduce(over, yes).phase).toBe('playing');
    const nudged = reduce(over, no);
    expect(nudged.phase).toBe('over');
    expect(PLAYFUL).toContain(questionText(nudged));
  });

  for (const [card, from, phase] of [
    ['start', () => initialState(7), 'start'],
    ['game-over', () => gameOver(7), 'over'],
  ] as const) {
    it(`two hundred nos on the ${card} card never run out, never repeat the card just shown, and show every playful card`, () => {
      const { s, shown } = sayNo(from(), 200);
      expect(s.phase).toBe(phase);
      for (let i = 1; i < shown.length; i++) expect(shown[i]).not.toBe(shown[i - 1]);
      expect(new Set(shown)).toEqual(new Set(PLAYFUL));
    });
  }

  it('each no picks at random, not from a shuffled round: some six nos in a row show a card twice', () => {
    const { shown } = sayNo(initialState(7), 198);
    const rounds = Array.from({ length: shown.length / PLAYFUL.length }, (_, r) =>
      shown.slice(r * PLAYFUL.length, (r + 1) * PLAYFUL.length),
    );
    expect(rounds.some((round) => new Set(round).size < round.length)).toBe(true);
  });

  it('the same seed gives the same order, other seeds another', () => {
    const order = (seed: number) => sayNo(initialState(seed), 12).shown;
    expect(order(3)).toEqual(order(3));
    const orders = new Set([1, 2, 3, 4, 5].map((seed) => order(seed).join('|')));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('every no brings a new card, so it enters like a question card', () => {
    let s = initialState(1);
    const keys = new Set([cardKey(s)]);
    for (let i = 0; i < 5; i++) keys.add(cardKey((s = reduce(s, no))));
    expect(keys.size).toBe(6);
  });

  it('a question card never shows a new-game text, even right after a no', () => {
    const playing = reduce(reduce(initialState(1), no), yes);
    expect(playing.phase).toBe('playing');
    expect(questionText(playing)).toBeNull();
  });
});
