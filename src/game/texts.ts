// The questions on the start and game-over cards and the playful cards, in one place, so they can be translated in one place.
// Plain data: the engine reads it (questionText, startsOn in engine.ts); this module imports nothing.

/** A playful card and the answer that starts a game on it: yes, or no on a negated question ("Are you sure you don’t…?"). */
export interface PlayfulCard {
  text: string;
  startsOn: 'yes' | 'no';
}

export const TEXTS = {
  newGame: 'Start a new game?',
  playAgain: 'Play again?',
  /** Shown after a no on the start or game-over card, one at a time, picked at random. */
  playful: [
    { text: 'Are you sure you don’t want to start a new game?', startsOn: 'no' },
    { text: 'You really don’t want even one?', startsOn: 'no' },
    { text: 'The cards are getting lonely. New game?', startsOn: 'yes' },
    { text: 'Just one quick game?', startsOn: 'yes' },
    { text: 'Your brain called. It wants a game. Start?', startsOn: 'yes' },
    { text: 'Fine. But how about now?', startsOn: 'yes' },
  ] satisfies readonly PlayfulCard[],
} as const;
