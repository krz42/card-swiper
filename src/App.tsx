import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  canAnswer,
  canMaybe,
  combo,
  comboEvery,
  inRun,
  isDanger,
  isHidden,
  isMirrored,
  levelCards,
  needsClock,
  reduce,
  tellSide,
  type GameEvent,
  type GameState,
  type Side,
} from './game/engine';
import { PERKS, type PerkId } from './game/perks';
import { browserLang, numberFormat, translator } from './i18n';
import { loadGame, loadSettings, saveBest, saveRun, saveSettings, type Settings } from './storage';
import { paletteFor, startBackdrop, type Backdrop } from './fx/backdrop';
import { startParticles, type Particles } from './fx/particles';
import { sense, soundsFor, wakeSound } from './fx/sound';
import { CardFace, cardColour, spoken, type Words } from './ui/CardFace';
import { Hearts } from './ui/Hearts';
import { Host, Paws, type Mood } from './ui/Host';
import { Menu } from './ui/Menu';
import { PerkIcon } from './ui/PerkIcon';
import { SwipeCard } from './ui/SwipeCard';

/** A card on its way off the table. */
interface Ghost {
  key: number;
  state: GameState;
  hidden: boolean;
  exit: 'left' | 'right' | 'up' | 'fall';
  x: number;
  y: number;
}

/** A short word above the table: points on one side, what went wrong in the host's bubble. */
interface Note {
  key: number;
  kind: 'points' | 'truth';
  main: string;
  extra: string | null;
}

const YES_COLOURS = ['#35d07f', '#ffd23f', '#fff6e6', '#7ff0b4'];
const HEART_COLOURS = ['#ff4d5e', '#ff8a96', '#c21f3a'];
/** Perks that fit under the table; the menu lists them all. */
const TRAY = 7;
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');

