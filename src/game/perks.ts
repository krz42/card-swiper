// The deals a player can take between levels: every one gives something and takes something. What a deal does is in
// engine.ts, at the rules it changes; its words are in src/i18n (perk.<id>, perk.<id>.does, perk.<id>.but), its picture in src/ui/PerkIcon.tsx.

import type { Rng } from './rng';

export type PerkId =
  | 'spareHeart'
  | 'armour'
  | 'phoenix'
  | 'slowSand'
  | 'medic'
  | 'maybe'
  | 'tell'
  | 'hotStreak'
  | 'softLanding'
  | 'quickDraw'
  | 'mathDegree'
  | 'sharpEye'
  | 'trickster'
  | 'optimist'
  | 'pessimist'
  | 'cliffhanger'
  | 'bossHunter'
  | 'shortDeck'
  | 'mirrorPact'
  | 'glassPact'
  | 'rushPact'
  | 'snack'
  | 'tip';

/** A pact turns the whole run. A treat works at once and is not kept. */
export type Rarity = 'common' | 'rare' | 'pact' | 'treat';

export interface Perk {
  rarity: Rarity;
  /** How many copies one run can hold. */
  max: number;
}

export const PERKS: Record<PerkId, Perk> = {
  spareHeart: { rarity: 'common', max: 2 },
  armour: { rarity: 'rare', max: 1 },
  phoenix: { rarity: 'rare', max: 1 },
  slowSand: { rarity: 'common', max: 3 },
  medic: { rarity: 'rare', max: 1 },
  maybe: { rarity: 'common', max: 2 },
  tell: { rarity: 'rare', max: 1 },
  hotStreak: { rarity: 'common', max: 2 },
  softLanding: { rarity: 'common', max: 1 },
  quickDraw: { rarity: 'common', max: 2 },
  mathDegree: { rarity: 'common', max: 1 },
  sharpEye: { rarity: 'common', max: 1 },
  trickster: { rarity: 'common', max: 1 },
  optimist: { rarity: 'common', max: 1 },
  pessimist: { rarity: 'common', max: 1 },
  cliffhanger: { rarity: 'rare', max: 1 },
  bossHunter: { rarity: 'rare', max: 1 },
  shortDeck: { rarity: 'common', max: 2 },
  mirrorPact: { rarity: 'pact', max: 1 },
  glassPact: { rarity: 'pact', max: 1 },
  rushPact: { rarity: 'pact', max: 1 },
  snack: { rarity: 'treat', max: Infinity },
  tip: { rarity: 'treat', max: Infinity },
};

export const PERK_IDS = Object.keys(PERKS) as PerkId[];

export function count(perks: readonly PerkId[], id: PerkId): number {
  return perks.reduce((n, p) => n + (p === id ? 1 : 0), 0);
}

const OFFERS = 3;

/** Deals that would cancel each other. */
const AGAINST: Partial<Record<PerkId, PerkId>> = {
  mathDegree: 'sharpEye',
  sharpEye: 'mathDegree',
  optimist: 'pessimist',
  pessimist: 'optimist',
};

/** Three different deals to choose from. A beaten boss offers rare ones first; a pact is at most one of the three. */
export function drawOffers(rng: Rng, owned: readonly PerkId[], level: number, afterBoss: boolean, hearts: { now: number; max: number }): PerkId[] {
  const offers: PerkId[] = [];
  const pool = (rarity: Rarity) =>
    PERK_IDS.filter(
      (id) =>
        PERKS[id].rarity === rarity &&
        !offers.includes(id) &&
        count(owned, id) < PERKS[id].max &&
        // A heart is no gift to someone who has them all.
        (id !== 'snack' || hearts.now < hearts.max) &&
        // The tip costs a heart, and never the last one.
        (id !== 'tip' || hearts.now > 1) &&
        !(AGAINST[id] && owned.includes(AGAINST[id])) &&
        // Glass caps the hearts, so one more would do nothing.
        (id !== 'spareHeart' || !owned.includes('glassPact')) &&
        // The trick cards are not in the deck before level 4.
        (id !== 'trickster' || level >= 3),
    );
  const order = (roll: number): Rarity[] =>
    afterBoss || roll < 0.22 ? ['rare', 'common', 'treat'] : roll < 0.34 ? ['treat', 'common', 'rare'] : ['common', 'rare', 'treat'];

  while (offers.length < OFFERS) {
    const last = offers.length === OFFERS - 1;
    const rarities: Rarity[] = last && level >= 2 && rng.chance(0.35) ? ['pact', ...order(rng.next())] : order(rng.next());
    const from = rarities.map(pool).find((p) => p.length > 0);
    if (!from) break;
    offers.push(rng.pick(from));
  }
  return offers;
}
