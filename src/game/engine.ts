// The whole game as a pure reducer: (state, action) -> state.
// No timers, no DOM, no Math.random: the UI feeds time in with `tick`, randomness comes from the seed in the state.
// That makes the rules testable and lets bots play thousands of games (scripts/simulate.ts).

import { createRng } from './rng';
import { levelFor, makeQuestion, type Question } from './questions';
import { TEXTS } from './texts';

export const CONFIG = {
  clock: {
    start: 15,
    min: 3,
    max: 30,
    /** Above this share of the clock left a correct answer gives the high bonus. */
    high: 0.75,
    mid: 0.5,
  },
  points: {
    high: 3,
    mid: 2,
    low: 1,
    correctStreak3: 5,
    correctStreak5: 10,
    wrongStreak3: -5,
    wrongStreak5: -10,
    win: 100,
    winPerSecondLeft: 10,
  },
  /** Seconds the game-over card takes no answer after it appears: taps meant for the last question must not skip it. */
  overSettle: 0.8,
  /** Seconds a playful card takes no answer after it appears (its enter animation): a fast tap meant for the card before must not land on it. */
  playfulSettle: 0.3,
  seconds: {
    correctStreak3: 1,
    correctStreak5: 3,
    wrong: -1,
    wrongStreak3: -3,
    wrongStreak5: -5,
  },
} as const;

export type Phase = 'start' | 'playing' | 'paused' | 'over';
export type EndReason = 'win' | 'timeout';

export interface AnswerEvent {
  /** Increases with every answer, so the UI can restart its animations. */
  seq: number;
  correct: boolean;
  /** Each part of the score change, in the order to show them: [speed points, streak or win bonus]. */
  points: number[];
  /** Change of the round time in seconds (streak bonus or penalty). */
  roundTimeDelta: number;
}

export interface GameState {
  phase: Phase;
  endReason: EndReason | null;
  card: Question;
  score: number;
  best: number;
  /** Seconds a card gets after a correct answer. */
  roundTime: number;
  /** Seconds left for the current card. */
  timeLeft: number;
  correctStreak: number;
  wrongStreak: number;
  correctTotal: number;
  wrongTotal: number;
  /** Total seconds played in this game. */
  elapsed: number;
  lastEvent: AnswerEvent | null;
  /** Bonus part of a win, for the game-over card. */
  winBonus: number;
  /** The game that just ended beat the previous best score. */
  newBest: boolean;
  /** The playful card shown on the start or game-over card after the player declined: its index in TEXTS.playful, and a count that grows with each one so each is a new card. Null: the card's own question. */
  nudge: { index: number; seq: number } | null;
  /** Seconds before the card on the table takes answers (the game-over card, CONFIG.overSettle); 0 otherwise. */
  settle: number;
  rngState: number;
  nextCardId: number;
}

export type Action =
  | { type: 'answer'; yes: boolean }
  | { type: 'tick'; dt: number }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'restart' };

/** Placeholder before the first question; its text comes from questionText (texts.ts). */
const START_CARD: Question = {
  id: 0,
  kind: 'isCorrect',
  statement: '',
  prompt: '',
  answer: true,
};

export function initialState(seed: number, best = 0): GameState {
  return {
    phase: 'start',
    endReason: null,
    card: START_CARD,
    score: 0,
    best,
    roundTime: CONFIG.clock.start,
    timeLeft: CONFIG.clock.start,
    correctStreak: 0,
    wrongStreak: 0,
    correctTotal: 0,
    wrongTotal: 0,
    elapsed: 0,
    lastEvent: null,
    winBonus: 0,
    newBest: false,
    nudge: null,
    settle: 0,
    rngState: seed >>> 0,
    nextCardId: 1,
  };
}

function withNewCard(state: GameState): GameState {
  const rng = createRng(state.rngState);
  const card = makeQuestion(rng, levelFor(state.correctTotal), state.nextCardId);
  return { ...state, card, rngState: rng.state, nextCardId: state.nextCardId + 1 };
}

function newGame(state: GameState): GameState {
  const fresh = initialState(state.rngState, state.best);
  return withNewCard({ ...fresh, phase: 'playing', nextCardId: state.nextCardId });
}

/**
 * Declining the start or game-over card: a playful card at random, never the one just shown.
 * After a card that started on yes the player keeps the same gesture, so the next card may be negated; after the card's own question or a negated card, the next one starts on yes, so a negated card is never first and never follows another.
 */
function nudge(state: GameState): GameState {
  const rng = createRng(state.rngState);
  const current = state.nudge?.index;
  const afterYesCard = current !== undefined && TEXTS.playful[current].startsOn === 'yes';
  const candidates = TEXTS.playful
    .map((card, index) => ({ card, index }))
    .filter(({ card, index }) => index !== current && (afterYesCard || card.startsOn === 'yes'));
  const { index } = rng.pick(candidates);
  return {
    ...state,
    nudge: { index, seq: (state.nudge?.seq ?? 0) + 1 },
    settle: CONFIG.playfulSettle,
    rngState: rng.state,
  };
}

/** The answer that starts a game on the start or game-over card: yes on its own question, and each playful card's own. */
function startsOnYes(state: GameState): boolean {
  return state.nudge ? TEXTS.playful[state.nudge.index].startsOn === 'yes' : true;
}

function endGame(state: GameState, reason: EndReason): GameState {
  return {
    ...state,
    phase: 'over',
    endReason: reason,
    best: Math.max(state.best, state.score),
    newBest: state.score > state.best,
    settle: CONFIG.overSettle,
  };
}

