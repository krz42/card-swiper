import { describe, expect, it } from 'vitest';
import { canAnswer, combo, initialState, isHidden, isMirrored, levelCards, reduce, tellSide, wanted, type GameState, type Side } from './engine';
import type { BossId } from './bosses';
import type { PerkId } from './perks';
import { NUDGES } from './nudges';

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
/** Plays without a mistake to the first card of a level; every perk is the first one offered. */
function reach(level: number, seed = 1): GameState {
  let s = start(seed);
  while (s.level < level || s.phase !== 'playing') {
    s = settled(s);
    if (s.phase === 'playing') s = playLevel(s);
    else s = go(s, isMirrored(s) ? 'left' : 'right');
  }
  return s;
}
/** A running level with the given perks and boss. */
const withRules = (perks: PerkId[], boss: BossId | null = null, more: Partial<GameState> = {}): GameState => ({ ...start(), perks, boss, ...more });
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

  it('a level is ten cards, then a choice of three different perks', () => {
    let s = start();
    for (let i = 0; i < 9; i++) s = play(s);
    expect(s.phase).toBe('playing');
    s = play(s);
    expect(s.phase).toBe('reward');
    expect(new Set(s.offers).size).toBe(3);
  });

  it('a level without mistakes returns a heart, up to four', () => {
    let s = play(start(), false);
    s = playLevel(s);
    expect(s.hearts).toBe(2);
    s = go(settled(go(s, 'right')), 'right');
    s = playLevel({ ...s, perks: [], maxHearts: 4, hearts: 3 });
    expect(s.hearts).toBe(4);
    expect(playLevel({ ...start(), hearts: 4 }).hearts).toBe(4);
  });

  it('no shows the next offer and comes round; yes takes the one on top', () => {
    let s = playLevel(start());
    for (const i of [1, 2, 0, 1]) {
      s = settled(go(s, 'left'));
      expect(s.offerIndex).toBe(i);
    }
    s = { ...s, offers: ['slowSand', 'medic', 'tell'] };
    s = go(s, 'right');
    expect(s).toMatchObject({ phase: 'ready', level: 2, perks: ['medic'] });
  });

  it('the ready card waits for a yes', () => {
    let s = settled(go(playLevel(start()), 'right'));
    s = settled(go(s, 'left'));
    expect(s).toMatchObject({ phase: 'ready', waiting: true });
    expect(go(s, 'right')).toMatchObject({ phase: 'playing', level: 2 });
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

describe('perks', () => {
  it('armour saves the first mistake of a level only', () => {
    let s = play(withRules(['armour'], null, { armourLeft: 1 }), false);
    expect(s.hearts).toBe(3);
    expect(play(s, false).hearts).toBe(2);
  });

  it('phoenix saves the last heart once in a run', () => {
    let s = play(withRules(['phoenix'], null, { hearts: 1 }), false);
    expect(s).toMatchObject({ phase: 'playing', hearts: 1 });
    expect(play(s, false).phase).toBe('over');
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

  it('the mirror pact swaps the sides and doubles the points; Mirra swaps them back', () => {
    const s = withRules(['mirrorPact']);
    expect(isMirrored(s)).toBe(true);
    expect(go(s, s.card!.answer ? 'left' : 'right').score).toBe(30);
    expect(isMirrored({ ...s, boss: 'mirra' })).toBe(false);
  });

  it('glass leaves two hearts, also with a spare heart', () => {
    let s = playLevel(start());
    s = go({ ...s, offers: ['glassPact', 'tip', 'snack'], perks: ['spareHeart'], maxHearts: 5, hearts: 5 }, 'right');
    expect(s).toMatchObject({ hearts: 2, maxHearts: 2 });
  });

  it('a soft landing keeps half of the row', () => {
    expect(play(withRules(['softLanding'], null, { streak: 9 }), false).streak).toBe(4);
  });

  it('short deck makes levels two cards shorter each time', () => {
    expect(levelCards(withRules(['shortDeck', 'shortDeck']))).toBe(6);
  });

  it('medic heals on every twelfth right answer in a row', () => {
    expect(play(withRules(['medic'], null, { hearts: 1, unbroken: 11 })).hearts).toBe(2);
    expect(play(withRules(['medic'], null, { hearts: 1, unbroken: 10, streak: 11 })).hearts).toBe(1);
  });

  it('every deal has its price', () => {
    const time = (perks: PerkId[], boss: BossId | null = null) => {
      const s = go({ ...start(), phase: 'ready', perks, boss, settle: 0 }, 'right');
      return s.limit;
    };
    for (const id of ['spareHeart', 'tell', 'shortDeck'] as const) expect(time([id])).toBeCloseTo(time([]) * 0.9);
    expect(time(['bossHunter'], 'blink')).toBeCloseTo(time([], 'blink') * 0.85);
    expect(levelCards(withRules(['slowSand']))).toBe(11);
    expect(play(withRules(['hotStreak'], null, { score: 1000 }), false).score).toBe(900);
    expect(play(withRules(['phoenix'], null, { score: 1000, hearts: 1 }), false).score).toBe(500);
    expect(play(withRules(['hotStreak'], null, { score: 1000, hearts: 1 }), false)).toMatchObject({ phase: 'over', score: 1000 });
    expect(go(withRules(['maybe'], null, { maybesLeft: 1, streak: 9 }), 'up').streak).toBe(0);
    expect(playLevel(withRules(['armour'], null, { hearts: 2 })).hearts).toBe(2);
    expect(playLevel(withRules([], null, { hearts: 2 })).hearts).toBe(3);
  });

  it('the snack makes only the next level longer, the tip costs a heart', () => {
    const s = { ...playLevel(play(start(), false)), offerIndex: 0, hearts: 2 };
    const snack = go({ ...s, offers: ['snack', 'tip', 'tell'] }, 'right');
    expect(snack.hearts).toBe(3);
    expect(levelCards(snack)).toBe(13);
    const after = playLevel(go(settled(snack), isMirrored(snack) ? 'left' : 'right'));
    expect(after).toMatchObject({ phase: 'reward', done: 13 });
    expect(levelCards(go({ ...after, offers: ['medic', 'tip', 'tell'], offerIndex: 0 }, 'right'))).toBe(10);
    expect(go({ ...s, offers: ['tip', 'snack', 'tell'] }, 'right')).toMatchObject({ hearts: 1, perks: [] });
  });

  it('a treat works at once and is not kept', () => {
    let s = playLevel(play(start(), false));
    s = go({ ...s, offers: ['snack', 'tip', 'tell'] }, 'right');
    expect(s).toMatchObject({ hearts: 3, perks: [] });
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