export default function App() {
  const [state, dispatch] = useReducer(reduce, undefined, () => loadGame((Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0));
  const [settings, setSettings] = useState(loadSettings);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  const [mood, setMood] = useState<Mood>('calm');
  const [menu, setMenu] = useState<'closed' | 'open' | 'restart'>(state.paused ? 'open' : 'closed');

  const lang = settings.lang ?? browserLang(navigator.languages);
  const words: Words = useMemo(() => ({ lang, t: translator(lang), num: numberFormat(lang) }), [lang]);
  const { t, num } = words;

  const stateRef = useRef(state);
  stateRef.current = state;
  const sensesRef = useRef(settings);
  sensesRef.current = settings;
  const wordsRef = useRef(words);
  wordsRef.current = words;

  const stack = useRef<HTMLDivElement>(null);
  const hearts = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const paint = useRef<HTMLCanvasElement>(null);
  const air = useRef<HTMLCanvasElement>(null);
  const backdrop = useRef<Backdrop | null>(null);
  const particles = useRef<Particles | null>(null);

  useEffect(() => {
    backdrop.current = startBackdrop(paint.current!, calmQuery.matches);
    particles.current = startParticles(air.current!, calmQuery.matches);
    return () => {
      backdrop.current?.stop();
      particles.current?.stop();
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveBest(state.best), [state.best]);
  // A new card or a pause is a point worth coming back to.
  useEffect(() => saveRun(stateRef.current), [state.serial, state.paused, state.phase]);

  // The clock: real time goes into the rules while a card is timed or settling.
  const clockOn = needsClock(state);
  useEffect(() => {
    if (!clockOn) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function loop(now) {
      dispatch({ type: 'tick', dt: Math.min(0.25, (now - last) / 1000) });
      last = now;
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [clockOn]);

  const openMenu = useCallback((how: 'open' | 'restart' = 'open') => {
    dispatch({ type: 'pause' });
    setMenu(how);
  }, []);
  const closeMenu = useCallback(() => {
    setMenu('closed');
    dispatch({ type: 'resume' });
  }, []);

  // Leaving the page pauses a run.
  useEffect(() => {
    const onHide = () => document.hidden && inRun(stateRef.current) && openMenu();
    // A reload leaves no time for another render: keep the clock as it is right now.
    const onLeave = () => saveRun(stateRef.current);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onLeave);
    };
  }, [openMenu]);

  // ---------- cards that leave the table ----------

  const shown = useRef(state);
  const exit = useRef<{ side: Side; x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = state;
    if (before.serial === state.serial) return;
    const how = exit.current;
    exit.current = null;
    const wrong = state.wrongTotal > before.wrongTotal;
    // Without a swipe a card falls when its time is out; a card swapped by a pause or a restart is just gone.
    if (!how && !wrong) return;
    const ghost: Ghost = {
      key: before.serial,
      state: before,
      hidden: isHidden(before),
      exit: wrong ? 'fall' : how!.side,
      x: how?.x ?? 0,
      y: how?.y ?? 0,
    };
    setGhosts((all) => [...all.slice(-2), ghost]);
  }, [state]);

  const over = state.phase === 'over';

  const swipe = useCallback((side: Side, x = 0, y = 0): boolean => {
    const s = stateRef.current;
    if (!canAnswer(s) || (side === 'up' && !canMaybe(s))) return false;
    exit.current = { side, x, y };
    dispatch({ type: 'answer', side });
    return true;
  }, []);

  const onLean = useCallback((lean: number) => {
    stack.current?.style.setProperty('--look', String(lean));
    if (backdrop.current) backdrop.current.lean = lean;
  }, []);

  const showOffer = (index: number) => {
    if (index === state.offerIndex || !canAnswer(state)) return;
    exit.current = { side: isMirrored(state) ? 'right' : 'left', x: 0, y: 0 };
    dispatch({ type: 'offer', index });
  };

  // ---------- sound, vibration, flying bits ----------

  const heard = useRef(state.seq);
  useEffect(() => {
    const fresh = state.events.filter((e) => e.seq > heard.current);
    heard.current = state.seq;
    if (fresh.length === 0) return;
    const { t, num } = wordsRef.current;
    const centre = (el: HTMLElement | null, down = 0.5) => {
      const r = el?.getBoundingClientRect();
      return r ? ([r.left + r.width / 2, r.top + r.height * down] as const) : ([0, 0] as const);
    };
    const act = (e: GameEvent, key: number) => {
      for (const s of soundsFor(e, state.streak)) sense(sensesRef.current, s.id, s.step);
      const [cx, cy] = centre(stack.current);
      const [hx, hy] = centre(hearts.current);
      const bits = particles.current;
      const b = backdrop.current;
      switch (e.type) {
        case 'right': {
          setMood('glad');
          const extra = e.comboUp ? t('fb.combo', { n: e.combo }) : e.quick ? t('fb.quick') : null;
          setNote({ key, kind: 'points', main: `+${num(e.points)}`, extra });
          bits?.burst(cx, cy, e.comboUp ? 44 : 16, YES_COLOURS, 'paper', e.comboUp ? 1.7 : 1.35);
          if (b) b.kick = Math.max(b.kick, e.comboUp ? 1 : 0.35);
          break;
        }
        case 'wrong': {
          setMood('smug');
          const main = e.saved ? t(`fb.${e.saved}`) : e.truth ? t(e.truth.key, e.truth.params) : e.timeout ? t('fb.time') : null;
          setNote(main ? { key, kind: 'truth', main, extra: null } : null);
          bits?.burst(hx, hy, e.saved ? 10 : 22, e.saved ? ['#4fb3ff', '#fff6e6'] : HEART_COLOURS, e.saved ? 'dot' : 'heart', 0.8);
          if (!e.saved && !calmQuery.matches)
            table.current?.animate(
              [0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
              { duration: 320, easing: 'ease-out' },
            );
          break;
        }
        case 'healed':
          bits?.burst(hx, hy, 12, HEART_COLOURS, 'heart', 0.5);
          break;
        case 'level':
          bits?.burst(cx, cy, e.boss || e.perfect ? 80 : 36, ['#ffd23f', '#ff8fb8', '#5cc8ff', '#35d07f', '#fff6e6'], 'paper', 2);
          if (b) b.kick = 1;
          break;
        case 'took':
          bits?.burst(cx, cy, 24, ['#ffd23f', '#fff6e6'], 'dot', 1.8);
          if (b) b.kick = 1;
          break;
        case 'over':
          if (e.newBest) bits?.burst(cx, cy, 90, ['#ffd23f', '#fff6e6', '#ff8fb8'], 'paper', 2.1);
          break;
        case 'begin':
          setNote(null);
          break;
      }
    };
    fresh.forEach((e) => act(e.event, e.seq));
  }, [state.seq, state.events, state.streak]);

  useEffect(() => {
    // After the last mistake the host keeps telling what was true.
    if (!note || (note.kind === 'truth' && over)) return;
    const timer = setTimeout(() => setNote(null), note.kind === 'truth' ? 1900 : 900);
    return () => clearTimeout(timer);
  }, [note, over]);
  useEffect(() => {
    if (mood === 'calm') return;
    const timer = setTimeout(() => setMood('calm'), 1100);
    return () => clearTimeout(timer);
  }, [mood, state.serial]);

  const bossAhead = state.phase === 'ready' && state.boss !== null;
  useEffect(() => {
    if (bossAhead) sense(sensesRef.current, 'boss');
  }, [bossAhead]);

  // The heart beats faster as the time runs out, and the player hears and feels it.
  const share = state.timeLeft / state.limit;
  const danger = isDanger(state);
  const beating = danger && !state.paused;
  useEffect(() => {
    if (!beating) return;
    let timer = 0;
    const beat = () => {
      sense(sensesRef.current, 'beat');
      const s = stateRef.current;
      timer = window.setTimeout(beat, Math.max(260, Math.min(650, (s.timeLeft / s.limit) * 1500)));
    };
    beat();
    return () => clearTimeout(timer);
  }, [beating, state.serial]);

  const mirrored = isMirrored(state);
  useEffect(() => {
    const b = backdrop.current;
    if (!b) return;
    b.danger = beating ? 1 : 0;
    b.mirrored = mirrored;
    b.palette = paletteFor(state.level, state.boss, over);
  }, [beating, mirrored, state.level, state.boss, over]);

  // ---------- keys ----------

  const restart = useCallback(() => {
    setMenu('closed');
    dispatch({ type: 'restart' });
  }, []);

  useEffect(() => {
    const onPointer = () => wakeSound();
    const onKey = (e: KeyboardEvent) => {
      wakeSound();
      // A held Enter would press the button in focus again and again.
      if (e.repeat && e.key === 'Enter') e.preventDefault();
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (stateRef.current.paused) {
        if (e.key === 'Escape' || e.code === 'KeyP') closeMenu();
        else return;
        e.preventDefault();
        return;
      }
      // Codes, not letters: the same keys work with a Cyrillic layout on.
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          swipe('left');
          break;
        case 'ArrowRight':
        case 'KeyD':
          swipe('right');
          break;
        case 'ArrowUp':
        case 'KeyW':
          swipe('up');
          break;
        case 'KeyP':
        case 'Escape':
          openMenu();
          break;
        case 'KeyR':
          if (inRun(stateRef.current)) openMenu('restart');
          else restart();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [swipe, openMenu, closeMenu, restart]);

  // ---------- the screen ----------

  const run = inRun(state);
  const playing = state.phase === 'playing';
  const times = combo(state);
  const every = comboEvery(state);
  const cards = levelCards(state);
  const tell = tellSide(state);
  const hidden = isHidden(state);
  const hostId = state.boss && !over ? state.boss : 'dealer';
  const hostMood: Mood = mood !== 'calm' ? mood : beating ? 'nervous' : 'calm';
  const owned = [...new Set(state.perks)] as PerkId[];
  const left = mirrored ? 'yes' : 'no';
  const right = mirrored ? 'no' : 'yes';

  const says =
    note?.kind === 'truth'
      ? note.main
      : state.phase === 'reward'
        ? state.boss
          ? t('reward.boss')
          : state.mistakes === 0
            ? t('reward.perfect')
            : t('reward.cleared', { n: state.level })
        : null;

  const answerButton = (side: 'left' | 'right') => {
    const yes = (side === 'left' ? left : right) === 'yes';
    return (
      <button
        key={`${side}-${yes}`}
        className={`answer ${yes ? 'is-yes' : 'is-no'} at-${side}`}
        onClick={() => swipe(side)}
        aria-disabled={!canAnswer(state)}
        data-testid={yes ? 'yes' : 'no'}
      >
        <span className="key" aria-hidden>
          {side === 'left' ? '←' : '→'}
        </span>
        {t(yes ? 'yes' : 'no')}
      </button>
    );
  };

  return (
    <>
      <canvas className="paint" ref={paint} aria-hidden />
      {/* Under the cards: nothing may fly over a question while its time runs. */}
      <canvas className="air" ref={air} aria-hidden />
      <div className={`app phase-${state.phase}`} data-phase={state.phase} data-level={state.level} data-boss={state.boss ?? ''} inert={menu !== 'closed'}>
        <header className="hud">
          {run ? (
            <div className="score-box">
              <span className="label">{t('hud.score')}</span>
              <span className="score" data-testid="score">
                {num(state.score)}
              </span>
            </div>
          ) : (
            <div className="score-box">
              <span className="title">{t('app.title')}</span>
              {state.phase === 'start' && state.best.score > 0 && (
                <span className="label" data-testid="best">
                  {t('over.best', { n: num(state.best.score) })}
                </span>
              )}
            </div>
          )}
          {run && (
            <div className={`combo ${times > 1 ? 'on' : ''}`} key={times} aria-label={t('fb.combo', { n: times })}>
              <b>×{times}</b>
              <span className="combo-steps">
                {Array.from({ length: every }, (_, i) => (
                  <i key={i} className={i < state.streak % every ? 'on' : ''} />
                ))}
              </span>
            </div>
          )}
          <button className="menu-button" onClick={() => openMenu()} aria-label={t('hud.menu')}>
            <svg viewBox="0 0 24 24" aria-hidden>
              {run ? (
                <path d="M8 5V19M16 5V19" />
              ) : (
                <path d="M4 8H11M17 8H20M4 16H7M13 16H20M14 5.5A2.5 2.5 0 1 1 13.9 5.5M10 13.5A2.5 2.5 0 1 1 9.9 13.5" className="thin" />
              )}
            </svg>
          </button>
        </header>

        <div className="status" ref={hearts}>
          {run && (
            <>
              <Hearts
                hearts={state.hearts}
                max={state.maxHearts}
                time={playing ? share : null}
                danger={beating}
                beat={Math.max(0.28, Math.min(0.65, share * 1.5))}
                label={t('hud.hearts', { n: state.hearts, max: state.maxHearts })}
              />
              <div className="level">
                <span>{state.boss ? `${t('hud.boss')}: ${t(`boss.${state.boss}`)}` : t('hud.level', { n: state.level })}</span>
                <span className="pips" aria-label={`${state.done} / ${cards}`}>
                  {Array.from({ length: cards }, (_, i) => (
                    <i key={i} className={i < state.done ? 'on' : i === state.done && playing ? 'now' : ''} />
                  ))}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="unseen" aria-live="assertive">
          {menu === 'closed' && spoken(state, words)}
        </div>

        <main className="table" ref={table}>
          <div className="stack" ref={stack}>
            {!bossAhead && <Host id={hostId} mood={hostMood} key={hostId} />}
            {says && (
              <div className="bubble" key={note?.kind === 'truth' ? note.key : state.level} role="status">
                {says}
              </div>
            )}
            <div className="deck">
              <span className="back b1" />
              <span className="back b2" />
              {state.phase === 'start' && (
                <div className="fan" aria-hidden>
                  <i className="c-faces" />
                  <i className="c-dice" />
                  <i className="c-sum" />
                  <i className="c-clock" />
                </div>
              )}
              <SwipeCard
                key={state.serial}
                className={`enter ${cardColour(state)} ${tell ? `tell-${tell}` : ''}`}
                onSwipe={swipe}
                onLean={onLean}
                canSwipeUp={canMaybe(state)}
                stamps={{
                  left: <Stamp yes={left === 'yes'} text={t(left)} />,
                  right: <Stamp yes={right === 'yes'} text={t(right)} />,
                  up: <span className="is-maybe">{t('maybe')}</span>,
                }}
              >
                <CardFace state={state} hidden={hidden} words={words} />
                {playing && (
                  <svg className={`fuse ${danger ? 'low' : ''}`} aria-hidden>
                    <rect pathLength="1" style={{ strokeDashoffset: 1 - share }} />
                  </svg>
                )}
              </SwipeCard>
              {ghosts.map((g) => (
                <div
                  key={`g${g.key}`}
                  className={`card ghost go-${g.exit} ${cardColour(g.state)}`}
                  style={{ ['--x' as string]: `${g.x}px`, ['--y' as string]: `${g.y}px`, ['--turn' as string]: `${g.x * 0.055}deg` }}
                  onAnimationEnd={(e) => e.target === e.currentTarget && setGhosts((all) => all.filter((x) => x.key !== g.key))}
                  aria-hidden
                >
                  <div className="card-inner">
                    <CardFace state={g.state} hidden={g.hidden} words={words} />
                  </div>
                </div>
              ))}
              {!bossAhead && <Paws id={hostId} />}
            </div>
            {note?.kind === 'points' && (
              <div className="points" key={note.key} aria-hidden>
                <b>{note.main}</b>
                {note.extra && <span>{note.extra}</span>}
              </div>
            )}
          </div>
        </main>

        <div className="tray">
          {state.phase === 'reward' ? (
            <div className="offers">
              {state.offers.map((id, i) => (
                <button key={id} className={`token c-${PERKS[id].rarity}`} aria-pressed={i === state.offerIndex} aria-label={t(`perk.${id}`)} onClick={() => showOffer(i)}>
                  <PerkIcon id={id} />
                </button>
              ))}
            </div>
          ) : (
            owned.length > 0 &&
            state.phase !== 'start' && (
              <button className="owned" onClick={() => openMenu()} aria-label={t('hud.perks', { n: state.perks.length })}>
                {owned.length > TRAY && <span className="more">+{owned.length - TRAY}</span>}
                {owned.slice(-TRAY).map((id) => {
                  const n = state.perks.filter((p) => p === id).length;
                  const spent = (id === 'phoenix' && state.phoenixUsed) || (playing && ((id === 'armour' && state.armourLeft === 0) || (id === 'maybe' && state.maybesLeft === 0)));
                  return (
                    <span key={id} className={`token small c-${PERKS[id].rarity} ${spent ? 'spent' : ''}`}>
                      <PerkIcon id={id} />
                      {n > 1 && <em>{n}</em>}
                    </span>
                  );
                })}
              </button>
            )
          )}
        </div>

        <footer className="controls">
          {answerButton('left')}
          {run && state.perks.includes('maybe') && (
            <button className="answer is-maybe" onClick={() => swipe('up')} aria-disabled={!canMaybe(state) || !canAnswer(state)} data-testid="maybe">
              <span className="key" aria-hidden>
                ↑
              </span>
              {t('maybe')}
            </button>
          )}
          {answerButton('right')}
        </footer>
      </div>
      {menu !== 'closed' && (
        <Menu state={state} words={words} settings={settings} onSettings={(s: Settings) => setSettings(s)} onClose={closeMenu} onRestart={restart} askRestart={menu === 'restart'} />
      )}
    </>
  );
}

function Stamp({ yes, text }: { yes: boolean; text: string }) {
  return <span className={yes ? 'is-yes' : 'is-no'}>{text}</span>;
}
