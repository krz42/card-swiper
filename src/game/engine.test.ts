import { describe, expect, it } from 'vitest';
import { canAnswer, combo, initialState, isHidden, isMirrored, isUpside, levelCards, reduce, tellSide, wanted, type GameState, type Side } from './engine';
import type { BossId } from './bosses';
import { CURSES, CURSE_IDS, GIFTS, GIFT_IDS, OFFERS, drawDeals, type CurseId, type Deal, type GiftId, type Holder } from './deals';
import { createRng } from './rng';
import { NUDGES } from './nudges';
import { KINDS } from './cards';

const go = (s: GameState, side: Side) => reduce(s, { type: 'answer', side });
const wait = (s: GameState, dt: number) => reduce(s, { type: 'tick', dt });
const settled = (s: GameState) => (s.settle > 0 ? wait(s, s.settle) : s);
const start = (seed = 1) => settled(go(initialState(seed), 'right'));

function play(state: GameState, right = true): GameState {
  const s = settled(state);
  const want = wanted(s) ?? true;
  return go(s, (want === right) !== isMirrored(s) ? 'right' : 'left');
}
function playLevel(s: GameState): GameState {
  while (s.phase === 'playing') s = play(s);
  return settled(s);
}
/** Plays without a mistake to the first card of a level; every deal is the first one offered. */
function reach(level: number, seed = 1): GameState {
  let s = start(seed);
  while (s.level < level || s.phase !== 'playing') {
    s = settled(s);
    if (s.phase === 'playing') s = playLevel(s);
    else s = go(s, isMirrored(s) ? 'left' : 'right');
  }
  return s;
}
/** A running level with the given gifts, curses and boss. */
const withRules = (held: (GiftId | CurseId)[], boss: BossId | null = null, more: Partial<GameState> = {}): GameState => ({
  ...start(),
  gifts: held.filter((h): h is GiftId => h in GIFTS),
  curses: held.filter((h): h is CurseId => h in CURSES),
  boss,
  ...more,
});
const say = (s: GameState, yes: boolean) => settled(go(settled(s), yes !== isMirrored(s) ? 'right' : 'left'));
/** After a level: takes the given deal. */
const takes = (s: GameState, gift: GiftId, curse: CurseId | null = null) =>
  go(settled({ ...s, phase: 'reward', step: 'offer', offerIndex: 0, offers: Array<Deal>(OFFERS + 1).fill({ gift, curse }) }), isMirrored(s) ? 'left' : 'right');
const lastEvent = (s: GameState, type: string) => s.events.filter((e) => e.event.type === type).at(-1)?.event as any;

