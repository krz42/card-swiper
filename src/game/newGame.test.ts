import { describe, expect, it } from 'vitest';
import { initialState, reduce, type Action } from './engine';
import { questionText } from './texts';

const yes: Action = { type: 'answer', yes: true };

describe('the new-game question', () => {
  it('the start card asks "Start a new game?"', () => {
    expect(questionText(initialState(1))).toBe('Start a new game?');
  });

  it('a yes on the start card starts a game', () => {
    expect(reduce(initialState(1), yes).phase).toBe('playing');
  });
});
