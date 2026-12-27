import type { Fact } from '../game/engine';
import type { T } from '../i18n';

/** What stands above the card after an answer: the sentence it began, and what it brought. */
export interface Reply {
  key: number;
  right: boolean;
  fact: Fact | null;
  /** The player's own word; null when the time ran out. */
  said: boolean | null;
  gain: string | null;
}

/** Keeps a sum on one line, and a number with the word before it. */
const whole = (text: string) => text.replace(/ (?=[+−×=<>\d])|(?<=[+−×=<>]) /g, '\u00a0');

function Word({ yes, t, crossed = false }: { yes: boolean; t: T; crossed?: boolean }) {
  const text = t(yes ? 'yes' : 'no');
  return crossed ? <s className={`word ${yes ? 'is-yes' : 'is-no'}`}>{text}</s> : <b className={`word ${yes ? 'is-yes' : 'is-no'}`}>{text},</b>;
}

export function Answer({ reply: { right, fact, said, gain }, t }: { reply: Reply; t: T }) {
  return (
    <div className={`reply ${right ? 'is-right' : 'is-wrong'}`} role="status">
      {fact && (
        <p className="sentence">
          {!right && said !== null && said !== fact.yes && <Word yes={said} t={t} crossed />} {fact.lie && t('b.lie')} <Word yes={fact.yes} t={t} /> {whole(t(fact.because.key, fact.because.params))}
        </p>
      )}
      {gain && <p className="gain">{gain}</p>}
    </div>
  );
}