describe('a run', () => {
  it('starts on a yes, with three hearts, on level 1', () => {
    const s = start();
    expect(s).toMatchObject({ phase: 'playing', level: 1, hearts: 3, score: 0, boss: null });
  });

  it('a mistake costs one heart, three end the run', () => {
    let s = play(start(), false);
    expect(s.hearts).toBe(2);
    s = play(play(s, false), false);
    expect(s).toMatchObject({ phase: 'over', hearts: 0 });
  });

  it('a card that runs out of time costs one heart', () => {
    const s = start();
    const next = wait(s, s.limit + 0.01);
    expect(next.hearts).toBe(2);
    expect(next.card!.id).not.toBe(s.card!.id);
    expect(lastEvent(next, 'wrong').timeout).toBe(true);
  });

  it('the first levels are shorter, then every one is ten cards', () => {
    expect([1, 2, 3, 9].map((level) => levelCards({ ...start(), level }))).toEqual([6, 8, 10, 10]);
    let s = start();
    for (let i = 0; i < 5; i++) s = play(s);
    expect(s.phase).toBe('playing');
    expect(play(s)).toMatchObject({ phase: 'reward', step: 'cleared' });
  });

  it('a level without mistakes gives no heart, but clean gifts and points', () => {
    const clean = playLevel({ ...start(), hearts: 2 });
    expect(clean.hearts).toBe(2);
    expect(clean.offers.every((d) => d.curse === null)).toBe(true);
    expect(lastEvent(clean, 'level')).toMatchObject({ perfect: true, points: 50 });
    const cursed = playLevel(play(start(), false));
    expect(cursed.offers.every((d) => d.curse !== null)).toBe(true);
    expect(lastEvent(cursed, 'level')).toMatchObject({ perfect: false, points: 0 });
  });

  it('the choice: ready, three deals, a random one, and the same three again', () => {
    let s = say(playLevel(start()), true);
    const { offers } = s;
    for (const i of [0, 1, 2]) {
      expect(s).toMatchObject({ step: 'offer', offerIndex: i });
      s = say(s, false);
    }
    expect(s.step).toBe('random');
    // Whoever refuses that one too may see the three again, or go on with nothing.
    const last = say(s, false);
    expect(last.step).toBe('skip');
    expect(say(last, false)).toMatchObject({ level: 2, gifts: [], curses: [] });
    expect(say(last, true)).toMatchObject({ step: 'offer', offerIndex: 0, offers });
    const second = say(say(last, true), false);
    expect(say(second, true)).toMatchObject({ level: 2, gifts: GIFTS[offers[1].gift].once ? [] : [offers[1].gift] });
    s = say(s, true);
    // It works at once and cannot be given back: a no only waits.
    expect(s).toMatchObject({ step: 'found', offers, gifts: GIFTS[offers[3].gift].once ? [] : [offers[3].gift] });
    expect(say(s, false)).toMatchObject({ step: 'found', waiting: true, offers });
    for (const end of [s, say(s, false)]) expect(say(end, true)).toMatchObject({ level: 2, gifts: GIFTS[offers[3].gift].once ? [] : [offers[3].gift] });
  });

  it('nobody has to take a deal, but the question comes twice', () => {
    const s = say(playLevel(start()), false);
    expect(s.step).toBe('skip');
    expect(say(s, true).step).toBe('offer');
    expect(say(s, false)).toMatchObject({ level: 2, gifts: [], curses: [] });
  });

  it('a level with nothing new to show starts at once', () => {
    const at = (level: number) => takes({ ...reach(level), seen: ['sum', 'faces', 'count', 'parity', 'corners'] }, 'tip');
    expect(at(1)).toMatchObject({ level: 2, phase: 'playing' });
    expect(at(2)).toMatchObject({ level: 3, phase: 'ready' });
  });

  it('the ready card waits for a yes', () => {
    let s = settled(takes(playLevel(start()), 'tip'));
    s = say(s, false);
    expect(s).toMatchObject({ phase: 'ready', waiting: true });
    expect(say(s, true)).toMatchObject({ phase: 'playing', level: 2 });
  });

  it('new kinds come up on the level that brings them', () => {
    for (const [level, kinds] of [[1, ['sum', 'faces', 'count']], [2, ['parity', 'corners']], [4, ['ink', 'dice', 'than']]] as const) {
      let s = reach(level);
      while (s.phase === 'playing') s = play(s);
      for (const k of kinds) expect(s.seen).toContain(k);
    }
  });

  it('every third level has a boss, and never the same one twice in a row', () => {
    const s = reach(19, 3);
    expect(s.bossesMet).toHaveLength(6);
    expect(new Set(s.bossesMet).size).toBe(6);
    expect(reach(3).boss).not.toBeNull();
    expect(reach(4).boss).toBeNull();
  });

  it('the same seed gives the same run', () => {
    expect(reach(6, 42)).toEqual(reach(6, 42));
  });

  it('the best score stays when a worse run ends', () => {
    let s = initialState(1, { score: 5000, level: 9 });
    s = go(s, 'right');
    for (let i = 0; i < 3; i++) s = play(s, false);
    expect(s).toMatchObject({ phase: 'over', newBest: false, best: { score: 5000, level: 9 } });
  });
});

describe('points', () => {
  it('10 for a right answer, 5 more when quick', () => {
    const s = start();
    expect(play(s).score).toBe(15);
    expect(play(wait(s, s.limit * 0.5)).score).toBe(10);
  });

  it('five right in a row double the next points; a mistake ends it', () => {
    let s = start();
    for (let i = 0; i < 4; i++) s = play(s);
    expect(s.score).toBe(60);
    s = play(s);
    expect(s.score).toBe(90);
    expect(combo(play(s, false))).toBe(1);
  });
});

