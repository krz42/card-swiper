const HEART = 'M20 37L3 19V9L10 3H15L20 8L25 3H30L37 9V19Z';

interface Props {
  hearts: number;
  max: number;
  danger: boolean;
  /** Seconds one beat takes. */
  beat: number;
  label: string;
}

export function Hearts({ hearts, max, danger, beat, label }: Props) {
  return (
    <div className="hearts" role="img" aria-label={label} data-testid="hearts" data-hearts={hearts}>
      {Array.from({ length: max }, (_, i) => {
        const full = i < hearts;
        const beating = danger && i === hearts - 1;
        return (
          <svg key={`${i}${full}`} viewBox="0 0 40 40" className={`heart ${full ? 'full' : 'empty'} ${beating ? 'beating' : ''}`} style={beating ? { animationDuration: `${beat}s` } : undefined}>
            <path d={HEART} className="heart-back" />
            {full && (
              <>
                <path d={HEART} className="heart-fill" />
                <path d="M20 37L37 19V9L30 3H25L20 8Z" className="heart-shade" />
                <path d="M8 17V11L12 7H15L11 12V19Z" className="heart-shine" />
              </>
            )}
          </svg>
        );
      })}
    </div>
  );
}
