import { memo } from 'react';
import { freshKinds, type GameState } from '../game/engine';
import { KINDS, KIND_IDS, type KindId, type Lang } from '../game/cards';
import { PERKS } from '../game/perks';
import { NUDGES } from '../game/nudges';
import type { T } from '../i18n';
import { CardArt, KindGlyph, describeArt } from './art';
import { PerkIcon } from './PerkIcon';
import { Sign } from './Sign';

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
      return `${t(`perk.${id}`)}. ${t(`perk.${id}.does`)} ${t(`perk.${id}.but`)} ${t('reward.take')}`;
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
          <div className="art-box">
            <p className="best-line">{s.newBest ? t('over.newBest') : t('over.best', { n: num(s.best.score) })}</p>
            <div className="final" data-testid="final-score" style={{ fontSize: `${Math.min(20, 80 / (num(s.score).length * 0.72))}cqw` }}>
              {num(s.score)}
            </div>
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
          </div>
          <div className="band">
            {!nudge && <p>{t('over.title')}</p>}
            <p className="prompt" data-testid="question">
              {nudge ?? t('over.ask')}
            </p>
          </div>
        </div>
      );

    case 'ready': {
      const fresh = freshKinds(s);
      const ask = (
        <p className="prompt" data-testid="question">
          {s.waiting ? t('ready.waiting') : s.boss ? t('ready.dare') : t('ready.ask')}
        </p>
      );
      if (s.boss)
        return (
          <div className="panel face-boss">
            <div className="art-box">
              <span className="rays" />
              <Sign id={s.boss} />
            </div>
            <div className="band">
              <h2>{t(`boss.${s.boss}`)}</h2>
              <p>{t(`boss.${s.boss}.rule`)}</p>
              {ask}
            </div>
          </div>
        );
      return (
        <div className="panel face-ready">
          <div className="art-box">
            <h2>{t('ready.level', { n: s.level })}</h2>
            <p>{fresh.length > 0 ? t('ready.new') : t('ready.same')}</p>
            {fresh.length > 0 ? <Kinds kinds={fresh} t={t} /> : <Deck kinds={KIND_IDS.filter((k) => KINDS[k].from <= s.level)} />}
          </div>
          <div className="band">{ask}</div>
        </div>
      );
    }

    case 'reward': {
      const id = s.offers[s.offerIndex];
      return (
        <div className="panel face-perk" data-testid="perk" data-perk={id}>
          <div className="art-box">
            <span className="rays" />
            <PerkIcon id={id} />
            <span className="foil" />
            <span className="tag">{t(`rarity.${PERKS[id].rarity}`)}</span>
          </div>
          <div className="band">
            <h2>{t(`perk.${id}`)}</h2>
            <p>{t(`perk.${id}.does`)}</p>
            <p className="but">{t(`perk.${id}.but`)}</p>
            <p className="prompt" data-testid="question">
              {t('reward.take')}
            </p>
          </div>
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
          {isNew && <span className="tag">{t('card.new')}</span>}
          {s.boss === 'echo' && <span className="tag">{t(s.previous ? 'card.previous' : 'card.remember')}</span>}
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
          <div className="band">
            <p className="prompt" data-testid="question">
              {sentence(t(card.prompt.key, card.prompt.params))}
            </p>
          </div>
        </div>
      );
    }
  }
}

export const CardFace = memo(
  Face,
  (a, b) => a.state.serial === b.state.serial && a.hidden === b.hidden && a.words === b.words,
);