describe('gifts and curses', () => {
  it('armour takes two mistakes on itself and is gone', () => {
    let s = settled(takes(playLevel(start()), 'armour'));
    expect(s.gifts).toEqual(['armour']);
    s = play(s.phase === 'ready' ? say(s, true) : s, false);
    expect(s).toMatchObject({ hearts: 3, armourLeft: 1, gifts: ['armour'] });
    s = play(s, false);
    expect(s).toMatchObject({ hearts: 3, armourLeft: 0, gifts: [] });
    expect(play(s, false).hearts).toBe(2);
  });

  it('the phoenix brings two hearts back once', () => {
    const s = play(withRules(['phoenix'], null, { hearts: 1 }), false);
    expect(s).toMatchObject({ phase: 'playing', hearts: 2, gifts: [] });
    expect(play(play(s, false), false).phase).toBe('over');
  });

  it('maybe is always right, once a level, by swiping up', () => {
    const s = withRules(['maybe'], null, { maybesLeft: 1 });
    const next = go(s, 'up');
    expect(next).toMatchObject({ rightTotal: 1, hearts: 3, maybesLeft: 0 });
    expect(go(next, 'up')).toBe(next);
  });

  it('the tell leans to the right answer near the end of the clock, also when the sides are swapped', () => {
    const s = withRules(['tell']);
    expect(tellSide(s)).toBeNull();
    const late = wait(s, s.limit * 0.7);
    expect(go(late, tellSide(late)!).hearts).toBe(3);
    const mirrored = { ...late, boss: 'mirra' as const };
    expect(tellSide(mirrored)).not.toBe(tellSide(late));
    expect(go(mirrored, tellSide(mirrored)!).hearts).toBe(3);
  });

  it('the mirror swaps the sides; Mirra swaps them back', () => {
    const s = withRules(['mirror']);
    expect(isMirrored(s)).toBe(true);
    expect(go(s, s.card!.answer ? 'left' : 'right').hearts).toBe(3);
    expect(isMirrored({ ...s, boss: 'mirra' })).toBe(false);
  });

  it('glass leaves two hearts, also with a spare heart, until a cleansing lifts it', () => {
    const s = takes({ ...playLevel(start()), gifts: ['spareHeart'], maxHearts: 5, hearts: 5 }, 'tip', 'glass');
    expect(s).toMatchObject({ hearts: 2, maxHearts: 2, curses: ['glass'] });
    expect(takes(s, 'cleanse', 'rush')).toMatchObject({ hearts: 2, maxHearts: 5, curses: ['rush'], gifts: ['spareHeart'] });
  });

  it('a soft landing keeps half of the row', () => {
    expect(play(withRules(['softLanding'], null, { streak: 9 }), false).streak).toBe(4);
  });

  it('short deck makes levels two cards shorter each time', () => {
    expect(levelCards(withRules(['shortDeck', 'shortDeck'], null, { level: 5 }))).toBe(6);
    expect(levelCards(withRules(['longDeck'], null, { level: 5 }))).toBe(12);
  });

  it('medic heals on every twelfth right answer in a row', () => {
    expect(play(withRules(['medic'], null, { hearts: 1, unbroken: 11 })).hearts).toBe(2);
    expect(play(withRules(['medic'], null, { hearts: 1, unbroken: 10, streak: 11 })).hearts).toBe(1);
  });

  it('time: sand, rush, the sprint at the end of a level, bosses in a hurry', () => {
    const time = (held: (GiftId | CurseId)[], boss: BossId | null = null, done = 0) => {
      const s = play({ ...withRules(held, boss, { level: 5, done }), owed: [], seen: [], card: null, previous: null } as GameState);
      return s.limit / (s.card ? KINDS[s.card.kind].time : 1);
    };
    // Same seed, same cards: only the rule makes the difference.
    expect(time(['slowSand']) / time([])).toBeCloseTo(1.2);
    expect(time(['rush']) / time([])).toBeCloseTo(0.8);
    expect(time(['bossTime'], 'mirra') / time([], 'mirra')).toBeCloseTo(0.75);
    expect(time(['bossTime'])).toBeCloseTo(time([]));
    expect(time(['sprint'], null, 7) / time([], null, 7)).toBeCloseTo(0.67);
    expect(time(['sprint'], null, 6)).toBeCloseTo(time([], null, 6));
  });

  it('points: the tax, the fine, double stakes', () => {
    expect(play(withRules(['tax'])).score).toBe(12);
    expect(play(withRules(['double'])).score).toBe(30);
    expect(play(withRules(['toll'], null, { score: 1000 }), false).score).toBe(900);
    // The mistake that ends the run takes nothing.
    expect(play(withRules(['toll'], null, { score: 1000, hearts: 1 }), false)).toMatchObject({ phase: 'over', score: 1000 });
  });

  it('every fourth card is upside down, but not one that spins', () => {
    const s = withRules(['upside'], null, { level: 5 });
    expect([0, 1, 2, 3, 4, 7].map((done) => isUpside({ ...s, done }))).toEqual([false, false, false, true, false, true]);
    expect(isUpside({ ...s, done: 3, boss: 'dizzy' })).toBe(false);
  });

  it('what works at once is not kept', () => {
    const s = playLevel({ ...start(), hearts: 2 });
    expect(takes(s, 'snack', 'burn')).toMatchObject({ hearts: 3, gifts: [], curses: [], score: s.score - Math.floor(s.score / 4) });
    expect(takes(s, 'tip', 'heartNow')).toMatchObject({ hearts: 1, score: s.score + 150 });
    const guest = takes(reach(4), 'tip', 'earlyBoss');
    expect(guest).toMatchObject({ level: 5, curses: [] });
    expect(guest.boss).not.toBeNull();
  });

  it('stingy bosses give no heart', () => {
    expect(playLevel(withRules([], 'blink', { hearts: 1 })).hearts).toBe(2);
    expect(playLevel(withRules([], 'blink', { hearts: 1 })).bossHeart).toBe('given');
    expect(playLevel(withRules(['noHeal'], 'blink', { hearts: 1 }))).toMatchObject({ hearts: 1, bossHeart: 'refused' });
  });
});