function speedPoints(state: GameState): number {
  const share = state.timeLeft / state.roundTime;
  if (share > CONFIG.clock.high) return CONFIG.points.high;
  if (share > CONFIG.clock.mid) return CONFIG.points.mid;
  return CONFIG.points.low;
}

function clampRound(t: number): number {
  return Math.min(CONFIG.clock.max, Math.max(CONFIG.clock.min, t));
}

function answer(state: GameState, yes: boolean): GameState {
  const correct = state.card.answer === yes;
  const seq = (state.lastEvent?.seq ?? 0) + 1;
  const speed = speedPoints(state);

  if (correct) {
    const correctStreak = state.correctStreak + 1;
    const base: GameState = { ...state, correctTotal: state.correctTotal + 1, wrongStreak: 0 };

    // Win: a correct answer while the round time is already at the maximum.
    if (state.roundTime >= CONFIG.clock.max) {
      const bonus = CONFIG.points.win + Math.ceil(state.timeLeft * CONFIG.points.winPerSecondLeft);
      const score = state.score + speed + bonus;
      return endGame(
        {
          ...base,
          score,
          correctStreak,
          winBonus: bonus,
          lastEvent: { seq, correct, points: [speed, bonus], roundTimeDelta: 0 },
        },
        'win',
      );
    }

    let bonus = 0;
    let seconds = 0;
    let streak = correctStreak;
    if (correctStreak === 5) {
      bonus = CONFIG.points.correctStreak5;
      seconds = CONFIG.seconds.correctStreak5;
      streak = 0;
    } else if (correctStreak === 3) {
      bonus = CONFIG.points.correctStreak3;
      seconds = CONFIG.seconds.correctStreak3;
    }
    const roundTime = clampRound(state.roundTime + seconds);
    return withNewCard({
      ...base,
      score: state.score + speed + bonus,
      correctStreak: streak,
      roundTime,
      timeLeft: roundTime,
      lastEvent: {
        seq,
        correct,
        points: bonus ? [speed, bonus] : [speed],
        roundTimeDelta: roundTime - state.roundTime,
      },
    });
  }

  const wrongStreak = state.wrongStreak + 1;
  let penalty = 0;
  let seconds: number = CONFIG.seconds.wrong;
  let streak = wrongStreak;
  if (wrongStreak === 5) {
    penalty = CONFIG.points.wrongStreak5;
    seconds = CONFIG.seconds.wrongStreak5;
    streak = 0;
  } else if (wrongStreak === 3) {
    penalty = CONFIG.points.wrongStreak3;
    seconds = CONFIG.seconds.wrongStreak3;
  }
  const roundTime = clampRound(state.roundTime + seconds);
  const timeLeft = state.timeLeft + seconds;
  const next: GameState = {
    ...state,
    // The score never goes below zero; only the clock ends a game.
    score: Math.max(0, state.score - speed + penalty),
    wrongTotal: state.wrongTotal + 1,
    correctStreak: 0,
    wrongStreak: streak,
    roundTime,
    timeLeft: Math.max(0, timeLeft),
    lastEvent: {
      seq,
      correct,
      points: penalty ? [-speed, penalty] : [-speed],
      roundTimeDelta: roundTime - state.roundTime,
    },
  };
  if (timeLeft <= 0) return endGame(next, 'timeout');
  return withNewCard(next);
}

export function reduce(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'answer':
      if (!canAnswer(state)) return state;
      if (state.phase === 'start' || state.phase === 'over') {
        return action.yes === startsOnYes(state) ? newGame(state) : nudge(state);
      }
      return answer(state, action.yes);

    case 'tick': {
      if (action.dt <= 0) return state;
      if (state.settle > 0) {
        // Snap a float remainder of summed frame times (0.8 - 0.7 - 0.1 > 0) to zero.
        const settle = state.settle - action.dt;
        return { ...state, settle: settle < 1e-9 ? 0 : settle };
      }
      if (state.phase !== 'playing') return state;
      const timeLeft = state.timeLeft - action.dt;
      const next = { ...state, timeLeft: Math.max(0, timeLeft), elapsed: state.elapsed + action.dt };
      return timeLeft <= 0 ? endGame(next, 'timeout') : next;
    }

    case 'pause':
      return state.phase === 'playing' ? { ...state, phase: 'paused' } : state;

    case 'resume':
      // A new card on resume: pausing must not give free thinking time.
      return state.phase === 'paused' ? withNewCard({ ...state, phase: 'playing' }) : state;

    case 'restart':
      return newGame(state);
  }
}

/** True when the card on the table takes a yes or a no: every card, except while the game is paused and while a card settles. */
export function canAnswer(state: GameState): boolean {
  return state.phase !== 'paused' && state.settle === 0;
}

/** True while the clock must keep ticking: a game is running or a card is settling. */
export function needsClock(state: GameState): boolean {
  return state.phase === 'playing' || state.settle > 0;
}

/** The question the start or game-over card shows (a playful card after a no); null on the other cards. */
export function questionText(state: GameState): string | null {
  if (state.phase !== 'start' && state.phase !== 'over') return null;
  if (state.nudge) return TEXTS.playful[state.nudge.index].text;
  return state.phase === 'start' ? TEXTS.newGame : TEXTS.playAgain;
}

/** Identity of the card on the table: a new key is a new card, which enters with its animation. */
export function cardKey(state: GameState): string {
  return `${state.phase}-${state.card.id}-${state.nudge?.seq ?? 0}`;
}

/** True while one more correct answer wins the game. */
export function isWinNext(state: GameState): boolean {
  return state.phase === 'playing' && state.roundTime >= CONFIG.clock.max;
}

/** True when the clock is about to run out. */
export function isLastChance(state: GameState): boolean {
  return state.phase === 'playing' && state.timeLeft <= CONFIG.clock.min;
}
