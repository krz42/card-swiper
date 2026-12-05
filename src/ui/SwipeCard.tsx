import { useRef, useState, type ReactNode } from 'react';

/** Distance in px after which a released card counts as a swipe. */
const THRESHOLD = 90;
/** A fast flick counts too: px per ms, with at least this many px moved. */
const FLICK_SPEED = 0.5;
const FLICK_MIN = 30;

interface Props {
  children: ReactNode;
  onSwipe: (yes: boolean, x: number, y: number) => void;
  allowLeft?: boolean;
  allowRight?: boolean;
  disabled?: boolean;
  className?: string;
  testId?: string;
}

interface Drag {
  id: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** Recent samples for the release speed. */
  samples: { t: number; x: number }[];
}

export function SwipeCard({
  children,
  onSwipe,
  allowLeft = true,
  allowRight = true,
  disabled = false,
  className = '',
  testId,
}: Props) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<Drag | null>(null);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: 0,
      y: 0,
      samples: [{ t: e.timeStamp, x: 0 }],
    };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.x = e.clientX - d.startX;
    // Vertical movement is damped: the card is meant to go sideways.
    d.y = (e.clientY - d.startY) * 0.3;
    d.samples.push({ t: e.timeStamp, x: d.x });
    if (d.samples.length > 6) d.samples.shift();
    setOffset({ x: d.x, y: d.y });
  };

  const finish = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    const first = d.samples[0];
    const dt = Math.max(1, e.timeStamp - first.t);
    const speed = (d.x - first.x) / dt;
    const far = Math.abs(d.x) > THRESHOLD;
    const flick = Math.abs(speed) > FLICK_SPEED && Math.abs(d.x) > FLICK_MIN && Math.sign(speed) === Math.sign(d.x);
    const yes = d.x > 0;
    if (!cancelled && (far || flick) && (yes ? allowRight : allowLeft)) {
      onSwipe(yes, d.x, d.y);
    } else {
      setOffset({ x: 0, y: 0 });
    }
  };

  const lean = Math.max(-1, Math.min(1, offset.x / THRESHOLD));
  return (
    <div
      className={`card ${dragging ? 'is-dragging' : ''} ${className}`}
      data-testid={testId}
      style={{
        transform: `translate(${offset.x}px, ${offset.y}px) rotate(${offset.x * 0.06}deg)`,
        ['--lean-yes' as string]: Math.max(0, lean),
        ['--lean-no' as string]: Math.max(0, -lean),
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finish(e, false)}
      onPointerCancel={(e) => finish(e, true)}
    >
      {allowRight && <div className="stamp stamp-yes">YES</div>}
      {allowLeft && <div className="stamp stamp-no">NO</div>}
      {children}
    </div>
  );
}
