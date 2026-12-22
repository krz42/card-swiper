import { describe, expect, it } from 'vitest';
import { initialState, reduce, type Action } from './engine';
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
});
