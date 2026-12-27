// The whole game as a pure reducer: (state, action) -> state.
// No timers, no DOM, no Math.random: the UI feeds time in with `tick`, randomness comes from the seed in the state.
// That makes the rules testable, lets bots play thousands of games (scripts/simulate.ts) and lets a run be saved and resumed.

import { createRng, type Rng } from './rng';
import { KINDS, KIND_IDS, makeCard, newKinds, type Card, type KindId, type Msg } from './cards';
import { PERKS, count, drawOffers, type PerkId } from './perks';
import { drawBoss, isBossLevel, type BossId } from './bosses';
import { NUDGES } from './nudges';

export const CONFIG = {
  hearts: { start: 3, max: 4 },
  levelCards: 10,
  /** Seconds for a card of time 1: `first` on level 1, times `shrink` on each next level. With no floor every run ends. */
  clock: { first: 10, shrink: 0.94, newKind: 1.5, ticktock: 0.6, echo: 1.35, slowSand: 1.25, rush: 0.75, less: 0.9, trickster: 0.75, bossHunter: 0.85 },
  points: { right: 10, quick: 5, quickDraw: 10, side: 10, otherSide: -5, perfect: 100, tip: 300 },
  /** A right answer in the first part of the clock is quick. */
  quickShare: 0.35,
  /** Cards the snack adds to the next level. */
  snackCards: 3,
  /** Share of the score a mistake takes with a hot streak, and the phoenix when it saves the run. */
  toll: { hotStreak: 0.1, phoenix: 0.5 },
  comboEvery: 5,
  medicEvery: 12,
  /** Share of the clock that the first pause on a card leaves at least; the next ones give nothing back. */
  resumeShare: 0.5,
  /** Seconds Blink leaves the card open, for a card of time 1. */
  blinkAfter: 1.7,
  /** Share of the clock left when the "tell" shows. */
  tellShare: 0.4,
  /** Share of the clock left when the heart starts to beat. */
  dangerShare: 0.4,
  /** Seconds a card takes no answer after it appears, so a tap meant for the card before cannot land on it. */
  settle: { nudge: 0.3, begin: 0.25, late: 0.25, next: 0.25, reward: 0.6, ready: 0.45, over: 0.9 },
} as const;

/** start: the first card. ready: the card before a level. reward: the choice of a perk. over: the last card. */
export type Phase = 'start' | 'ready' | 'playing' | 'reward' | 'over';
export type Side = 'left' | 'right' | 'up';

/** What was true about the card that was answered; the words finish the player's sentence. */
export interface Fact {
  yes: boolean;
  because: Msg;
  /** Fibber wants the opposite of it. */
  lie: boolean;
}

export type GameEvent =
  | { type: 'right'; fact: Fact | null; points: number; combo: number; comboUp: boolean; quick: boolean; maybe: boolean }
  | { type: 'wrong'; fact: Fact | null; /** What the player said; null when the time ran out. */ said: boolean | null; timeout: boolean; /** Points a deal took for it. */ lost: number; saved: 'armour' | 'phoenix' | null }
  | { type: 'healed' }
  | { type: 'level'; perfect: boolean; points: number; boss: BossId | null }
  | { type: 'took'; perk: PerkId }
  | { type: 'browse' }
  | { type: 'begin'; boss: BossId | null }
  | { type: 'nudge' }
  | { type: 'over'; newBest: boolean };

export interface Best {
  score: number;
  level: number;
}

