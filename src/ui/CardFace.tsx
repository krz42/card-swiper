import { questionText, type GameState } from '../game/engine';

export function CardFace({ state }: { state: GameState }) {
  switch (state.phase) {
    case 'start':
      return (
        <div className="face face-start">
          <div className="statement" data-testid="question">
            {questionText(state)}
          </div>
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
          <p className="ask" data-testid="question">
            {questionText(state)}
          </p>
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
