import { memo } from 'react';
import { freshKinds, type GameState } from '../game/engine';
import { KINDS, KIND_IDS, type KindId, type Lang } from '../game/cards';
import { PERKS } from '../game/perks';
import { NUDGES } from '../game/nudges';
import type { T } from '../i18n';
import { CardArt, KindGlyph, describeArt } from './art';
import { PerkIcon } from './PerkIcon';
import { Host } from './Host';

export interface Words {
  t: T;
  lang: Lang;
  num: (n: number) => string;
}

/** The card on the table in words, read aloud when it changes. */
export function spoken(s: GameState, { t, lang }: Words): string {
  const nudge = s.nudge === null ? null : t(`nudge.${NUDGES[s.nudge].id}`);
  switch (s.phase) {
    case 'start':
      return nudge ?? t('start.ask');
    case 'over':
      return nudge ?? `${t('over.title')}. ${s.score}. ${t('over.ask')}`;
    case 'ready':
      return `${t('ready.level', { n: s.level })}. ${s.boss ? `${t(`boss.${s.boss}`)}: ${t(`boss.${s.boss}.rule`)}` : ''} ${t('ready.ask')}`;
    case 'reward': {
      const id = s.offers[s.offerIndex];
      return `${t(`perk.${id}`)}. ${t(`perk.${id}.does`)} ${t('reward.take')}`;
    }
    case 'playing': {
      const { art, prompt } = s.card!;
      const shown = art.type === 'lines' ? art.lines.join(' ') : art.type === 'row' ? art.numbers.join(', ') : art.type === 'word' ? art.words[lang] : (describeArt(art, t) ?? '');
      return `${shown}. ${t(prompt.key, prompt.params)}`;
    }
  }
}

interface Props {
  state: GameState;
  words: Words;
  /** Blink has closed the card. */
  hidden: boolean;
}

/** Colour family of the card on the table (styles.css: .c-…). */
export function cardColour(s: GameState): string {
  switch (s.phase) {
    case 'start':
      return 'c-start';
    case 'ready':
      return s.boss ? `c-boss c-boss-${s.boss}` : 'c-ready';
    case 'reward':
      return `c-perk c-${PERKS[s.offers[s.offerIndex]].rarity}`;
    case 'over':
      return 'c-over';
    case 'playing':
      return `c-${s.card!.kind}`;
  }
}

function Kinds({ kinds, t }: { kinds: KindId[]; t: T }) {
  return (
    <ul className="kinds">
      {kinds.map((k) => (
        <li key={k} className={`c-${k}`}>
          <span className="kind-chip">
            <KindGlyph kind={k} />
          </span>
          {t(`kind.${k}`)}
        </li>
      ))}
    </ul>
  );
}

/** The whole deck of a level that brings nothing new. */
function Deck({ kinds }: { kinds: KindId[] }) {
  return (
    <div className="kinds-deck" aria-hidden>
      {kinds.map((k) => (
        <span key={k} className={`kind-chip c-${k}`}>
          <KindGlyph kind={k} />
        </span>
      ))}
    </div>
  );
}

/** A question may begin with a word that is written small elsewhere ("circles"). */
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Face({ state: s, words: { t, lang, num }, hidden }: Props) {
  const nudge = s.nudge === null ? null : t(`nudge.${NUDGES[s.nudge].id}`);
  switch (s.phase) {
    case 'start':
      return (
        <div className="panel face-start">
          <div className={`ask-big ${nudge && nudge.length > 34 ? 'long' : ''}`} data-testid="question">
            {nudge ?? t('start.ask')}
          </div>
        </div>
      );

    case 'over':
      return (
        <div className="panel face-over">
          <h2>{t('over.title')}</h2>
          <div className={`final ${s.newBest ? 'is-best' : ''}`} data-testid="final-score" style={{ fontSize: `${Math.min(17, 86 / (num(s.score).length * 0.78))}cqw` }}>
            {num(s.score)}
          </div>
          <p className="best-line">{s.newBest ? t('over.newBest') : t('over.best', { n: num(s.best.score) })}</p>
          <dl className="stats">
            <div>
              <dd>{s.level}</dd>
              <dt>{t('over.level')}</dt>
            </div>
            <div>
              <dd>{s.rightTotal}</dd>
              <dt>{t('over.right')}</dt>
            </div>
            <div>
              <dd>{s.longestStreak}</dd>
              <dt>{t('over.streak')}</dt>
            </div>
          </dl>
          <p className="prompt" data-testid="question">
            {nudge ?? t('over.ask')}
          </p>
        </div>
      );

    case 'ready': {
      const fresh = freshKinds(s);
      return (
        <div className="panel face-ready">
          <h2>{t('ready.level', { n: s.level })}</h2>
          {s.boss ? (
            <div className="boss-intro">
              <Host id={s.boss} mood="smug" />
              <h3>{t(`boss.${s.boss}`)}</h3>
              <p className="rule">{t(`boss.${s.boss}.rule`)}</p>
            </div>
          ) : (
            <div className="deck-intro">
              <p>{fresh.length > 0 ? t('ready.new') : t('ready.same')}</p>
              {fresh.length > 0 ? <Kinds kinds={fresh} t={t} /> : <Deck kinds={KIND_IDS.filter((k) => KINDS[k].from <= s.level)} />}
            </div>
          )}
          <p className="prompt" data-testid="question">
            {s.waiting ? t('ready.waiting') : s.boss ? t('ready.dare') : t('ready.ask')}
          </p>
        </div>
      );
    }

    case 'reward': {
      const id = s.offers[s.offerIndex];
      return (
        <div className="panel face-perk" data-testid="perk" data-perk={id}>
          <span className="rays" />
          <span className="tag">{t(`rarity.${PERKS[id].rarity}`)}</span>
          <PerkIcon id={id} />
          <h2>{t(`perk.${id}`)}</h2>
          <p className="does">{t(`perk.${id}.does`)}</p>
          <p className="prompt" data-testid="question">
            {t('reward.take')}
          </p>
          <span className="foil" />
        </div>
      );
    }

    case 'playing': {
      const card = s.card!;
      const isNew = !hidden && s.boss === null && s.level > 1 && s.firstOfKind;
      return (
        <div className={`panel face-question ${hidden ? 'is-hidden' : ''}`}>
          <span className="corner top">
            <KindGlyph kind={card.kind} />
          </span>
          <span className="corner bottom">
            <KindGlyph kind={card.kind} />
          </span>
          {isNew && <span className="tag">{t('card.new')}</span>}
          {s.boss === 'echo' && <span className="tag echo">{t(s.previous ? 'card.previous' : 'card.remember')}</span>}
          <div className="art-box">
            <div
              className={`art-hold ${s.boss === 'dizzy' ? 'is-dizzy' : ''}`}
              style={s.boss === 'dizzy' ? { animationDelay: `${-(card.id % 7) * 1.7}s`, animationDirection: card.id % 2 ? 'normal' : 'reverse' } : undefined}
            >
              <CardArt art={card.art} lang={lang} t={t} />
            </div>
            {s.boss === 'blink' && (
              <div className="shutter">
                <span>{t('card.hidden')}</span>
              </div>
            )}
          </div>
          <p className="prompt" data-testid="question">
            {sentence(t(card.prompt.key, card.prompt.params))}
          </p>
        </div>
      );
    }
  }
}

export const CardFace = memo(
  Face,
  (a, b) => a.state.serial === b.state.serial && a.hidden === b.hidden && a.words === b.words,
);