export interface GameState {
  phase: Phase;
  paused: boolean;
  level: number;
  boss: BossId | null;
  bossesMet: BossId[];
  card: Card | null;
  /** The card before this one, for Echo and for cards that ask about it. */
  previous: Card | null;
  /** Cards already answered on this level. */
  done: number;
  mistakes: number;
  /** Cards added to this level only. */
  extraCards: number;
  /** Kinds still owed to this level's deck, so a new kind is sure to appear. */
  owed: KindId[];
  /** Kinds met in this run: the first card of a kind gets more time. */
  seen: KindId[];
  /** The card on the table is the first of its kind in this run. */
  firstOfKind: boolean;
  score: number;
  best: Best;
  hearts: number;
  maxHearts: number;
  /** Seconds this card has, and what is left of them. */
  limit: number;
  timeLeft: number;
  /** Seconds the card has been on the table. */
  age: number;
  /** Pauses while this card was due. */
  pauses: number;
  streak: number;
  /** Right answers since the last mistake; unlike the streak, nothing softens its end. */
  unbroken: number;
  longestStreak: number;
  rightTotal: number;
  wrongTotal: number;
  perks: PerkId[];
  phoenixUsed: boolean;
  armourLeft: number;
  maybesLeft: number;
  offers: PerkId[];
  offerIndex: number;
  /** The game that just ended beat the best score before it. */
  newBest: boolean;
  /** Index in NUDGES of the playful card on the table; null: the card's own question. */
  nudge: number | null;
  /** The player asked for a moment on the ready card. */
  waiting: boolean;
  /** Seconds before the card on the table takes answers. */
  settle: number;
  rngState: number;
  /** Grows with every new card of any sort, so each one is a new object on the table. */
  serial: number;
  /** The latest events, for sound and effects; `seq` only grows. */
  events: { seq: number; event: GameEvent }[];
  seq: number;
}

export type Action =
  | { type: 'answer'; side: Side }
  /** Puts one of the three offers on top. */
  | { type: 'offer'; index: number }
  | { type: 'tick'; dt: number }
  | { type: 'pause' }
  | { type: 'resume' }
  /** Ends the current run, if any, and starts a new one. */
  | { type: 'restart' };

export function initialState(seed: number, best: Best = { score: 0, level: 0 }): GameState {
  return {
    phase: 'start',
    paused: false,
    level: 0,
    boss: null,
    bossesMet: [],
    card: null,
    previous: null,
    done: 0,
    mistakes: 0,
    extraCards: 0,
    owed: [],
    seen: [],
    firstOfKind: false,
    score: 0,
    best,
    hearts: CONFIG.hearts.start,
    maxHearts: CONFIG.hearts.max,
    limit: 1,
    timeLeft: 1,
    age: 0,
    pauses: 0,
    streak: 0,
    unbroken: 0,
    longestStreak: 0,
    rightTotal: 0,
    wrongTotal: 0,
    perks: [],
    phoenixUsed: false,
    armourLeft: 0,
    maybesLeft: 0,
    offers: [],
    offerIndex: 0,
    newBest: false,
    nudge: null,
    waiting: false,
    settle: 0,
    rngState: seed >>> 0,
    serial: 0,
    events: [],
    seq: 0,
  };
}

// ---------- what the rules say right now; the UI reads these too ----------

export function has(s: GameState, perk: PerkId): boolean {
  return s.perks.includes(perk);
}

export function levelCards(s: GameState): number {
  return CONFIG.levelCards - 2 * count(s.perks, 'shortDeck') + count(s.perks, 'slowSand') + s.extraCards;
}

/** True while yes is on the left. The pact holds for the whole run; Mirra swaps the sides once more while her cards are played. */
export function isMirrored(s: GameState): boolean {
  if (s.phase === 'start' || s.phase === 'over') return false;
  return has(s, 'mirrorPact') !== (s.boss === 'mirra' && s.phase === 'playing');
}

/** The answer the rules want for the card on the table; null when any will do (a card Echo gives to remember). */
export function wanted(s: GameState): boolean | null {
  if (!s.card) return null;
  if (s.boss === 'echo') return s.previous ? s.previous.answer : null;
  return s.boss === 'fibber' ? !s.card.answer : s.card.answer;
}

/** The truth behind the answer that is due: Echo asks about the card before. */
function factOf(s: GameState): Fact | null {
  const card = s.boss === 'echo' ? s.previous : s.card;
  return card && { yes: card.answer, because: card.because, lie: s.boss === 'fibber' };
}

export function comboEvery(s: GameState): number {
  return CONFIG.comboEvery - count(s.perks, 'hotStreak') + count(s.perks, 'softLanding');
}

