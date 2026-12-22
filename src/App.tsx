import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { CONFIG, canAnswer, cardKey, initialState, isLastChance, isWinNext, needsClock, reduce, type GameState } from './game/engine';
import { CardFace } from './ui/CardFace';
import { SwipeCard } from './ui/SwipeCard';
import { loadBest, saveBest } from './storage';

interface Ghost {
  key: number;
  state: GameState;
  yes: boolean;
  x: number;
  y: number;
}

function clockColor(share: number): string {
  if (share > CONFIG.clock.high) return 'var(--good)';
  if (share > CONFIG.clock.mid) return 'var(--warn)';
  if (share > 0.25) return 'var(--hot)';
  return 'var(--bad)';
}

export default function App() {
  const [state, dispatch] = useReducer(reduce, undefined, () =>
    initialState((Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0, loadBest()),
  );
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const ghostKey = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Save the best score whenever it grows.
  useEffect(() => saveBest(state.best), [state.best]);

  // The clock: feed real time into the reducer while the engine needs it (a running game, a settling card).
  const clockOn = needsClock(state);
  useEffect(() => {
    if (!clockOn) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function loop(now) {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      dispatch({ type: 'tick', dt });
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [clockOn]);

  // Leaving the tab pauses the game.
  useEffect(() => {
    const onHide = () => document.hidden && dispatch({ type: 'pause' });
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  /** Answers the card on the table; false when it cannot take an answer now (paused, settling), so a dragged card springs back. */
  const swipe = useCallback((yes: boolean, x = 0, y = 0): boolean => {
    const s = stateRef.current;
    if (!canAnswer(s)) return false;
    setGhosts((g) => [...g.slice(-3), { key: ++ghostKey.current, state: s, yes, x, y }]);
    dispatch({ type: 'answer', yes });
    return true;
  }, []);

  const togglePause = useCallback(() => {
    dispatch({ type: stateRef.current.phase === 'paused' ? 'resume' : 'pause' });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key.toLowerCase()) {
        case 'arrowleft':
        case 'a':
          swipe(false);
          break;
        case 'arrowright':
        case 'd':
          swipe(true);
          break;
        case 'p':
        case ' ':
          togglePause();
          break;
        case 'r':
          dispatch({ type: 'restart' });
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [swipe, togglePause]);

  const playing = state.phase === 'playing';
  const inGame = playing || state.phase === 'paused';
  const answerable = canAnswer(state);
  const share = state.timeLeft / state.roundTime;
  const ev = state.lastEvent;

  return (
    <div className={`app phase-${state.phase}`}>
      <header className="hud">
        <div className="stat">
          <span className="label">Score</span>
          <span className="value" data-testid="score">
            {state.score}
          </span>
        </div>
        <div className="streak" aria-label={`streak ${state.correctStreak}`}>
          {inGame &&
            [1, 2, 3, 4, 5].map((i) => (
              <span key={i} className={`pip ${i <= state.correctStreak ? 'on' : ''} ${i === 3 || i === 5 ? 'big' : ''}`} />
            ))}
        </div>
        <div className="stat right">
          <span className="label">Best</span>
          <span className="value" data-testid="best">
            {state.best}
          </span>
        </div>
      </header>

      <div className="clock" aria-hidden={!inGame}>
        {inGame && (
          <>
            <div className="clock-bar" style={{ width: `${share * 100}%`, background: clockColor(share) }} />
            <div className="clock-text">
              {isWinNext(state) ? (
                <span className="banner win">One correct to win!</span>
              ) : isLastChance(state) ? (
                <span className="banner danger">Last chance!</span>
              ) : (
                <span>
                  <b data-testid="time-left">{Math.ceil(state.timeLeft)}</b> s
                  <span className="round"> / {state.roundTime} s</span>
                </span>
              )}
            </div>
          </>
        )}
      </div>

      <main className="table">
        <div className="stack">
          {ghosts.map((g) => (
            <div
              key={g.key}
              className={`card ghost ${g.yes ? 'fly-right' : 'fly-left'}`}
              style={{
                ['--x' as string]: `${g.x}px`,
                ['--y' as string]: `${g.y}px`,
                ['--rot' as string]: `${g.x * 0.06}deg`,
              }}
              onAnimationEnd={() => setGhosts((all) => all.filter((x) => x.key !== g.key))}
            >
              <CardFace state={g.state} />
            </div>
          ))}
          <SwipeCard
            key={cardKey(state)}
            className={`enter ${state.phase === 'paused' ? 'is-paused' : ''}`}
            testId="card"
            onSwipe={swipe}
            disabled={state.phase === 'paused'}
          >
            <CardFace state={state} />
          </SwipeCard>

          {ev && (
            <div key={ev.seq} className={`feedback ${ev.correct ? 'ok' : 'bad'}`} aria-live="polite">
              <span className="mark">{ev.correct ? '✓' : '✗'}</span>
              <span className="points">
                {ev.points.map((p, i) => (
                  <span key={i} className={p >= 0 ? 'plus' : 'minus'}>
                    {p >= 0 ? `+${p}` : p}
                  </span>
                ))}
                {ev.roundTimeDelta !== 0 && (
                  <span className={`secs ${ev.roundTimeDelta > 0 ? 'plus' : 'minus'}`}>
                    {ev.roundTimeDelta > 0 ? '+' : ''}
                    {ev.roundTimeDelta} s
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
      </main>

      <footer className="controls">
        <button className="answer no" onClick={() => swipe(false)} aria-disabled={!answerable} aria-label="No">
          ← NO
        </button>
        <div className="small-buttons">
          <button onClick={togglePause} disabled={!inGame}>
            {state.phase === 'paused' ? 'Resume' : 'Pause'}
          </button>
          <button onClick={() => dispatch({ type: 'restart' })}>Restart</button>
        </div>
        <button
          className="answer yes"
          onClick={() => swipe(true)}
          aria-disabled={!answerable}
          aria-label="Yes"
        >
          YES →
        </button>
      </footer>
    </div>
  );
}
