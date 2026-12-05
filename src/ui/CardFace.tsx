import type { GameState } from '../game/engine';

export function CardFace({ state }: { state: GameState }) {
  switch (state.phase) {
    case 'start':
      return (
        <div className="face face-start">
          <h1>Card Swiper</h1>
          <p className="rules">
            Answer each card before the clock runs out.
            <br />
            <b>Yes</b> → swipe right · <b>No</b> ← swipe left
          </p>
          <p className="rules small">Streaks add time. Reach 30 s and answer once more to win.</p>
          <p className="cta">Swipe right to start</p>
        </div>
      );
    case 'paused':
      return (
        <div className="face face-paused">
          <h2>Paused</h2>
          <p className="rules small">You get a new card when you resume.</p>
        </div>
      );
    case 'over': {
      const win = state.endReason === 'win';
      return (
        <div className={`face face-over ${win ? 'is-win' : 'is-timeout'}`}>
          <h2>{win ? 'You won!' : 'Time’s up'}</h2>
          <div className="final-score" data-testid="final-score">
            {state.score}
          </div>
          <p className="rules small">
            {win ? `including ${state.winBonus} win bonus` : `${state.correctTotal} right · ${state.wrongTotal} wrong`}
          </p>
          <p className="rules">{state.newBest ? 'New best score!' : `Best: ${state.best}`}</p>
          <p className="cta">Swipe right to play again</p>
        </div>
      );
    }
    case 'playing':
      return (
        <div className="face face-question">
          <div className="statement" data-testid="statement">
            {state.card.statement}
          </div>
          <div className="prompt" data-testid="prompt">
            {state.card.prompt}
          </div>
        </div>
      );
  }
}
