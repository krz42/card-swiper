import { useId } from 'react';

const HEART = 'M50 90C10 62 6 38 16 23C26 9 43 13 50 29C57 13 74 9 84 23C94 38 90 62 50 90Z';

interface Props {
  hearts: number;
  max: number;
  /** What is left of the card's time, 0–1: the last full heart is the clock. Null when nothing is timed. */
  time: number | null;
  danger: boolean;
  /** Seconds one beat takes. */
  beat: number;
  label: string;
}

export function Hearts({ hearts, max, time, danger, beat, label }: Props) {
  const clip = useId();
  return (
    <div className="hearts" role="img" aria-label={label} data-testid="hearts" data-hearts={hearts}>
      {Array.from({ length: max }, (_, i) => {
        const full = i < hearts;
        const active = i === hearts - 1 && time !== null;
        const level = active ? time : 1;
        return (
          <svg
            key={i}
            viewBox="0 0 100 100"
            className={`heart ${full ? 'full' : 'empty'} ${active ? 'active' : ''} ${active && danger ? 'beating' : ''}`}
            style={active && danger ? { animationDuration: `${beat}s` } : undefined}
          >
            <path d={HEART} className="heart-back" />
            {full && (
              <>
                <clipPath id={`${clip}${i}`}>
                  <path d={HEART} />
                </clipPath>
                <g clipPath={`url(#${clip}${i})`}>
                  <rect x="0" y={12 + (1 - level) * 80} width="100" height="100" className="heart-fill" />
                  <path d="M20 40Q22 24 36 23" className="heart-shine" />
                </g>
              </>
            )}
            {!full && <path d="M52 30L42 46L58 56L48 78" className="heart-crack" />}
            <path d={HEART} className="heart-line" />
          </svg>
        );
      })}
    </div>
  );
}
