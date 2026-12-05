// Balance check: bots with different accuracy and speed play many games with the real rules.
// Run: npm run simulate [-- games]
import { createRng } from '../src/game/rng';
import { initialState, reduce, type GameState } from '../src/game/engine';

interface Bot {
  name: string;
  accuracy: number;
  /** Median seconds to answer a card. */
  think: number;
}

const BOTS: Bot[] = [
  { name: 'beginner', accuracy: 0.75, think: 4 },
  { name: 'casual', accuracy: 0.85, think: 3 },
  { name: 'good', accuracy: 0.9, think: 2 },
  { name: 'sharp', accuracy: 0.95, think: 1.5 },
  { name: 'pro', accuracy: 0.98, think: 1 },
];

function playOne(bot: Bot, seed: number) {
  const rng = createRng(seed * 7919 + 17);
  let s: GameState = reduce(initialState(seed), { type: 'answer', yes: true });
  let answers = 0;
  while (s.phase === 'playing' && answers < 1000) {
    // Log-normal-ish thinking time, a bit slower on higher levels.
    const level = Math.min(6, Math.floor(s.correctTotal / 5));
    const t = bot.think * (1 + level * 0.08) * Math.exp((rng.next() - 0.5) * 0.9);
    s = reduce(s, { type: 'tick', dt: Math.min(t, s.timeLeft + 0.01) });
    if (s.phase !== 'playing') break;
    const right = rng.next() < bot.accuracy;
    s = reduce(s, { type: 'answer', yes: right ? s.card.answer : !s.card.answer });
    answers++;
  }
  return { win: s.endReason === 'win', score: s.score, answers, seconds: s.elapsed };
}

const median = (xs: number[]) => {
  const a = [...xs].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
};

const games = Number(process.argv[2]) || 2000;
console.log(`${games} games per bot\n`);
console.log('bot        acc  think  win%   median answers  median time  median score  p90 score');
for (const bot of BOTS) {
  const results = Array.from({ length: games }, (_, i) => playOne(bot, i + 1));
  const wins = results.filter((r) => r.win).length;
  const scores = results.map((r) => r.score).sort((a, b) => a - b);
  console.log(
    `${bot.name.padEnd(10)} ${bot.accuracy.toFixed(2)} ${bot.think.toFixed(1).padStart(5)}s ` +
      `${((wins / games) * 100).toFixed(1).padStart(5)}  ` +
      `${String(median(results.map((r) => r.answers))).padStart(14)}  ` +
      `${median(results.map((r) => r.seconds)).toFixed(0).padStart(10)}s  ` +
      `${String(median(scores)).padStart(12)}  ${String(scores[Math.floor(games * 0.9)]).padStart(9)}`,
  );
}
