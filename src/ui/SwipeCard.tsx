import { useEffect, useRef, type ReactNode } from 'react';
import type { Side } from '../game/engine';

/** Distance in px after which a released card counts as a swipe. */
const THRESHOLD = 80;
/** A fast flick counts too: px per ms, with at least this many px moved. */
const FLICK_SPEED = 0.45;
const FLICK_MIN = 28;

interface Props {
  children: ReactNode;
  /** Returns false when the answer was not taken; the card then springs back. */
  onSwipe: (side: Side, x: number, y: number) => boolean;
  /** −1 (left) to 1 (right) while the card is dragged, 0 when it is let go. */
  onLean: (lean: number) => void;
  canSwipeUp: boolean;
  /** Stamps for the two sides and for up. */
  stamps: { left: ReactNode; right: ReactNode; up: ReactNode };
  className?: string;
}

interface Drag {
  id: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** Recent samples for the release speed. */
  samples: { t: number; x: number; y: number }[];
}

/** Moves with the finger without React in between, so a drag costs no render. */
export function SwipeCard({ children, onSwipe, onLean, canSwipeUp, stamps, className = '' }: Props) {
  const card = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  // A card that leaves the table while it is held (its time ran out) lets go of the lean it caused.
  useEffect(() => () => onLean(0), [onLean]);

  const place = (x: number, y: number) => {
    const el = card.current!;
    const lean = Math.max(-1, Math.min(1, x / THRESHOLD));
    const up = canSwipeUp && y < 0 && -y > Math.abs(x) ? Math.min(1, -y / THRESHOLD) : 0;
    el.style.setProperty('--x', `${x}px`);
    el.style.setProperty('--y', `${y}px`);
    el.style.setProperty('--turn', `${x * 0.055}deg`);
    el.style.setProperty('--tilt', `${lean * 14}deg`);
    el.style.setProperty('--right', String(up ? 0 : Math.max(0, lean)));
    el.style.setProperty('--left', String(up ? 0 : Math.max(0, -lean)));
    el.style.setProperty('--up', String(up));
    onLean(up ? 0 : lean);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: 0, y: 0, samples: [{ t: e.timeStamp, x: 0, y: 0 }] };
    card.current!.classList.add('is-dragging');
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.x = e.clientX - d.startX;
    // Up and down is damped, unless up means something.
    const dy = e.clientY - d.startY;
    d.y = canSwipeUp && dy < 0 ? dy : dy * 0.25;
    d.samples.push({ t: e.timeStamp, x: d.x, y: d.y });
    if (d.samples.length > 6) d.samples.shift();
    place(d.x, d.y);
  };

  const finish = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    card.current?.classList.remove('is-dragging');
    const first = d.samples[0];
    const dt = Math.max(1, e.timeStamp - first.t);
    const passed = (way: number, from: number) => {
      const speed = (way - from) / dt;
      const flick = Math.abs(speed) > FLICK_SPEED && Math.abs(way) > FLICK_MIN && Math.sign(speed) === Math.sign(way);
      return Math.abs(way) > THRESHOLD || flick;
    };
    const up = canSwipeUp && d.y < 0 && -d.y > Math.abs(d.x);
    const far = up ? passed(d.y, first.y) : passed(d.x, first.x);
    const taken = !cancelled && far && onSwipe(up ? 'up' : d.x > 0 ? 'right' : 'left', d.x, d.y);
    if (!taken && card.current) place(0, 0);
  };

  return (
    <div
      ref={card}
      className={`card ${className}`}
      data-testid="card"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finish(e, false)}
      onPointerCancel={(e) => finish(e, true)}
    >
      <div className="card-inner">
        {children}
        <div className="stamp on-right">{stamps.right}</div>
        <div className="stamp on-left">{stamps.left}</div>
        {canSwipeUp && <div className="stamp on-up">{stamps.up}</div>}
      </div>
    </div>
  );
}