describe('bosses', () => {
  it('Mirra: yes is on the left', () => {
    const s = withRules([], 'mirra');
    expect(go(s, s.card!.answer ? 'left' : 'right').hearts).toBe(3);
  });

  it('Fibber: the wrong answer is right', () => {
    const s = withRules([], 'fibber');
    expect(go(s, s.card!.answer ? 'left' : 'right').hearts).toBe(3);
    expect(go(s, s.card!.answer ? 'right' : 'left').hearts).toBe(2);
  });

  it('Blink: the card turns away after a moment', () => {
    const s = withRules([], 'blink');
    expect(isHidden(s)).toBe(false);
    expect(isHidden(wait(s, 3))).toBe(true);
  });

  it('Echo: the first card takes any answer, the next one asks for the answer to the card before', () => {
    const s = withRules([], 'echo');
    const second = go(s, 'left');
    expect(second.hearts).toBe(3);
    expect(go(second, s.card!.answer ? 'right' : 'left').hearts).toBe(3);
    expect(go(second, s.card!.answer ? 'left' : 'right').hearts).toBe(2);
  });

  it('Echo: a card to remember costs nothing, gives nothing and does not count', () => {
    const s = withRules(['maybe'], 'echo', { maybesLeft: 1 });
    expect(wait(s, s.limit + 1)).toMatchObject({ hearts: 3, done: 0, score: 0 });
    expect(go(s, 'left')).toMatchObject({ hearts: 3, done: 0, score: 0 });
    expect(go(s, 'up')).toBe(s);
  });

  it('a beaten boss returns a heart', () => {
    let s = play(withRules([], 'mirra', { hearts: 3 }), false);
    s = playLevel(s);
    expect(s).toMatchObject({ phase: 'reward', hearts: 3 });
  });
});

describe('pause and settling', () => {
  it('a paused game takes no answer and no time, and resumes on another card of the same kind', () => {
    const s = start();
    const p = reduce(s, { type: 'pause' });
    expect(go(p, 'right')).toBe(p);
    expect(wait(p, 5)).toBe(p);
    const r = reduce(p, { type: 'resume' });
    expect(r.card!.kind).toBe(s.card!.kind);
    expect(r.card!.id).not.toBe(s.card!.id);
    expect(r).toMatchObject({ hearts: 3, done: 0 });
  });

  it('after a pause Echo gives a new card to remember', () => {
    const s = play(play(withRules([], 'echo')));
    const r = reduce(reduce(s, { type: 'pause' }), { type: 'resume' });
    expect(wanted(r)).toBeNull();
    expect(go(settled(r), 'left')).toMatchObject({ done: s.done, score: s.score });
  });

  it('pausing gives no time back twice and no quick points', () => {
    const again = (s: GameState) => settled(reduce(reduce(s, { type: 'pause' }), { type: 'resume' }));
    let s = start();
    s = again(wait(s, s.limit * 0.9));
    expect(s.timeLeft / s.limit).toBeCloseTo(0.5);
    s = again(wait(s, s.limit * 0.4));
    expect(s.timeLeft / s.limit).toBeCloseTo(0.1);
    expect(play(again(start())).score).toBe(10);
  });

  it('a new kind stays new after a pause', () => {
    const s = start();
    const r = reduce(reduce(s, { type: 'pause' }), { type: 'resume' });
    expect(r).toMatchObject({ firstOfKind: true, limit: s.limit, owed: s.owed });
  });

  it('a late answer does not land on the card that came by itself', () => {
    const s = start();
    const next = wait(s, s.limit + 0.01);
    expect(go(next, 'left')).toBe(next);
    expect(wait(next, next.settle).timeLeft).toBe(next.limit);
  });

  it('a run that is given up still counts for the best score', () => {
    const s = reduce({ ...start(), score: 9999, level: 7 }, { type: 'restart' });
    expect(s).toMatchObject({ score: 0, level: 1, best: { score: 9999, level: 7 } });
  });

  it('a tap meant for the last question does not answer the card after it', () => {
    let s = start();
    for (let i = 0; i < 3; i++) s = play(s, false);
    expect(canAnswer(s)).toBe(false);
    expect(go(s, 'right')).toBe(s);
    expect(go(settled(s), 'right').phase).toBe('playing');
  });
});

