import { KINDS, type Lang } from './game/cards';
import { BOSSES } from './game/bosses';
import { CURSES, GIFTS, OFFERS } from './game/deals';
import { initialState, inRun, type Best, type GameState } from './game/engine';

const BEST_KEY = 'card-swiper.best.v2';
const SETTINGS_KEY = 'card-swiper.settings';
const RUN_KEY = 'card-swiper.run';
/** Raise it when a saved run of an older version no longer fits the rules. */
const RUN_VERSION = 5;

export interface Settings {
  sound: boolean;
  vibration: boolean;
  /** Null: the language of the browser. */
  lang: Lang | null;
}

// Private mode or storage disabled: nothing is remembered between visits, the game works as usual.
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // See above.
  }
}

export function loadBest(): Best {
  const b = read(BEST_KEY) as Partial<Best> | null;
  const whole = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
  return { score: whole(b?.score), level: whole(b?.level) };
}

export const saveBest = (best: Best) => write(BEST_KEY, best);

export function loadSettings(): Settings {
  const s = read(SETTINGS_KEY) as Partial<Settings> | null;
  return { sound: s?.sound !== false, vibration: s?.vibration !== false, lang: s?.lang === 'be' || s?.lang === 'en' ? s.lang : null };
}

export const saveSettings = (settings: Settings) => write(SETTINGS_KEY, settings);

/** A saved run is used only if everything the screen draws is there; a broken one would leave an empty page on every visit. */
function isWhole(s: GameState | undefined): s is GameState {
  if (!s || typeof s !== 'object') return false;
  const example = initialState(0);
  const complete = (Object.keys(example) as (keyof GameState)[]).every(
    (k) => k in s && (example[k] === null || (typeof s[k] === typeof example[k] && Array.isArray(s[k]) === Array.isArray(example[k]))),
  );
  if (!complete || !['ready', 'playing', 'reward'].includes(s.phase)) return false;
  if (s.phase === 'playing' && !(s.card && s.card.kind in KINDS && s.card.art && s.card.prompt)) return false;
  if (s.phase === 'reward' && !(s.offers.length > OFFERS && s.offerIndex in s.offers)) return false;
  const known = s.offers.every((d) => d && d.gift in GIFTS && (d.curse === null || d.curse in CURSES));
  return known && s.gifts.every((g) => g in GIFTS) && s.curses.every((c) => c in CURSES) && (s.boss === null || s.boss in BOSSES);
}

/** The game to open with: the run left unfinished, paused, or a new start card. */
export function loadGame(seed: number): GameState {
  const fresh = initialState(seed, loadBest());
  const saved = read(RUN_KEY) as { version?: number; state?: GameState } | null;
  if (saved?.version !== RUN_VERSION || !isWhole(saved.state)) return fresh;
  return { ...saved.state, best: fresh.best, paused: true, events: [] };
}

export function saveRun(state: GameState) {
  write(RUN_KEY, inRun(state) ? { version: RUN_VERSION, state } : null);
}
