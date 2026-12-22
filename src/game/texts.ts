// Every text on the start and game-over cards lives here, and the UI reads them only from here,
// so V2 can translate them in one place.

import type { GameState } from './engine';

export const TEXTS = {
  newGame: 'Start a new game?',
  playAgain: 'Play again?',
  /** Shown after a no on the start or game-over card, one at a time, picked at random. */
  playful: [
    'Are you sure you don’t want to start a new game?',
    'Really? Not even one?',
    'The cards are getting lonely. New game?',
    'Just one quick game?',
    'Your brain called. It wants a game. Start?',
    'Fine. But how about now?',
  ],
} as const;

/** The question the start or game-over card shows; null on the other cards. */
export function questionText(state: GameState): string | null {
  if (state.nudge) return TEXTS.playful[state.nudge.index];
  switch (state.phase) {
    case 'start':
      return TEXTS.newGame;
    case 'over':
      return TEXTS.playAgain;
    default:
      return null;
  }
}