export function combo(s: GameState): number {
  return 1 + (has(s, 'rushPact') ? 1 : 0) + Math.floor(s.streak / comboEvery(s));
}

/** Blink has turned the card away. */
export function isHidden(s: GameState): boolean {
  return s.phase === 'playing' && s.boss === 'blink' && s.card !== null && s.age > CONFIG.blinkAfter * KINDS[s.card.kind].time;
}

/** The side the card leans to, when the "tell" shows it. */
export function tellSide(s: GameState): 'left' | 'right' | null {
  if (s.phase !== 'playing' || !has(s, 'tell') || s.timeLeft > s.limit * CONFIG.tellShare) return null;
  const want = wanted(s);
  return want === null ? null : want !== isMirrored(s) ? 'right' : 'left';
}

export function isDanger(s: GameState): boolean {
  return s.phase === 'playing' && s.timeLeft < s.limit * CONFIG.dangerShare;
}

export function canAnswer(s: GameState): boolean {
  return !s.paused && s.settle === 0;
}

export function canMaybe(s: GameState): boolean {
  return s.phase === 'playing' && s.maybesLeft > 0 && wanted(s) !== null;
}

export function inRun(s: GameState): boolean {
  return s.phase !== 'start' && s.phase !== 'over';
}

/** True while the clock must keep ticking: a card is timed or settling. */
export function needsClock(s: GameState): boolean {
  return !s.paused && (s.phase === 'playing' || s.settle > 0);
}

/** The kinds a level brings in for the first time. */
export function freshKinds(s: GameState): KindId[] {
  return newKinds(s.level).filter((k) => !s.seen.includes(k));
}

// ---------- the steps of a run ----------

function emit(s: GameState, event: GameEvent): GameState {
  const seq = s.seq + 1;
  return { ...s, seq, events: [...s.events.slice(-7), { seq, event }] };
}

function withRng<T>(s: GameState, use: (rng: Rng) => T): [T, GameState] {
  const rng = createRng(s.rngState);
  const result = use(rng);
  return [result, { ...s, rngState: rng.state }];
}

/** The best score, the current run included: a run that is given up counts too. */
function bestWith(s: GameState): Best {
  return { score: Math.max(s.best.score, s.score), level: s.score > 0 ? Math.max(s.best.level, s.level) : s.best.level };
}

function newRun(s: GameState): GameState {
  const fresh: GameState = { ...initialState(s.rngState, bestWith(s)), serial: s.serial, events: s.events, seq: s.seq };
  // The player has just said yes to a game: the first level starts without another question.
  return beginLevel(enterLevel(fresh, 1));
}

function enterLevel(s: GameState, level: number): GameState {
  const [boss, next] = withRng(s, (rng) => (isBossLevel(level) ? drawBoss(rng, level, s.bossesMet) : null));
  return {
    ...next,
    phase: 'ready',
    level,
    boss,
    bossesMet: boss ? [...s.bossesMet, boss] : s.bossesMet,
    card: null,
    previous: null,
    done: 0,
    mistakes: 0,
    extraCards: 0,
    offers: [],
    armourLeft: count(s.perks, 'armour'),
    maybesLeft: count(s.perks, 'maybe'),
    waiting: false,
    settle: CONFIG.settle.ready,
    serial: s.serial + 1,
  };
}

function beginLevel(s: GameState): GameState {
  const fresh = freshKinds(s);
  const begun: GameState = { ...s, phase: 'playing', settle: CONFIG.settle.begin, owed: [...fresh, ...fresh] };
  return dealCard(emit(begun, { type: 'begin', boss: s.boss }));
}

function pickKind(rng: Rng, s: GameState): KindId {
  const left = levelCards(s) - s.done;
  const last = s.card?.kind ?? s.previous?.kind;
  if (s.owed.length > 0 && (s.owed.length >= left || rng.chance(0.55))) {
    return rng.pick(s.owed.filter((k) => k !== last).concat(s.owed.every((k) => k === last) ? s.owed : []));
  }
  const open = KIND_IDS.filter(
    (k) =>
      KINDS[k].from <= s.level &&
      k !== last &&
      // Questions about the card before make no sense when a boss plays with answers and memory.
      (k !== 'meta' || s.boss === null),
  );
  return rng.pick(open);
}