describe('declining a new game', () => {
  it('brings playful cards: never the same twice in a row, never a negated one first or after another', () => {
    for (let seed = 1; seed < 60; seed++) {
      let s = initialState(seed);
      let before: number | null = null;
      for (let i = 0; i < 20; i++) {
        const starts = before === null || NUDGES[before].startsOn === 'yes';
        s = settled(go(s, starts ? 'left' : 'right'));
        expect(s.phase).toBe('start');
        expect(s.nudge).not.toBe(before);
        if (NUDGES[s.nudge!].startsOn === 'no') expect(before !== null && NUDGES[before].startsOn === 'yes').toBe(true);
        before = s.nudge;
      }
      expect(go(s, NUDGES[s.nudge!].startsOn === 'yes' ? 'right' : 'left').phase).toBe('playing');
    }
  });
});

describe('the fact after an answer', () => {
  const last = (s: GameState) => s.events[s.events.length - 1].event;
  const facts = (s: GameState) => s.events.map((e) => e.event).filter((e) => e.type === 'right' || e.type === 'wrong');

  it('is about the card that was answered, right or wrong', () => {
    const s = start();
    for (const right of [true, false]) expect(facts(play(s, right))[0]).toMatchObject({ fact: { yes: s.card!.answer, because: s.card!.because, lie: false } });
    expect(facts(play(s, false))[0]).toMatchObject({ said: !s.card!.answer, timeout: false });
    expect(last(wait(s, s.limit + 0.01))).toMatchObject({ type: 'wrong', said: null, timeout: true });
  });

  it('Echo: is about the card before; Fibber: is marked as the opposite', () => {
    const e = play(withRules([], 'echo'));
    expect(facts(play(e))[0]).toMatchObject({ fact: { because: e.previous!.because } });
    expect(facts(play(withRules([], 'fibber')))[0]).toMatchObject({ fact: { lie: true } });
  });
});

describe('the draw of deals', () => {
  const holder: Holder = { gifts: [], curses: [], level: 5, boss: false, hearts: 2, maxHearts: 4, score: 1000 };
  const draws = (more: Partial<Holder> = {}, clean = false) => Array.from({ length: 400 }, (_, i) => drawDeals(createRng(i), { ...holder, ...more }, clean));

  it('gives four different gifts, and curses of about the same weight', () => {
    for (const deals of draws()) {
      expect(new Set(deals.map((d) => d.gift)).size).toBe(OFFERS + 1);
      for (const { gift, curse } of deals.slice(0, OFFERS)) expect(Math.abs(GIFTS[gift].weight - CURSES[curse!].weight)).toBeLessThanOrEqual(1);
      expect(CURSES[deals[OFFERS].curse!].weight).toBe(3);
    }
  });

  it('puts the same gift with many curses', () => {
    const beside = new Set(draws().flat().filter((d) => d.gift === 'maybe').map((d) => d.curse));
    expect(beside.size).toBeGreaterThan(6);
  });

  it('offers nothing useless and never kills', () => {
    const gifts = (more: Partial<Holder>) => draws(more).flat().map((d) => d.gift);
    const curses = (more: Partial<Holder>) => draws(more).flat().map((d) => d.curse);
    expect(gifts({ hearts: 4 })).not.toContain('snack');
    expect(gifts({})).not.toContain('cleanse');
    expect(gifts({ curses: ['tax'] })).toContain('cleanse');
    expect(gifts({ curses: ['glass'] })).not.toContain('spareHeart');
    expect(curses({ hearts: 1 })).not.toContain('heartNow');
    // Level 2 has no bosses, 6 has one anyway, 7 brings new kinds of cards.
    for (const level of [1, 5, 6]) expect(curses({ level })).not.toContain('earlyBoss');
    expect(curses({ level: 9 })).toContain('earlyBoss');
    expect(curses({ gifts: ['bossHunter'] })).not.toContain('noHeal');
    expect(gifts({ curses: ['noHeal'] })).not.toContain('bossHunter');
  });

  it('always has something to offer, whatever the player holds', () => {
    const all = { gifts: GIFT_IDS.flatMap((g) => Array<GiftId>(3).fill(g)), curses: CURSE_IDS.flatMap((c) => [c, c]) };
    for (const deals of draws(all)) expect(deals).toHaveLength(OFFERS + 1);
  });
});
