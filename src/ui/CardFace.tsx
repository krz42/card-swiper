import { memo } from 'react';
import { CONFIG, dealShown, freshKinds, isUpside, type GameState } from '../game/engine';
import type { KindId, Lang } from '../game/cards';
import { GIFTS, OFFERS, type Deal, type GiftId } from '../game/deals';
import { NUDGES } from '../game/nudges';
import type { T } from '../i18n';
import { CardArt, KindGlyph, describeArt } from './art';
import { DealIcon } from './DealIcon';
import { Sign } from './Sign';

export interface Words {
  t: T;
  lang: Lang;
  num: (n: number) => string;
}

const cheer = (s: GameState, t: T) =>
  t(s.boss ? (s.mistakes === 0 ? 'reward.bossPerfect' : 'reward.boss') : s.mistakes === 0 ? 'reward.perfect' : 'reward.well');

/** What the choice will be like, and why. */
const clearedNote = (s: GameState, t: T) =>
  [
    s.bossHeart && t(s.bossHeart === 'given' ? 'reward.heart' : 'reward.noHeart'),
    s.mistakes === 0 ? t('reward.clean', { n: CONFIG.points.perfect * s.level }) : t('reward.withCurse'),
  ]
    .filter(Boolean)
    .join(' ');

const randomNote = (s: GameState) => (s.mistakes === 0 ? 'reward.randomClean' : 'reward.randomCurse');

/** What the card of the choice asks. A gift that comes with a curse is a deal, and is called so. */
function askOf(s: GameState): string {
  const deal = s.mistakes === 0 ? '' : 'Deal';
  switch (s.step) {
    case 'cleared':
      return `reward.ready${deal}`;
    case 'skip':
      return `reward.skip${deal}`;
    case 'offer':
      return 'reward.take';
    case 'random':
      return `reward.random${deal}`;
    case 'found':
      return s.waiting ? 'reward.waiting' : `reward.go${deal}`;
  }
}

/** Mirra and the curse that swaps the sides undo each other. */
export const bossRule = (s: GameState) => `boss.${s.boss}.${s.boss === 'mirra' && s.curses.includes('mirror') ? 'undone' : 'rule'}`;

/** What a gift does; the armour counts the mistakes it still takes, the tip its points. */
export const giftDoes = (id: GiftId, t: T, level: number, armourLeft: number = CONFIG.armour) =>
  t(`gift.${id}.does`, { n: armourLeft, p: CONFIG.points.tip * level });

const dealSpoken = ({ gift, curse }: Deal, t: T, level: number) =>
  `${t(`gift.${gift}`)}. ${giftDoes(gift, t, level)}` + (curse ? ` ${t('reward.but')} ${t(`curse.${curse}`)}. ${t(`curse.${curse}.does`)}` : '');

/** The card on the table in words, read aloud when it changes. */
export function spoken(s: GameState, { t, lang }: Words): string {
  const nudge = s.nudge === null ? null : t(`nudge.${NUDGES[s.nudge].id}`);
  switch (s.phase) {
    case 'start':
      return nudge ?? t('start.ask');
    case 'over':
      return nudge ?? `${t('over.title')}. ${s.score}. ${t('over.ask')}`;
    case 'ready':
      return `${t('ready.level', { n: s.level })}. ${s.boss ? `${t(`boss.${s.boss}`)}: ${t(bossRule(s))}` : ''} ${t('ready.ask')}`;
    case 'reward': {
      const deal = dealShown(s);
      if (deal) return `${dealSpoken(deal, t, s.level)} ${t(askOf(s))}`;
      if (s.step === 'skip') return t(askOf(s));
      return s.step === 'random' ? `${t(askOf(s))} ${t(randomNote(s))}` : `${cheer(s, t)} ${clearedNote(s, t)} ${t(askOf(s))}`;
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
    case 'reward': {
      const deal = dealShown(s);
      return deal ? `c-deal c-weight-${GIFTS[deal.gift].weight}` : `c-${s.step} ${s.mistakes === 0 ? 'is-clean' : ''}`;
    }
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

/** A question may begin with a word that is written small elsewhere ("circles"). */
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The gift with its picture; under it the curse that comes along. */
function DealFace({ state: s, deal: { gift, curse }, t }: { state: GameState; deal: Deal; t: T }) {
  return (
    <div className={`panel face-deal ${curse ? 'has-curse' : ''}`} data-testid="deal" data-gift={gift} data-curse={curse ?? ''}>
      <div className="art-box">
        <span className="rays" />
        <DealIcon id={gift} />
        <span className="foil" />
        <span className="tag">{s.step === 'found' ? t(curse ? 'reward.foundDeal' : 'reward.found') : `${s.offerIndex + 1} / ${OFFERS}`}</span>
      </div>
      <div className="band">
        <h2>{t(`gift.${gift}`)}</h2>
        <p>{giftDoes(gift, t, s.level)}</p>
      </div>
      {curse && (
        <div className="curse">
          <span className="but">{t('reward.but')}</span>
          <DealIcon id={curse} />
          <div>
            <h3>{t(`curse.${curse}`)}</h3>
            <p>{t(`curse.${curse}.does`)}</p>
          </div>
        </div>
      )}
      <p className="prompt foot" data-testid="question">
        {t(askOf(s))}
      </p>
    </div>
  );
}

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
              <span className="tag">{t('hud.boss')}</span>
            </div>
            <div className="band">
              <h2>{t(`boss.${s.boss}`)}</h2>
              <p>{t(bossRule(s))}</p>
              {ask}
            </div>
          </div>
        );
      return (
        <div className="panel face-ready">
          <div className="art-box">
            <h2>{t('ready.level', { n: s.level })}</h2>
            <p>{t('ready.new')}</p>
            <Kinds kinds={freshKinds(s)} t={t} />
          </div>
          <div className="band">{ask}</div>
        </div>
      );
    }

    case 'reward': {
      const deal = dealShown(s);
      if (deal) return <DealFace state={s} deal={deal} t={t} />;
      if (s.step === 'skip')
        return (
          <div className="panel face-start">
            <div className="ask-big" data-testid="question">
              {t(askOf(s))}
            </div>
          </div>
        );
      const clean = s.mistakes === 0;
      if (s.step === 'random')
        return (
          <div className="panel face-deal">
            <div className="art-box">
              <span className="rays" />
              <DealIcon id="unseen" />
            </div>
            <div className="band">
              <p>{t(randomNote(s))}</p>
              <p className="prompt" data-testid="question">
                {t(askOf(s))}
              </p>
            </div>
          </div>
        );
      return (
        <div className="panel face-cleared">
          <div className="art-box">
            <span className="rays" />
            {s.boss ? <Sign id={s.boss} /> : <b className="number">{s.level}</b>}
            {clean && <span className="foil" />}
          </div>
          <div className="band">
            <h2>{cheer(s, t)}</h2>
            <p>{clearedNote(s, t)}</p>
            <p className="prompt" data-testid="question">
              {t(askOf(s))}
            </p>
          </div>
        </div>
      );
    }

    case 'playing': {
      const card = s.card!;
      const isNew = !hidden && s.boss === null && s.level > 1 && s.firstOfKind;
      return (
        <div className={`panel face-question ${hidden ? 'is-hidden' : ''} ${isUpside(s) ? 'is-upside' : ''}`}>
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