function limitFor(s: GameState, kind: KindId, firstOfKind: boolean): number {
  const c = CONFIG.clock;
  let t = c.first * c.shrink ** (s.level - 1) * KINDS[kind].time;
  if (firstOfKind) t *= c.newKind;
  if (s.boss === 'ticktock') t *= c.ticktock;
  if (s.boss === 'echo') t *= c.echo;
  if (has(s, 'rushPact')) t *= c.rush;
  if (has(s, 'trickster') && KINDS[kind].family === 'tricks') t *= c.trickster;
  if (has(s, 'bossHunter') && s.boss) t *= c.bossHunter;
  t *= c.less ** (count(s.perks, 'spareHeart') + count(s.perks, 'shortDeck') + count(s.perks, 'tell'));
  return t * c.slowSand ** count(s.perks, 'slowSand');
}

function dealCard(s: GameState, kind?: KindId): GameState {
  const previous = s.card;
  const [card, next] = withRng(s, (rng) =>
    makeCard(rng, kind ?? pickKind(rng, s), { level: s.level, hearts: s.hearts, previous }, s.serial + 1),
  );
  const firstOfKind = !s.seen.includes(card.kind);
  const limit = limitFor(s, card.kind, firstOfKind);
  const owedAt = s.owed.indexOf(card.kind);
  return {
    ...next,
    card,
    previous,
    owed: owedAt < 0 ? s.owed : s.owed.filter((_, i) => i !== owedAt),
    seen: firstOfKind ? [...s.seen, card.kind] : s.seen,
    firstOfKind,
    limit,
    timeLeft: limit,
    age: 0,
    pauses: 0,
    serial: s.serial + 1,
  };
}

/** The card is answered: the next one, or the end of the level. */
function advance(s: GameState): GameState {
  const done = s.done + 1;
  if (done < levelCards(s)) return dealCard({ ...s, done });

  const perfect = s.mistakes === 0;
  let next: GameState = { ...s, done };
  let points = 0;
  if (perfect && s.hearts >= s.maxHearts) points = CONFIG.points.perfect;
  next = emit({ ...next, score: next.score + points }, { type: 'level', perfect, points, boss: s.boss });
  if (perfect && !has(s, 'armour')) next = heal(next);
  if (s.boss && !has(s, 'medic')) next = heal(next);
  if (s.boss && has(s, 'bossHunter')) next = heal(next);

  const [offers, rolled] = withRng(next, (rng) => drawOffers(rng, s.perks, s.level, s.boss !== null, { now: next.hearts, max: next.maxHearts }));
  return { ...rolled, phase: 'reward', offers, offerIndex: 0, settle: CONFIG.settle.reward, serial: s.serial + 1 };
}

function heal(s: GameState): GameState {
  return s.hearts < s.maxHearts ? emit({ ...s, hearts: s.hearts + 1 }, { type: 'healed' }) : s;
}

