// Every text on the start and game-over cards lives here, and the UI reads them only from here,
// so V2 can translate them in one place.

import type { GameState } from './engine';

export const TEXTS = {
  newGame: 'Start a new game?',
} as const;

/** The question the start or game-over card shows; null on the other cards. */
export function questionText(state: GameState): string | null {
  switch (state.phase) {
    case 'start':
      return TEXTS.newGame;
    default:
      return null;
  }
}
