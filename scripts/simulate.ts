// Balance check: bots with different accuracy and speed play many games with the real rules and random deals.
// Run: npm run simulate [-- games]          how far each bot gets
//      npm run simulate -- games deals      what each gift and curse changes, held from the first card
import { createRng } from '../src/game/rng';
import { KINDS } from '../src/game/cards';
import { CURSES, CURSE_IDS, GIFTS, GIFT_IDS, type CurseId, type GiftId } from '../src/game/deals';
import { initialState, canMaybe, isMirrored, isUpside, reduce, tellSide, wanted, type GameState } from '../src/game/engine';

interface Bot {
  name: string;
  accuracy: number;
  /** Median seconds to answer a card of time 1 on level 1. */
  think: number;
}

const BOTS: Bot[] = [
  { name: 'beginner', accuracy: 0.8, think: 4 },
  { name: 'casual', accuracy: 0.88, think: 3 },
  { name: 'good', accuracy: 0.93, think: 2.2 },
  { name: 'sharp', accuracy: 0.965, think: 1.7 },
  { name: 'pro', accuracy: 0.985, think: 1.2 },
];

const lost: Record<string, { met: number; mistakes: number }> = {};

/** `give`: held from the start. `choose`: how the bot answers the choice between levels. */
function playOne(bot: Bot, seed: number, give: GiftId | CurseId | null = null, choose: 'take' | 'skip' | 'unseen' = 'take') {
  const rng = createRng(seed * 7919 + 17);
  let s: GameState = initialState(seed);
  let seconds = 0;
  let steps = 0;
  const press = (yes: boolean) => (s = reduce(s, { type: 'answer', side: yes !== isMirrored(s) ? 'right' : 'left' }));
  while (s.phase !== 'over' && steps++ < 5000) {
    if (s.settle > 0) s = reduce(s, { type: 'tick', dt: s.settle });
    if (s.phase !== 'playing') {
      if (s.phase === 'reward') {
        seconds += 3;
        // Any of the three open deals, as good as another.
        const want = { cleared: choose !== 'skip', skip: false, offer: choose === 'take' && (s.offerIndex === 2 || rng.chance(0.4)), random: true, found: true };
        press(want[s.step]);
        continue;
      }
      seconds += s.phase === 'start' ? 0 : 3;
      const first = s.phase === 'start';
      press(true);
      if (first && give) {
        s = give in GIFTS ? { ...s, gifts: [give as GiftId] } : { ...s, curses: [give as CurseId] };
        if (give === 'spareHeart') s = { ...s, hearts: 4, maxHearts: 5 };
        if (give === 'glass') s = { ...s, hearts: 2, maxHearts: 2 };
        if (give === 'armour') s = { ...s, armourLeft: 2 };
        if (give === 'maybe') s = { ...s, maybesLeft: 1 };
      }
      continue;
    }
    const boss = s.boss ?? 'none';
    // A bigger card takes longer; an unusual rule makes slips more likely.
    const t = bot.think * KINDS[s.card!.kind].time * (1 + Math.min(12, s.level) * 0.03) * (isUpside(s) ? 1.4 : 1) * Math.exp((rng.next() - 0.5) * 1.1);
    const slip = s.boss && s.boss !== 'ticktock' ? 1.6 : s.curses.includes('mirror') && s.level < 8 ? 1.3 : 1;
    const before = s.mistakes;
    seconds += Math.min(t, s.timeLeft);
    s = reduce(s, { type: 'tick', dt: Math.min(t, s.timeLeft + 0.01) });
    if (t < s.limit && s.phase === 'playing' && s.mistakes === before) {
      // The tell helps a bot that is still thinking when it shows.
      const told = tellSide(s) !== null ? 0.3 : 1;
      const right = rng.next() > (1 - bot.accuracy) * slip * told;
      // A bot that would be wrong uses its “maybe” half of the time: it feels unsure.
      if (!right && canMaybe(s) && rng.chance(0.5)) {
        s = reduce(s, { type: 'answer', side: 'up' });
        continue;
      }
      press((wanted(s) ?? true) === right);
    }
    lost[boss] ??= { met: 0, mistakes: 0 };
    lost[boss].met++;
    if (s.mistakes > before) lost[boss].mistakes++;
  }
  return { score: s.score, level: s.level, seconds };
}

const games = Number(process.argv[2]) || 2000;
const at = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * q)];
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

if (process.argv[3] === 'deals') {
  const bot = BOTS.find((b) => b.name === (process.argv[4] ?? 'good'))!;
  const run = (give: GiftId | CurseId | null) => {
    const r = Array.from({ length: games }, (_, i) => playOne(bot, i + 1, give, 'skip'));
    return { level: mean(r.map((x) => x.level)), score: mean(r.map((x) => Math.log(x.score + 50))) };
  };
  const base = run(null);
  console.log(`${bot.name}, ${games} games each, nothing else taken; without any: level ${base.level.toFixed(1)}\n`);
  for (const [name, ids, parts] of [['gifts', GIFT_IDS, GIFTS], ['curses', CURSE_IDS, CURSES]] as const) {
    console.log(`${name.padEnd(12)} weight  levels   score`);
    for (const id of ids) {
      const part = (parts as Record<string, { weight: number; once?: true }>)[id];
      if (part.once) continue;
      const x = run(id);
      console.log(`${id.padEnd(12)} ${part.weight}      ${(x.level - base.level).toFixed(1).padStart(5)}   ×${Math.exp(x.score - base.score).toFixed(2)}`);
    }
  }
  process.exit();
}

console.log(`${games} games per bot\n`);
console.log('bot        takes   level p10/p50/p90   score p10/p50/p90      minutes');
for (const bot of BOTS)
  for (const how of ['take', 'unseen', 'skip'] as const) {
    const r = Array.from({ length: games }, (_, i) => playOne(bot, i + 1, null, how));
    const [lv, sc, t] = [r.map((x) => x.level), r.map((x) => x.score), r.map((x) => x.seconds / 60)];
    const three = (xs: number[], width: number) => [0.1, 0.5, 0.9].map((q) => String(at(xs, q)).padStart(width)).join(' ');
    console.log(`${bot.name.padEnd(10)} ${how.padEnd(6)} ${three(lv, 4)}    ${three(sc, 7)}   ${at(t, 0.5).toFixed(1).padStart(5)}`);
  }
console.log('\nmistakes per card by boss, all bots:');
for (const [boss, x] of Object.entries(lost)) console.log(`${boss.padEnd(10)} ${((x.mistakes / x.met) * 100).toFixed(1)}%`);