function answerRight(s: GameState, yes: boolean, maybe: boolean): GameState {
  const quick = s.pauses === 0 && s.timeLeft >= s.limit * (1 - CONFIG.quickShare);
  const p = CONFIG.points;
  let base: number = p.right;
  if (quick) base += p.quick + p.quickDraw * count(s.perks, 'quickDraw');
  if (!maybe && has(s, yes ? 'optimist' : 'pessimist')) base += p.side;
  if (!maybe && has(s, yes ? 'pessimist' : 'optimist')) base += p.otherSide;

  // “Maybe” is right, but the combo starts over.
  const streak = maybe ? 0 : s.streak + 1;
  const unbroken = s.unbroken + 1;
  const after = { ...s, streak, unbroken };
  const times = combo(after);
  const family = s.card ? KINDS[s.card.kind].family : null;
  let gain = base * times;
  if (has(s, 'mathDegree')) gain *= family === 'numbers' ? 2 : family === 'pictures' ? 0.5 : 1;
  if (has(s, 'sharpEye')) gain *= family === 'pictures' ? 2 : family === 'numbers' ? 0.5 : 1;
  if (family === 'tricks' && has(s, 'trickster')) gain *= 3;
  if (has(s, 'cliffhanger')) gain *= s.hearts === 1 ? 3 : s.hearts > 2 ? 0.5 : 1;
  if (!quick && has(s, 'quickDraw')) gain *= 0.5;
  if (s.boss && has(s, 'bossHunter')) gain *= 2;
  if (has(s, 'mirrorPact')) gain *= 2;
  if (has(s, 'glassPact')) gain *= 3;
  gain = Math.ceil(gain);

  let next = emit(
    { ...after, score: s.score + gain, longestStreak: Math.max(s.longestStreak, unbroken), rightTotal: s.rightTotal + 1 },
    { type: 'right', fact: factOf(s), points: gain, combo: times, comboUp: times > combo(s), quick, maybe },
  );
  if (has(s, 'medic') && unbroken % CONFIG.medicEvery === 0) next = heal(next);
  return advance(next);
}

function answerWrong(s: GameState, said: boolean | null): GameState {
  const armoured = s.armourLeft > 0;
  const phoenix = !armoured && s.hearts === 1 && has(s, 'phoenix') && !s.phoenixUsed;
  const hearts = armoured || phoenix ? s.hearts : s.hearts - 1;
  const timeout = said === null;
  // The mistake that ends the run takes no points: the final score is the one the player saw.
  const toll = hearts === 0 ? 0 : phoenix ? CONFIG.toll.phoenix : Math.min(1, CONFIG.toll.hotStreak * count(s.perks, 'hotStreak'));
  const lost = Math.floor(s.score * toll);
  const next = emit(
    {
      ...s,
      score: s.score - lost,
      hearts,
      armourLeft: s.armourLeft - (armoured ? 1 : 0),
      phoenixUsed: s.phoenixUsed || phoenix,
      mistakes: s.mistakes + 1,
      wrongTotal: s.wrongTotal + 1,
      unbroken: 0,
      streak: has(s, 'softLanding') ? Math.floor(s.streak / 2) : 0,
    },
    { type: 'wrong', fact: factOf(s), said, timeout, lost, saved: armoured ? 'armour' : phoenix ? 'phoenix' : null },
  );
  if (hearts === 0) return endRun(next);
  const after = advance(next);
  // The next card came by itself: an answer meant for the one before must not land on it.
  return timeout && after.phase === 'playing' ? { ...after, settle: CONFIG.settle.late } : after;
}

function endRun(s: GameState): GameState {
  const newBest = s.score > s.best.score;
  return emit(
    {
      ...s,
      phase: 'over',
      best: bestWith(s),
      newBest,
      nudge: null,
      settle: CONFIG.settle.over,
      serial: s.serial + 1,
    },
    { type: 'over', newBest },
  );
}

/**
 * Declining a new game: a playful card at random, never the one just shown.
 * After a card that started on yes the player keeps the same gesture, so the next card may be negated; after the
 * card's own question or a negated card the next one starts on yes, so a negated card is never first and never follows another.
 */
function nudgeOn(s: GameState): GameState {
  const afterYesCard = s.nudge !== null && NUDGES[s.nudge].startsOn === 'yes';
  const options = NUDGES.map((_, i) => i).filter((i) => i !== s.nudge && (afterYesCard || NUDGES[i].startsOn === 'yes'));
  const [nudge, next] = withRng(s, (rng) => rng.pick(options));
  return emit({ ...next, nudge, settle: CONFIG.settle.nudge, serial: s.serial + 1 }, { type: 'nudge' });
}

function startsOnYes(s: GameState): boolean {
  return s.nudge === null || NUDGES[s.nudge].startsOn === 'yes';
}

