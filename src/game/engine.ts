// The whole game as a pure reducer: (state, action) -> state.
// No timers, no DOM, no Math.random: the UI feeds time in with `tick`, randomness comes from the seed in the state.
// That makes the rules testable, lets bots play thousands of games (scripts/simulate.ts) and lets a run be saved and resumed.

import { createRng, type Rng } from './rng';
import { KINDS, KIND_IDS, makeCard, newKinds, type Card, type KindId, type Msg } from './cards';
import { CURSES, GIFTS, OFFERS, count, drawDeals, type CurseId, type Deal, type GiftId } from './deals';
import { drawBoss, isBossLevel, type BossId } from './bosses';
import { NUDGES } from './nudges';

export const CONFIG = {
  hearts: { start: 3, max: 4 },
  /** The first levels are shorter; the last number is for all the others. */
  levelCards: [6, 8, 10],
  /** Mistakes that one armour takes on itself. */
  armour: 2,
  /** Hearts the phoenix comes back with. */
  phoenixHearts: 2,
  /** Seconds for a card of time 1: `first` on level 1, times `shrink` on each next level. With no floor every run ends. */
  clock: { first: 10, shrink: 0.94, newKind: 1.5, ticktock: 0.7, echo: 1.35, slowSand: 1.2, rush: 0.8, sprint: 0.67, bossTime: 0.75 },
  /** `perfect` and `tip` are for every level so far. */
  points: { right: 10, quick: 5, quickDraw: 10, side: 10, tax: -3, perfect: 50, tip: 150 },
  /** A right answer in the first part of the clock is quick. */
  quickShare: 0.35,
  /** The last cards of a level, where the sprint takes time. */
  sprintCards: 3,
  /** Which card of every four lies upside down. */
  upsideEvery: 4,
  /** Share of the score that a mistake takes under the toll, and the fire at once. */
  lose: { toll: 0.1, burn: 0.25 },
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

/** start: the first card. ready: the card before a level. reward: the choice of a deal. over: the last card. */
export type Phase = 'start' | 'ready' | 'playing' | 'reward' | 'over';
/**
 * The cards of the choice, all of them questions. cleared: ready to choose? skip: go on with nothing? offer: this one?
 * random: one unseen? found: what the unseen one was.
 */
export type Step = 'cleared' | 'skip' | 'offer' | 'random' | 'found';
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
  | { type: 'wrong'; fact: Fact | null; /** What the player said; null when the time ran out. */ said: boolean | null; timeout: boolean; /** Points the toll took for it. */ lost: number; /** The combo before and after. */ combo: [number, number]; saved: 'armour' | 'phoenix' | null }
  | { type: 'healed' }
  | { type: 'level'; perfect: boolean; points: number; boss: BossId | null }
  | { type: 'took'; deal: Deal }
  | { type: 'found'; deal: Deal }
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
  /** The most hearts held in this run; the screen shows room only for these, so nobody starts with one “missing”. */
  mostHearts: number;
  /** What a beaten boss did about a heart, for the card after the level. */
  bossHeart: 'given' | 'refused' | null;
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
  gifts: GiftId[];
  curses: CurseId[];
  /** Mistakes the armour can still take. */
  armourLeft: number;
  maybesLeft: number;
  step: Step;
  /** Three open deals and the unseen one. */
  offers: Deal[];
  offerIndex: number;
  /** The game that just ended beat the best score before it. */
  newBest: boolean;
  /** Index in NUDGES of the playful card on the table; null: the card's own question. */
  nudge: number | null;
  /** The player asked for a moment before going on. */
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
    owed: [],
    seen: [],
    firstOfKind: false,
    score: 0,
    best,
    hearts: CONFIG.hearts.start,
    maxHearts: CONFIG.hearts.max,
    mostHearts: CONFIG.hearts.start,
    bossHeart: null,
    limit: 1,
    timeLeft: 1,
    age: 0,
    pauses: 0,
    streak: 0,
    unbroken: 0,
    longestStreak: 0,
    rightTotal: 0,
    wrongTotal: 0,
    gifts: [],
    curses: [],
    armourLeft: 0,
    maybesLeft: 0,
    step: 'cleared',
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

export function held(s: GameState, id: GiftId | CurseId): number {
  return count<string>(s.gifts, id) + count<string>(s.curses, id);
}

export function has(s: GameState, id: GiftId | CurseId): boolean {
  return held(s, id) > 0;
}

export function levelCards(s: GameState): number {
  const cards = CONFIG.levelCards;
  return cards[Math.min(Math.max(s.level, 1), cards.length) - 1] + 2 * (held(s, 'longDeck') - held(s, 'shortDeck'));
}

/** True while yes is on the left. The curse holds for the whole run; Mirra swaps the sides once more while her cards are played. */
export function isMirrored(s: GameState): boolean {
  if (s.phase === 'start' || s.phase === 'over') return false;
  return has(s, 'mirror') !== (s.boss === 'mirra' && s.phase === 'playing');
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
  return CONFIG.comboEvery - held(s, 'hotStreak') + held(s, 'slowCombo');
}

export function combo(s: GameState): number {
  return 1 + held(s, 'headStart') + Math.floor(s.streak / comboEvery(s));
}

/** Blink has turned the card away. */
export function isHidden(s: GameState): boolean {
  return s.phase === 'playing' && s.boss === 'blink' && s.card !== null && s.age > CONFIG.blinkAfter * KINDS[s.card.kind].time;
}

/** This card lies upside down. A card that already spins does not. */
export function isUpside(s: GameState): boolean {
  return s.phase === 'playing' && has(s, 'upside') && s.boss !== 'dizzy' && s.done % CONFIG.upsideEvery === CONFIG.upsideEvery - 1;
}

/** The deal on the table, if there is one. */
export function dealShown(s: GameState): Deal | null {
  if (s.phase !== 'reward') return null;
  return s.step === 'offer' ? s.offers[s.offerIndex] : s.step === 'found' ? s.offers[OFFERS] : null;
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

function enterLevel(s: GameState, level: number, bossAnyway = false): GameState {
  const [boss, next] = withRng(s, (rng) => (bossAnyway || isBossLevel(level) ? drawBoss(rng, level, s.bossesMet) : null));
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
    offers: [],
    offerIndex: 0,
    maybesLeft: held(s, 'maybe'),
    waiting: false,
    settle: CONFIG.settle.ready,
    serial: s.serial + 1,
  };
}

/** The next level. The card before it is shown only when it has something to tell: a boss or new kinds. */
function nextLevel(s: GameState, bossAnyway = false): GameState {
  const next = enterLevel(s, s.level + 1, bossAnyway);
  return next.boss || freshKinds(next).length > 0 ? next : beginLevel(next);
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
  if (s.boss && has(s, 'bossTime')) t *= c.bossTime;
  if (has(s, 'sprint') && s.done >= levelCards(s) - CONFIG.sprintCards) t *= c.sprint;
  return t * c.slowSand ** held(s, 'slowSand') * c.rush ** held(s, 'rush');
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
  const points = perfect ? CONFIG.points.perfect * s.level : 0;
  next = emit({ ...next, score: next.score + points }, { type: 'level', perfect, points, boss: s.boss });
  // A level without mistakes is paid with clean gifts, not with a heart.
  if (s.boss && !has(s, 'noHeal')) next = heal(next);
  if (s.boss && has(s, 'bossHunter')) next = heal(next);

  next = { ...next, bossHeart: next.hearts > s.hearts ? 'given' : s.boss && has(s, 'noHeal') ? 'refused' : null };
  const [offers, rolled] = withRng(next, (rng) => drawDeals(rng, { ...next, boss: s.boss !== null }, perfect));
  return { ...rolled, phase: 'reward', step: 'cleared', waiting: false, offers, offerIndex: 0, settle: CONFIG.settle.reward, serial: s.serial + 1 };
}

function heal(s: GameState): GameState {
  return s.hearts < s.maxHearts ? emit({ ...s, hearts: s.hearts + 1, mostHearts: Math.max(s.mostHearts, s.hearts + 1) }, { type: 'healed' }) : s;
}

function answerRight(s: GameState, yes: boolean, maybe: boolean): GameState {
  const quick = s.pauses === 0 && s.timeLeft >= s.limit * (1 - CONFIG.quickShare);
  const p = CONFIG.points;
  let base: number = p.right;
  if (quick) base += p.quick + p.quickDraw * held(s, 'quickDraw');
  if (!maybe) base += p.side * held(s, yes ? 'optimist' : 'pessimist');
  base += p.tax * held(s, 'tax');

  const streak = s.streak + 1;
  const unbroken = s.unbroken + 1;
  const after = { ...s, streak, unbroken };
  const times = combo(after);
  const family = s.card ? KINDS[s.card.kind].family : null;
  let gain = base * times;
  if (family === 'numbers' && has(s, 'mathDegree')) gain *= 2;
  if (family === 'pictures' && has(s, 'sharpEye')) gain *= 2;
  if (family === 'tricks' && has(s, 'trickster')) gain *= 3;
  if (s.hearts === 1 && has(s, 'cliffhanger')) gain *= 3;
  if (s.boss && has(s, 'bossHunter')) gain *= 2;
  gain *= 2 ** held(s, 'double');

  let next = emit(
    { ...after, score: s.score + gain, longestStreak: Math.max(s.longestStreak, unbroken), rightTotal: s.rightTotal + 1 },
    { type: 'right', fact: factOf(s), points: gain, combo: times, comboUp: times > combo(s), quick, maybe },
  );
  if (has(s, 'medic') && unbroken % CONFIG.medicEvery === 0) next = heal(next);
  return advance(next);
}

function answerWrong(s: GameState, said: boolean | null): GameState {
  const armoured = s.armourLeft > 0;
  const phoenix = !armoured && s.hearts === 1 && has(s, 'phoenix');
  const hearts = armoured ? s.hearts : phoenix ? Math.min(CONFIG.phoenixHearts, s.maxHearts) : s.hearts - 1;
  const armourLeft = s.armourLeft - (armoured ? 1 : 0);
  const streak = has(s, 'softLanding') ? Math.floor(s.streak / 2) : 0;
  const timeout = said === null;
  // The mistake that ends the run takes no points: the final score is the one the player saw.
  const toll = hearts === 0 ? 0 : CONFIG.lose.toll * held(s, 'toll');
  const lost = Math.floor(s.score * toll);
  const next = emit(
    {
      ...s,
      score: s.score - lost,
      hearts,
      armourLeft,
      // What is used up leaves the player's hand and can come again.
      gifts: s.gifts.filter((g) => !(g === 'phoenix' && phoenix) && !(g === 'armour' && armourLeft === 0)),
      mistakes: s.mistakes + 1,
      wrongTotal: s.wrongTotal + 1,
      unbroken: 0,
      streak,
    },
    { type: 'wrong', fact: factOf(s), said, timeout, lost, combo: [combo(s), 1 + held(s, 'headStart') + Math.floor(streak / comboEvery(s))], saved: armoured ? 'armour' : phoenix ? 'phoenix' : null },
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

/** Hearts and the room for them, after something changed that room. */
function fitHearts(s: GameState): GameState {
  const maxHearts = has(s, 'glass') ? 2 : CONFIG.hearts.max + held(s, 'spareHeart');
  return { ...s, maxHearts, hearts: Math.min(s.hearts, maxHearts) };
}

/** The deal is the player's from here on, with all it does at once. */
function own(s: GameState, deal: Deal): GameState {
  const { gift, curse } = deal;
  // A cleansing takes the last curse away before the new one comes.
  const curses = gift === 'cleanse' ? s.curses.slice(0, -1) : s.curses;
  let next: GameState = {
    ...s,
    gifts: GIFTS[gift].once ? s.gifts : [...s.gifts, gift],
    curses: curse && !CURSES[curse].once ? [...curses, curse] : curses,
  };
  next = fitHearts(emit(next, { type: 'took', deal }));
  if (gift === 'spareHeart' || gift === 'snack') next = heal(next);
  if (gift === 'armour') next = { ...next, armourLeft: CONFIG.armour };
  if (gift === 'tip') next = { ...next, score: next.score + CONFIG.points.tip * s.level };
  if (curse === 'burn') next = { ...next, score: next.score - Math.floor(next.score * CONFIG.lose.burn) };
  if (curse === 'heartNow') next = { ...next, hearts: Math.max(1, next.hearts - 1) };
  return next;
}

const take = (s: GameState, deal: Deal) => nextLevel(own(s, deal), deal.curse === 'earlyBoss');

function choose(s: GameState, yes: boolean): GameState {
  const show = (step: Step, offerIndex = 0) =>
    emit({ ...s, step, offerIndex, settle: CONFIG.settle.next, serial: s.serial + 1 }, { type: 'browse' });
  switch (s.step) {
    case 'cleared':
      return show(yes ? 'offer' : 'skip');
    case 'skip':
      // Who keeps saying no gets nothing: a no means a no here too.
      return yes ? show('offer') : nextLevel(s);
    case 'offer':
      if (yes) return take(s, s.offers[s.offerIndex]);
      return s.offerIndex + 1 < OFFERS ? show('offer', s.offerIndex + 1) : show('random');
    case 'random':
      if (!yes) return show('skip');
      return emit({ ...own(s, s.offers[OFFERS]), step: 'found', settle: CONFIG.settle.reward, serial: s.serial + 1 }, { type: 'found', deal: s.offers[OFFERS] });
    // It works already; a no only asks for a moment, like on the card before a level.
    case 'found':
      return yes ? nextLevel(s, s.offers[OFFERS].curse === 'earlyBoss') : { ...show('found'), waiting: true };
  }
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
      return choose(s, yes);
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

export function reduce(s: GameState, action: Action): GameState {
  switch (action.type) {
    case 'answer':
      return canAnswer(s) ? answer(s, action.side) : s;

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
