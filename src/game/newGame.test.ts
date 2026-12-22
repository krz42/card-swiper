import { describe, expect, it } from 'vitest';
import { cardKey, initialState, reduce, type Action } from './engine';
import { questionText } from './texts';

const yes: Action = { type: 'answer', yes: true };
const no: Action = { type: 'answer', yes: false };

/** The playful cards as the task's Notes list them (wording waits for the human's yes, AC4). */
const PLAYFUL = [
  'Are you sure you don’t want to start a new game?',
  'Really? Not even one?',
  'The cards are getting lonely. New game?',
  'Just one quick game?',
  'Your brain called. It wants a game. Start?',
  'Fine. But how about now?',
];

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
    const over = reduce(reduce(initialState(1), yes), { type: 'tick', dt: 100 });
    expect(over.phase).toBe('over');
    expect(questionText(over)).toBe('Play again?');
    expect(reduce(over, yes).phase).toBe('playing');
    const nudged = reduce(over, no);
    expect(nudged.phase).toBe('over');
    expect(PLAYFUL).toContain(questionText(nudged));
  });

  it('two hundred nos never run out, never repeat the card just shown, and show every playful card', () => {
    let s = initialState(7);
    const shown: (string | null)[] = [];
    for (let i = 0; i < 200; i++) {
      s = reduce(s, no);
      shown.push(questionText(s));
    }
    expect(s.phase).toBe('start');
    for (let i = 1; i < shown.length; i++) expect(shown[i]).not.toBe(shown[i - 1]);
    expect(new Set(shown)).toEqual(new Set(PLAYFUL));
  });

  it('the playful cards come in random order: the same seed gives the same order, other seeds another', () => {
    const order = (seed: number) => {
      let s = initialState(seed);
      return Array.from({ length: 12 }, () => questionText((s = reduce(s, no))));
    };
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
});
