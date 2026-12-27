// Balance check: bots with different accuracy and speed play many games with the real rules and random perks.
// Run: npm run simulate [-- games]
import { createRng } from '../src/game/rng';
import { KINDS } from '../src/game/cards';
import { initialState, isMirrored, reduce, wanted, type GameState } from '../src/game/engine';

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

function playOne(bot: Bot, seed: number) {
  const rng = createRng(seed * 7919 + 17);
  let s: GameState = initialState(seed);
  let seconds = 0;
  let steps = 0;
  const press = (yes: boolean) => (s = reduce(s, { type: 'answer', side: yes !== isMirrored(s) ? 'right' : 'left' }));
  while (s.phase !== 'over' && steps++ < 5000) {
    if (s.settle > 0) s = reduce(s, { type: 'tick', dt: s.settle });
    if (s.phase !== 'playing') {
      if (s.phase === 'reward') {
        // The best-looking of the three is as good as a random one here.
        s = reduce(s, { type: 'offer', index: rng.int(0, 2) });
        if (s.settle > 0) s = reduce(s, { type: 'tick', dt: s.settle });
      }
      seconds += s.phase === 'start' ? 0 : 3;
      press(true);
      continue;
    }
    const boss = s.boss ?? 'none';
    // A bigger card takes longer; an unusual rule makes slips more likely.
    const t = bot.think * KINDS[s.card!.kind].time * (1 + Math.min(12, s.level) * 0.03) * Math.exp((rng.next() - 0.5) * 1.1);
    const slip = s.boss && s.boss !== 'ticktock' ? 1.6 : 1;
    const before = s.mistakes;
    seconds += Math.min(t, s.timeLeft);
    s = reduce(s, { type: 'tick', dt: Math.min(t, s.timeLeft + 0.01) });
    if (t < s.limit && s.phase === 'playing' && s.mistakes === before) {
      const right = rng.next() > (1 - bot.accuracy) * slip;
      press((wanted(s) ?? true) === right);
    }
    lost[boss] ??= { met: 0, mistakes: 0 };
    lost[boss].met++;
    if (s.mistakes > before) lost[boss].mistakes++;
  }
  return { score: s.score, level: s.level, seconds, perks: s.perks };
}

const games = Number(process.argv[2]) || 2000;
const at = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * q)];
console.log(`${games} games per bot\n`);
console.log('bot        acc    think  level p10/p50/p90   score p10/p50/p90      minutes');
for (const bot of BOTS) {
  const r = Array.from({ length: games }, (_, i) => playOne(bot, i + 1));
  const [lv, sc, t] = [r.map((x) => x.level), r.map((x) => x.score), r.map((x) => x.seconds / 60)];
  console.log(
    `${bot.name.padEnd(10)} ${bot.accuracy.toFixed(3)} ${bot.think.toFixed(1)}s   ` +
      [0.1, 0.5, 0.9].map((q) => String(at(lv, q)).padStart(4)).join(' ') +
      '    ' +
      [0.1, 0.5, 0.9].map((q) => String(at(sc, q)).padStart(7)).join(' ') +
      `   ${at(t, 0.5).toFixed(1).padStart(5)}`,
  );
}
console.log('\nmistakes per card by boss, all bots:');
for (const [boss, x] of Object.entries(lost)) console.log(`${boss.padEnd(10)} ${((x.mistakes / x.met) * 100).toFixed(1)}%`);
