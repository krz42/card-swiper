import { useEffect, useRef, useState } from 'react';
import { canMaybe, inRun, type GameState } from '../game/engine';
import { LANGS } from '../i18n';
import type { Settings } from '../storage';
import { canVibrate } from '../fx/sound';
import { bossRule, giftDoes, type Words } from './CardFace';
import { DealIcon } from './DealIcon';
import { count, type CurseId, type GiftId } from '../game/deals';

interface Props {
  state: GameState;
  words: Words;
  settings: Settings;
  onSettings: (s: Settings) => void;
  onClose: () => void;
  onRestart: () => void;
  /** Open with the question about ending the run. */
  askRestart: boolean;
}

function Choice<V>({ label, value, options, onChange }: { label: string; value: V; options: { id: V; name: string }[]; onChange: (v: V) => void }) {
  return (
    <div className="setting" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="segments">
        {options.map((o) => (
          <button key={o.name} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
            {o.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Held<Id extends GiftId | CurseId>({ title, ids, kind, does, t }: { title: string; ids: Id[]; kind: 'gift' | 'curse'; does: (id: Id) => string; t: Words['t'] }) {
  if (ids.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className="held-list">
        {[...new Set(ids)].map((id) => (
          <li key={id}>
            <span className={`token is-${kind}`}>
              <DealIcon id={id} />
            </span>
            <span>
              <b>
                {t(`${kind}.${id}`)}
                {count(ids, id) > 1 && ` ×${count(ids, id)}`}
              </b>
              <small>{does(id)}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Menu({ state, words: { t, lang }, settings, onSettings, onClose, onRestart, askRestart }: Props) {
  const [asking, setAsking] = useState(askRestart);
  const run = inRun(state);
  const sheet = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => main.current?.focus({ preventScroll: true }), []);

  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const all = [...sheet.current!.querySelectorAll('button')];
    const edge = e.shiftKey ? all[0] : all[all.length - 1];
    if (document.activeElement === edge) {
      e.preventDefault();
      (e.shiftKey ? all[all.length - 1] : all[0]).focus();
    }
  };

  const onOff = [
    { id: true, name: t('settings.on') },
    { id: false, name: t('settings.off') },
  ];
  return (
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={run ? t('pause.title') : t('settings.title')} ref={sheet} onKeyDown={trap}>
        <h2>{run ? t('pause.title') : t('settings.title')}</h2>
        <div className="sheet-body">
          {run && state.boss && (
            <section className="boss-rule">
              <h3>{t(`boss.${state.boss}`)}</h3>
              <p>{t(bossRule(state))}</p>
            </section>
          )}
          {run && state.gifts.length + state.curses.length === 0 && <p className="quiet">{t('pause.none')}</p>}
          {run && <Held title={t('pause.gifts')} ids={state.gifts} kind="gift" does={(id) => giftDoes(id, t, state.level, state.armourLeft)} t={t} />}
          {run && <Held title={t('pause.curses')} ids={state.curses} kind="curse" does={(id) => t(`curse.${id}.does`)} t={t} />}
          <section className="settings">
            <Choice label={t('settings.sound')} value={settings.sound} options={onOff} onChange={(sound) => onSettings({ ...settings, sound })} />
            {canVibrate && (
              <Choice label={t('settings.vibration')} value={settings.vibration} options={onOff} onChange={(vibration) => onSettings({ ...settings, vibration })} />
            )}
            <Choice label={t('settings.language')} value={lang} options={[...LANGS]} onChange={(l) => onSettings({ ...settings, lang: l })} />
          </section>
          <p className="quiet keys">{t('pause.keys')}
            {canMaybe({ ...state, paused: false }) && `, ${t('pause.keyMaybe')}`}</p>
        </div>
        <footer>
          {asking ? (
            <>
              <p>{t('pause.quitAsk', { n: state.level })}</p>
              <div className="sheet-buttons">
                <button className="plain" onClick={onRestart}>
                  {t('pause.quit')}
                </button>
                <button className="strong" ref={main} onClick={onClose}>
                  {t('pause.keep')}
                </button>
              </div>
            </>
          ) : (
            <>
              {run && state.phase === 'playing' && <p className="quiet">{t('pause.note')}</p>}
              <div className="sheet-buttons">
                {run && (
                  <button className="plain" onClick={() => setAsking(true)}>
                    {t('pause.quit')}
                  </button>
                )}
                <button className="strong" ref={main} onClick={onClose}>
                  {run ? t('pause.resume') : t('pause.close')}
                </button>
              </div>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
