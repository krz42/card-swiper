import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  canAnswer,
  canMaybe,
  has,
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
import { browserLang, numberFormat, translator } from './i18n';
import { loadGame, loadSettings, saveBest, saveRun, saveSettings, type Settings } from './storage';
import { paletteFor, startBackdrop, type Backdrop } from './fx/backdrop';
import { startParticles, type Particles } from './fx/particles';
import { sense, soundsFor, wakeSound } from './fx/sound';
import { bossRule, CardFace, cardColour, spoken, type Words } from './ui/CardFace';
import { Answer, type Reply } from './ui/Answer';
import { Hearts } from './ui/Hearts';
import { Menu } from './ui/Menu';
import { DealIcon } from './ui/DealIcon';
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

const YES_COLOURS = ['#19e3e6', '#ffd21f', '#f4e9d2', '#ff2e88'];
const HEART_COLOURS = ['#ff2e5b', '#ff7fae', '#8f0f63'];
/** How long the end of the sentence stays, in ms, unless the next answer replaces it. */
const REPLY_TIME = 2800;
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');

export default function App() {
  const [state, dispatch] = useReducer(reduce, undefined, () => loadGame((Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0));
  const [settings, setSettings] = useState(loadSettings);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [reply, setReply] = useState<Reply | null>(null);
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
    if (backdrop.current) backdrop.current.lean = lean;
  }, []);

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
          setReply({ key, right: true, fact: e.fact, said: null, gain: `+${num(e.points)}${e.combo > 1 ? `  ${t('fb.combo')} ×${e.combo}` : ''}` });
          bits?.burst(cx, cy, e.comboUp ? 44 : 16, YES_COLOURS, 'paper', e.comboUp ? 1.7 : 1.35);
          if (b) b.kick = Math.max(b.kick, e.comboUp ? 1 : 0.35);
          break;
        }
        case 'wrong': {
          setReply({ key, right: false, fact: e.fact, said: e.said, gain: [e.saved && t(`fb.${e.saved}`), !e.saved && e.timeout && t('fb.time'), e.lost > 0 && `−${num(e.lost)}`, e.combo[0] > e.combo[1] && `×${e.combo[0]} → ×${e.combo[1]}`].filter(Boolean).join('  ') || null });
          bits?.burst(hx, hy, e.saved ? 10 : 22, e.saved ? ['#19e3e6', '#f4e9d2'] : HEART_COLOURS, e.saved ? 'dot' : 'heart', 0.8);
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
          bits?.burst(cx, cy, e.boss || e.perfect ? 80 : 36, ['#ffd21f', '#ff2e88', '#19e3e6', '#f4e9d2'], 'paper', 2);
          if (b) b.kick = 1;
          break;
        case 'browse':
          setReply(null);
          break;
        case 'found':
          setReply(null);
          bits?.burst(cx, cy, 60, ['#ffd21f', '#ff2e88', '#19e3e6'], 'paper', 1.9);
          if (b) b.kick = 1;
          break;
        case 'took':
          setReply(null);
          bits?.burst(cx, cy, 24, ['#ffd21f', '#f4e9d2'], 'dot', 1.8);
          if (b) b.kick = 1;
          break;
        case 'over':
          if (e.newBest) bits?.burst(cx, cy, 90, ['#ffd21f', '#f4e9d2', '#ff2e88'], 'paper', 2.1);
          break;
        case 'begin':
          setReply(null);
          break;
      }
    };
    fresh.forEach((e) => act(e.event, e.seq));
  }, [state.seq, state.events, state.streak]);

  useEffect(() => {
    // After the last mistake the truth stays: it ended the run.
    if (!reply || (!reply.right && over)) return;
    const timer = setTimeout(() => setReply(null), REPLY_TIME);
    return () => clearTimeout(timer);
  }, [reply, over]);

  const bossAhead = state.phase === 'ready' && state.boss !== null;
  useEffect(() => {
    if (bossAhead) sense(sensesRef.current, 'boss');
  }, [bossAhead]);

  // The heart beats faster as the time runs out, and the player hears and feels it.
  const share = state.timeLeft / state.limit;
  // Without the clock nothing on the screen may give the time away.
  const blind = has(state, 'blind');
  const danger = isDanger(state) && !blind;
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
  const under = playing ? levelCards(state) - state.done - 1 : 3;
  const tell = tellSide(state);
  const hidden = isHidden(state);
  const left = mirrored ? 'yes' : 'no';
  const right = mirrored ? 'no' : 'yes';

  /** A quiet line for the place above the card while no answer stands there. */
  const line =
    playing && state.boss
        ? t(state.boss === 'echo' && !state.previous ? 'hint.remember' : bossRule(state))
        : state.phase === 'reward' && state.step === 'offer'
          ? t('hint.keep')
          : playing && state.done === 0 && canMaybe(state)
          ? t('hint.maybe')
          : null;

  // The praise after a level still belongs to the level: the last answer stands above its card.
  const choosing = state.phase === 'reward' && state.step !== 'cleared';
  const room = Math.min(state.maxHearts, Math.max(state.mostHearts, state.hearts));
  /** What the player holds: small at the top while cards are played, large above the card while a deal is chosen. */
  const held = run && state.gifts.length + state.curses.length > 0 && (
    <button className="held" onClick={() => openMenu()} aria-label={t('hud.held', { n: state.gifts.length, m: state.curses.length })}>
      {(['gifts', 'curses'] as const).map(
        (kind) =>
          state[kind].length > 0 && (
            <span key={kind} className={`row of-${kind}`}>
              {state[kind].map((id, i) => (
                <i key={i}>
                  <DealIcon id={id} />
                  {id === 'armour' && <b>{state.armourLeft}</b>}
                </i>
              ))}
            </span>
          ),
      )}
    </button>
  );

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
            <div className="level" key={`${state.level}`}>
              <span>{state.boss ? t(`boss.${state.boss}`) : t('hud.levelWord')}</span>
              <b>{state.level}</b>
            </div>
          ) : (
            <div className="level title">
              <b>{t('app.title')}</b>
              {state.phase === 'start' && state.best.score > 0 && <span data-testid="best">{t('over.best', { n: num(state.best.score) })}</span>}
            </div>
          )}
          <div className="held-place">{!choosing && held}</div>
          <div className="life" ref={hearts}>
            {run && (
              <Hearts
                hearts={state.hearts}
                max={room}
                danger={beating}
                beat={Math.max(0.28, Math.min(0.65, share * 1.5))}
                label={t('hud.hearts', { n: state.hearts, max: room })}
              />
            )}
            <button className="menu-button" onClick={() => openMenu()} aria-label={t('hud.menu')}>
              {run && (
                <span className="score" data-testid="score">
                  {num(state.score)}
                </span>
              )}
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d={run ? 'M7 4H11V20H7ZM14 4H18V20H14Z' : 'M3 6H21V9H3ZM3 15H21V18H3ZM13 3H18V12H13ZM6 12H11V21H6Z'} />
              </svg>
            </button>
          </div>
        </header>

        <div className="unseen" aria-live="assertive">
          {menu === 'closed' && spoken(state, words)}
        </div>

        <main className="table" ref={table}>
          <div className="stack" ref={stack}>
            <div className="above">
              {reply && !choosing ? <Answer key={reply.key} reply={reply} t={t} /> : choosing && held ? held : line && <p className="line">{line}</p>}
            </div>
            <div className="deck">
              {/* What is left of the level lies under the card. */}
              {Array.from({ length: under }, (_, i) => (
                <span key={i} className="under" style={{ ['--i' as string]: under - i }} />
              ))}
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
                  left: <Stamp yes={left === 'yes'} text={`${t(left)}${playing ? ', …' : ''}`} />,
                  right: <Stamp yes={right === 'yes'} text={`${t(right)}${playing ? ', …' : ''}`} />,
                  up: <span className="is-maybe">{t('maybe')}</span>,
                }}
              >
                <CardFace state={state} hidden={hidden} words={words} />
                {playing && !blind && (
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
            </div>
          </div>
        </main>

        <footer className="controls">
          {answerButton('left')}
          {canMaybe(state) && (
            <button className="answer is-maybe" onClick={() => swipe('up')} aria-disabled={!canAnswer(state)} data-testid="maybe">
              <span className="key" aria-hidden>
                ↑
              </span>
              {t('maybe')}
            </button>
          )}
          {answerButton('right')}
        </footer>
      </div>
      <div className="screen-lines" aria-hidden />
      {menu !== 'closed' && (
        <Menu state={state} words={words} settings={settings} onSettings={(s: Settings) => setSettings(s)} onClose={closeMenu} onRestart={restart} askRestart={menu === 'restart'} />
      )}
    </>
  );
}

function Stamp({ yes, text }: { yes: boolean; text: string }) {
  return <span className={yes ? 'is-yes' : 'is-no'}>{text}</span>;
}