function take(s: GameState, perk: PerkId): GameState {
  let next: GameState = PERKS[perk].rarity === 'treat' ? s : { ...s, perks: [...s.perks, perk] };
  next = emit(next, { type: 'took', perk });
  if (perk === 'spareHeart') next = heal({ ...next, maxHearts: next.maxHearts + 1 });
  if (perk === 'snack') next = heal(next);
  if (perk === 'tip') next = { ...next, score: next.score + CONFIG.points.tip * s.level, hearts: next.hearts - 1 };
  // The glass pact caps hearts at two, whatever comes before or after it.
  if (has(next, 'glassPact')) next = { ...next, maxHearts: 2, hearts: Math.min(2, next.hearts) };
  next = enterLevel(next, s.level + 1);
  return perk === 'snack' ? { ...next, extraCards: CONFIG.snackCards } : next;
}

function answer(s: GameState, side: Side): GameState {
  if (side === 'up') {
    const want = wanted(s);
    // Nothing to be unsure about on a card to remember.
    if (want === null || !canMaybe(s)) return s;
    return answerRight({ ...s, maybesLeft: s.maybesLeft - 1 }, want, true);
  }
  const yes = (side === 'right') !== isMirrored(s);
  switch (s.phase) {
    case 'start':
    case 'over':
      return yes === startsOnYes(s) ? newRun(s) : nudgeOn(s);
    case 'ready':
      if (yes) return beginLevel(s);
      return emit({ ...s, waiting: true, settle: CONFIG.settle.nudge, serial: s.serial + 1 }, { type: 'nudge' });
    case 'reward':
      return yes ? take(s, s.offers[s.offerIndex]) : browse(s, (s.offerIndex + 1) % s.offers.length);
    case 'playing': {
      const want = wanted(s);
      if (want === null) return remembered(s);
      return want === yes ? answerRight(s, yes, false) : answerWrong(s, yes);
    }
  }
}

/** A card that Echo gives to remember is not an answer: no points, and the level is not shorter by it. */
function remembered(s: GameState): GameState {
  return emit(dealCard(s), { type: 'browse' });
}

/**
 * Another card of the same kind: a pause gives no free look at the card and no way round its kind. The clock goes on from
 * where it was. After a break nobody has to know what the card before was, so Echo begins again and no card asks about it.
 */
function resumeCard(s: GameState): GameState {
  const share = s.timeLeft / s.limit;
  const next = dealCard({ ...s, card: null }, s.card?.kind);
  const limit = s.limit;
  return {
    ...next,
    limit,
    timeLeft: limit * (s.pauses === 0 ? Math.max(share, CONFIG.resumeShare) : share),
    pauses: s.pauses + 1,
    firstOfKind: s.firstOfKind,
    owed: s.owed,
    settle: CONFIG.settle.begin,
  };
}

function browse(s: GameState, index: number): GameState {
  return emit({ ...s, offerIndex: index, settle: CONFIG.settle.next, serial: s.serial + 1 }, { type: 'browse' });
}

export function reduce(s: GameState, action: Action): GameState {
  switch (action.type) {
    case 'answer':
      return canAnswer(s) ? answer(s, action.side) : s;

    case 'offer':
      return s.phase === 'reward' && !s.paused && action.index !== s.offerIndex && action.index in s.offers
        ? browse(s, action.index)
        : s;

    case 'tick': {
      if (action.dt <= 0 || s.paused) return s;
      if (s.settle > 0) {
        // Snap the float remainder of summed frame times to zero.
        const settle = s.settle - action.dt;
        return { ...s, settle: settle < 1e-9 ? 0 : settle };
      }
      if (s.phase !== 'playing') return s;
      const timeLeft = s.timeLeft - action.dt;
      if (timeLeft > 0) return { ...s, timeLeft, age: s.age + action.dt };
      const spent = { ...s, timeLeft: 0, age: s.limit };
      return wanted(s) === null ? { ...remembered(spent), settle: CONFIG.settle.late } : answerWrong(spent, null);
    }

    case 'pause':
      return s.paused ? s : { ...s, paused: true };

    case 'resume': {
      if (!s.paused) return s;
      const resumed = { ...s, paused: false };
      return s.phase === 'playing' ? resumeCard(resumed) : resumed;
    }

    case 'restart':
      return newRun({ ...s, paused: false });
  }
}
