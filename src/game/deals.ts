// What a player can take between levels: a gift and a curse, drawn apart and put together by chance, so the same gift comes
// at a new price every time. After a level without mistakes there is no curse. What each one does is in engine.ts, at the
// rule it changes; the words are in src/i18n (gift.<id>, curse.<id>, ….does), the pictures in src/ui/DealIcon.tsx.

import { isBossLevel } from './bosses';
import { newKinds } from './cards';
import type { Rng } from './rng';

export type GiftId =
  | 'quickDraw'
  | 'optimist'
  | 'pessimist'
  | 'mathDegree'
  | 'sharpEye'
  | 'softLanding'
  | 'maybe'
  | 'tip'
  | 'snack'
  | 'trickster'
  | 'hotStreak'
  | 'headStart'
  | 'cliffhanger'
  | 'bossHunter'
  | 'shortDeck'
  | 'cleanse'
  | 'slowSand'
  | 'spareHeart'
  | 'armour'
  | 'phoenix'
  | 'medic'
  | 'tell'
  | 'double';

export type CurseId =
  | 'tax'
  | 'blind'
  | 'slowCombo'
  | 'bossTime'
  | 'burn'
  | 'longDeck'
  | 'upside'
  | 'sprint'
  | 'toll'
  | 'noHeal'
  | 'earlyBoss'
  | 'mirror'
  | 'rush'
  | 'glass'
  | 'heartNow';

export type Weight = 1 | 2 | 3;

export interface Part {
  /** How much it changes a run. A gift gets a curse of about its own weight. */
  weight: Weight;
  /** How many copies one run can hold. Some have no end, so that there is always something to offer. */
  max: number;
  /** Works at once and is not kept. */
  once?: true;
}

export const GIFTS: Record<GiftId, Part> = {
  quickDraw: { weight: 1, max: Infinity },
  optimist: { weight: 1, max: Infinity },
  pessimist: { weight: 1, max: Infinity },
  mathDegree: { weight: 1, max: 1 },
  sharpEye: { weight: 1, max: 1 },
  softLanding: { weight: 1, max: 1 },
  tip: { weight: 1, max: Infinity, once: true },
  maybe: { weight: 3, max: 2 },
  snack: { weight: 2, max: Infinity, once: true },
  trickster: { weight: 1, max: 1 },
  hotStreak: { weight: 1, max: 2 },
  headStart: { weight: 2, max: 2 },
  cliffhanger: { weight: 2, max: 1 },
  bossHunter: { weight: 2, max: 1 },
  shortDeck: { weight: 2, max: 2 },
  cleanse: { weight: 2, max: Infinity, once: true },
  slowSand: { weight: 2, max: 3 },
  spareHeart: { weight: 3, max: 3 },
  armour: { weight: 3, max: 1 },
  phoenix: { weight: 3, max: 1 },
  medic: { weight: 3, max: 1 },
  tell: { weight: 2, max: 1 },
  double: { weight: 3, max: 3 },
};

export const CURSES: Record<CurseId, Part> = {
  tax: { weight: 1, max: 2 },
  blind: { weight: 1, max: 1 },
  slowCombo: { weight: 1, max: 2 },
  bossTime: { weight: 1, max: 1 },
  burn: { weight: 1, max: Infinity, once: true },
  longDeck: { weight: 2, max: 2 },
  upside: { weight: 2, max: 1 },
  sprint: { weight: 2, max: 1 },
  toll: { weight: 2, max: 2 },
  noHeal: { weight: 3, max: 1 },
  earlyBoss: { weight: 2, max: Infinity, once: true },
  mirror: { weight: 3, max: 1 },
  rush: { weight: 2, max: 2 },
  glass: { weight: 3, max: 1 },
  heartNow: { weight: 3, max: Infinity, once: true },
};

export const GIFT_IDS = Object.keys(GIFTS) as GiftId[];
export const CURSE_IDS = Object.keys(CURSES) as CurseId[];

export interface Deal {
  gift: GiftId;
  /** Null: a clean gift. */
  curse: CurseId | null;
}

