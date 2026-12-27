// Every third level a boss sits at the table and changes one rule. The rule itself is applied in engine.ts
// (or, for dizzy, only in how the card is drawn); words are in src/i18n, portraits in src/ui/Host.tsx.

import type { Rng } from './rng';

export type BossId = 'mirra' | 'blink' | 'ticktock' | 'dizzy' | 'fibber' | 'echo';

/** The first level each boss can appear on. */
export const BOSSES: Record<BossId, { from: number }> = {
  /** Yes and no swap sides. */
  mirra: { from: 3 },
  /** The card turns its face away after a moment. */
  blink: { from: 3 },
  /** Much less time for a card. */
  ticktock: { from: 3 },
  /** The card spins. */
  dizzy: { from: 3 },
  /** The wrong answer is the right one. */
  fibber: { from: 6 },
  /** The answer belongs to the card before. */
  echo: { from: 9 },
};

export const BOSS_IDS = Object.keys(BOSSES) as BossId[];
export const BOSS_EVERY = 3;

export function isBossLevel(level: number): boolean {
  return level % BOSS_EVERY === 0;
}

/** A boss for the level: one not met yet if there is any, never the last one again. */
export function drawBoss(rng: Rng, level: number, met: readonly BossId[]): BossId {
  const allowed = BOSS_IDS.filter((b) => BOSSES[b].from <= level);
  const fresh = allowed.filter((b) => !met.includes(b));
  return rng.pick(fresh.length > 0 ? fresh : allowed.filter((b) => b !== met[met.length - 1]));
}
