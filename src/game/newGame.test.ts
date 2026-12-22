import { describe, expect, it } from 'vitest';
import { canAnswer, cardKey, initialState, questionText, reduce, type Action, type GameState } from './engine';
import { TEXTS as TEXTS_MODULE } from './texts';

const yes: Action = { type: 'answer', yes: true };
const no: Action = { type: 'answer', yes: false };

/** The playful cards, written out here so a change of wording is a deliberate change of this spec, with the answer that starts a game on each. */
const PLAYFUL: Record<string, 'yes' | 'no'> = {
  'Are you sure you don’t want to start a new game?': 'no',
  'You really don’t want even one?': 'no',
  'The cards are getting lonely. New game?': 'yes',
  'Just one quick game?': 'yes',
  'Your brain called. It wants a game. Start?': 'yes',
  'Fine. But how about now?': 'yes',
};
const TEXTS = Object.keys(PLAYFUL);
const STARTS_ON_YES = TEXTS.filter((t) => PLAYFUL[t] === 'yes');

/** The game-over card once it has settled and takes answers (0.8 s after it appeared). */
const gameOver = (seed: number) => {
  const over = reduce(reduce(initialState(seed), yes), { type: 'tick', dt: 100 });
  return reduce(over, { type: 'tick', dt: 0.8 });
};

/** The answer that does not start a game on the card shown: no on the card's own question, and per card on a playful one. */
function decline(s: GameState): Action {
  const text = questionText(s);
  const startsOn = text !== null && text in PLAYFUL ? PLAYFUL[text] : 'yes';
  return startsOn === 'yes' ? no : yes;
}

/** Declines the card shown, then waits 0.3 s for the next card to enter, as a player reading it would. */
const declineAndRead = (s: GameState) => reduce(reduce(s, decline(s)), { type: 'tick', dt: 0.3 });

/** Declines `times` times and returns the texts shown after each, and the last state. */
function keepDeclining(s: GameState, times: number) {
  const shown: (string | null)[] = [];
  for (let i = 0; i < times; i++) {
    s = declineAndRead(s);
    shown.push(questionText(s));
  }
  return { s, shown };
}

/** Declines until the card shows `text`. */
function declineUntil(s: GameState, text: string): GameState {
  for (let i = 0; i < 500 && questionText(s) !== text; i++) s = declineAndRead(s);
  expect(questionText(s)).toBe(text);
  return s;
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
    expect(TEXTS).toContain(questionText(s));
  });

  it('the game-over card asks "Play again?"; a yes starts a game, a no shows a playful card', () => {
    const over = gameOver(1);
    expect(over.phase).toBe('over');
    expect(questionText(over)).toBe('Play again?');
    expect(reduce(over, yes).phase).toBe('playing');
    const nudged = reduce(over, no);
    expect(nudged.phase).toBe('over');
    expect(TEXTS).toContain(questionText(nudged));
  });

  for (const [card, from, phase] of [
    ['start', () => initialState(7), 'start'],
    ['game-over', () => gameOver(7), 'over'],
  ] as const) {
    it(`a no on "Are you sure you don’t want to start a new game?" on the ${card} card starts a game; a yes brings another playful card`, () => {
      const asked = declineUntil(from(), 'Are you sure you don’t want to start a new game?');
      expect(reduce(asked, no).phase).toBe('playing');
      const nudged = reduce(asked, yes);
      expect(nudged.phase).toBe(phase);
      expect(TEXTS).toContain(questionText(nudged));
    });

    it(`on the ${card} card each playful card starts a game on its own answer: no on a negated question, yes on the others`, () => {
      for (const text of TEXTS) {
        const asked = declineUntil(from(), text);
        expect(reduce(asked, PLAYFUL[text] === 'yes' ? yes : no).phase).toBe('playing');
      }
    });

    it(`the first playful card after the ${card} card's own question always starts on a yes`, () => {
      for (let seed = 0; seed < 300; seed++) {
        const own = card === 'start' ? initialState(seed) : gameOver(seed);
        const first = questionText(reduce(own, no));
        expect(STARTS_ON_YES).toContain(first);
      }
    });

    it(`two hundred declines on the ${card} card never run out, never repeat the card just shown, and show every playful card`, () => {
      const { s, shown } = keepDeclining(from(), 200);
      expect(s.phase).toBe(phase);
      for (let i = 1; i < shown.length; i++) expect(shown[i]).not.toBe(shown[i - 1]);
      expect(new Set(shown)).toEqual(new Set(TEXTS));
    });
  }

  it('each no picks at random, not from a shuffled round: some six cards in a row show one twice', () => {
    const { shown } = keepDeclining(initialState(7), 198);
    const rounds = Array.from({ length: shown.length / TEXTS.length }, (_, r) =>
      shown.slice(r * TEXTS.length, (r + 1) * TEXTS.length),
    );
    expect(rounds.some((round) => new Set(round).size < round.length)).toBe(true);
  });

  it('the same seed gives the same order, other seeds another', () => {
    const order = (seed: number) => keepDeclining(initialState(seed), 12).shown;
    expect(order(3)).toEqual(order(3));
    const orders = new Set([1, 2, 3, 4, 5].map((seed) => order(seed).join('|')));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('every playful card is a new card, so it enters like a question card', () => {
    let s = initialState(1);
    const keys = new Set([cardKey(s)]);
    for (let i = 0; i < 5; i++) keys.add(cardKey((s = declineAndRead(s))));
    expect(keys.size).toBe(6);
  });

  it('for 0.8 s after the game ends the game-over card takes no answer, so taps meant for the last question neither skip it nor start a game', () => {
    const justOver = reduce(reduce(initialState(1), yes), { type: 'tick', dt: 100 });
    expect(justOver.phase).toBe('over');
    expect(canAnswer(justOver)).toBe(false);
    expect(reduce(justOver, no)).toBe(justOver);
    expect(reduce(justOver, yes)).toBe(justOver);
    const almost = reduce(justOver, { type: 'tick', dt: 0.7 });
    expect(reduce(almost, yes).phase).toBe('over');
    const settled = reduce(almost, { type: 'tick', dt: 0.1 });
    expect(canAnswer(settled)).toBe(true);
    expect(reduce(settled, yes).phase).toBe('playing');
  });

  it('a playful card takes no answer until it has entered (0.3 s), so a fast tap meant for the card before cannot land on it', () => {
    const nudged = reduce(initialState(1), no);
    expect(canAnswer(nudged)).toBe(false);
    expect(reduce(nudged, no)).toBe(nudged);
    expect(reduce(nudged, yes)).toBe(nudged);
    const entered = reduce(nudged, { type: 'tick', dt: 0.3 });
    expect(canAnswer(entered)).toBe(true);
    expect(reduce(entered, decline(entered)).phase).toBe('start');
  });

  it('two no-means-start cards never come one after the other', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { shown } = keepDeclining(initialState(seed), 200);
      for (let i = 1; i < shown.length; i++) {
        const pair = [PLAYFUL[shown[i - 1]!], PLAYFUL[shown[i]!]];
        expect(pair).not.toEqual(['no', 'no']);
      }
    }
  });

  it('the playful card list always has a card that starts on yes and more than one card', () => {
    expect(TEXTS_MODULE.playful.length).toBeGreaterThan(1);
    expect(TEXTS_MODULE.playful.some((card) => card.startsOn === 'yes')).toBe(true);
  });

  it('a question card never shows a new-game text, even right after a playful card', () => {
    const playing = reduce(declineAndRead(initialState(1)), yes);
    expect(playing.phase).toBe('playing');
    expect(questionText(playing)).toBeNull();
  });
});
