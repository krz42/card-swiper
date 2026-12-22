// The questions on the start and game-over cards and the playful cards, in one place, so they can be translated in one place.
// Plain data: the engine reads it (questionText in engine.ts); this module imports nothing.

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