/** Curses that would only cancel the gift beside them. */
const SENSELESS: Partial<Record<GiftId, CurseId[]>> = {
  slowSand: ['rush'],
  hotStreak: ['slowCombo'],
  shortDeck: ['longDeck'],
  spareHeart: ['glass', 'heartNow'],
  snack: ['heartNow', 'glass'],
  tip: ['burn', 'tax'],
  bossHunter: ['noHeal'],
};

/** What the draw has to know about the run. */
export interface Holder {
  gifts: readonly GiftId[];
  curses: readonly CurseId[];
  level: number;
  boss: boolean;
  hearts: number;
  maxHearts: number;
  score: number;
}

export const OFFERS = 3;

export function count<Id extends string>(held: readonly Id[], id: Id): number {
  return held.reduce((n, p) => n + (p === id ? 1 : 0), 0);
}

function giftFits(id: GiftId, h: Holder): boolean {
  if (count(h.gifts, id) >= GIFTS[id].max) return false;
  switch (id) {
    case 'snack':
      return h.hearts < h.maxHearts;
    case 'cleanse':
      return h.curses.length > 0;
    case 'spareHeart':
      return !h.curses.includes('glass');
    // Stingy bosses would keep the hunter's heart.
    case 'bossHunter':
      return !h.curses.includes('noHeal');
    // All three kinds of trick cards are in the deck from level 7.
    case 'trickster':
      return h.level >= 6;
    default:
      return true;
  }
}

function curseFits(id: CurseId, gift: GiftId, h: Holder): boolean {
  if (count(h.curses, id) >= CURSES[id].max || SENSELESS[gift]?.includes(id)) return false;
  switch (id) {
    case 'heartNow':
      return h.hearts > 1;
    case 'burn':
      return h.score >= 200;
    case 'noHeal':
      return !h.gifts.includes('bossHunter');
    // Not where a boss comes anyway, there is none for level 2, and new kinds of cards are to be met in peace.
    case 'earlyBoss':
      return h.level >= 2 && !isBossLevel(h.level + 1) && newKinds(h.level + 1).length === 0;
    default:
      return true;
  }
}

function drawCurse(rng: Rng, gift: GiftId, h: Holder, used: readonly (CurseId | null)[], unseen: boolean): CurseId | null {
  const fit = CURSE_IDS.filter((c) => curseFits(c, gift, h) && !used.includes(c));
  const near = fit.filter((c) => (unseen ? CURSES[c].weight === 3 : Math.abs(CURSES[c].weight - GIFTS[gift].weight) <= 1));
  // Of the near ones, the same weight is twice as likely.
  const pool = near.flatMap((c) => (CURSES[c].weight === GIFTS[gift].weight ? [c, c] : [c]));
  if (pool.length > 0) return rng.pick(pool);
  return fit.length > 0 ? rng.pick(fit) : null;
}

/**
 * Three deals to look at and, as the last, one the player can only take unseen: any gift, but under the heaviest
 * of curses. It is for the brave, and must not beat a choice made with open eyes.
 */
export function drawDeals(rng: Rng, h: Holder, clean: boolean): Deal[] {
  const deals: Deal[] = [];
  const add = (least: Weight, unseen = false) => {
    const fit = GIFT_IDS.filter((id) => giftFits(id, h) && !deals.some((d) => d.gift === id));
    const pool = fit.filter((id) => GIFTS[id].weight >= least);
    const from = pool.length > 0 ? pool : fit;
    // A heavy gift is rarer among the open ones, unless a boss has just been beaten.
    const gift = rng.pick(from.flatMap((id) => (GIFTS[id].weight === 3 && !h.boss ? [id] : [id, id])));
    deals.push({ gift, curse: clean ? null : drawCurse(rng, gift, h, unseen ? [] : deals.map((d) => d.curse), unseen) });
  };
  for (let i = 0; i < OFFERS; i++) add(h.boss && i === 0 ? 3 : 1);
  add(1, true);
  return deals;
}
