// The one behind the deck: the dealer, or the boss of the level. The eyes follow the card (--look, −1 to 1, set by SwipeCard).

import { memo, type ReactNode } from 'react';
import type { BossId } from '../game/bosses';

export type HostId = 'dealer' | BossId;
export type Mood = 'calm' | 'glad' | 'smug' | 'nervous';

const INK = '#1a1423';
const CREAM = '#fff6e6';
const stroke = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function Eye({ x, y, r = 14, iris = INK, children }: { x: number; y: number; r?: number; iris?: string; children?: ReactNode }) {
  return (
    <g className="eye" style={{ transformOrigin: `${x}px ${y}px` }}>
      <circle cx={x} cy={y} r={r} fill={CREAM} {...stroke} strokeWidth={4} />
      <g className="pupil">
        {children ?? (
          <>
            <circle cx={x} cy={y + 2} r={r * 0.52} fill={iris} />
            <circle cx={x + r * 0.2} cy={y - r * 0.1} r={r * 0.18} fill={CREAM} />
          </>
        )}
      </g>
    </g>
  );
}

const PORTRAITS: Record<HostId, { paw: string; body: ReactNode }> = {
  dealer: {
    paw: '#ff9d4d',
    body: (
      <>
        <path d="M44 150V72Q44 26 100 26Q156 26 156 72V150Z" fill="#ff9d4d" {...stroke} />
        <path d="M56 150V84Q56 62 68 54V150Z" fill="#fff" opacity="0.22" />
        <circle cx="62" cy="92" r="8" fill="#ff5d5d" opacity="0.5" />
        <circle cx="138" cy="92" r="8" fill="#ff5d5d" opacity="0.5" />
        <Eye x={80} y={74} />
        <Eye x={120} y={74} />
        <path className="mouth" d="M88 98Q100 108 112 98" fill="none" {...stroke} strokeWidth={4.5} />
        <path d="M42 54Q44 18 100 18Q156 18 158 54Q100 38 42 54Z" fill="#1fae74" {...stroke} />
        <path d="M30 60Q100 30 170 60Q160 70 146 62Q100 48 54 62Q40 70 30 60Z" fill="#35d07f" {...stroke} />
      </>
    ),
  },
  mirra: {
    paw: '#5cc8ff',
    body: (
      <>
        <path d="M100 14L168 74L150 150H50L32 74Z" fill="#5cc8ff" {...stroke} />
        <path d="M100 14L168 74L150 150H100Z" fill="#ff7fb0" />
        <path d="M100 14L168 74L150 150H50L32 74Z" fill="none" {...stroke} />
        <path d="M100 14V150" {...stroke} strokeWidth={3} strokeDasharray="1 9" />
        <Eye x={76} y={74} iris="#ff3d86" />
        <Eye x={124} y={74} iris="#1f7bff" />
        <path className="mouth" d="M80 102Q90 94 100 102Q110 110 120 102" fill="none" {...stroke} strokeWidth={4.5} />
        <path d="M58 52L84 56M142 52L116 56" {...stroke} />
      </>
    ),
  },
  blink: {
    paw: '#1fc4c9',
    body: (
      <>
        <path d="M64 30L52 8M100 22V2M136 30L148 8" {...stroke} />
        <circle cx="52" cy="8" r="5" fill="#ffd23f" {...stroke} strokeWidth={3.5} />
        <circle cx="100" cy="5" r="5" fill="#ffd23f" {...stroke} strokeWidth={3.5} />
        <circle cx="148" cy="8" r="5" fill="#ffd23f" {...stroke} strokeWidth={3.5} />
        <path d="M38 150V80Q38 20 100 20Q162 20 162 80V150Z" fill="#1fc4c9" {...stroke} />
        <circle cx="100" cy="70" r="36" fill={CREAM} {...stroke} />
        <g className="pupil big">
          <circle cx="100" cy="72" r="19" fill="#ff7a2f" {...stroke} strokeWidth={4} />
          <circle cx="100" cy="72" r="9" fill={INK} />
          <circle cx="107" cy="64" r="5" fill={CREAM} />
        </g>
        <g className="lid">
          <path d="M62 70A38 38 0 0 1 138 70Q100 84 62 70Z" fill="#159499" {...stroke} />
        </g>
      </>
    ),
  },
  ticktock: {
    paw: '#ff5340',
    body: (
      <>
        <g className="bells">
          <path d="M42 48A22 22 0 0 1 80 22Z" fill="#ffd23f" {...stroke} />
          <path d="M158 48A22 22 0 0 0 120 22Z" fill="#ffd23f" {...stroke} />
          <path d="M100 26V8M90 8H110" {...stroke} />
        </g>
        <circle cx="100" cy="86" r="62" fill="#ff5340" {...stroke} />
        <circle cx="100" cy="86" r="49" fill={CREAM} {...stroke} strokeWidth={4} />
        <path d="M100 42V48M60 72L55 70M140 72L145 70" {...stroke} strokeWidth={4} />
        <Eye x={82} y={76} r={12} />
        <Eye x={118} y={76} r={12} />
        <path d="M66 58L92 66M134 58L108 66" {...stroke} />
        <path className="mouth" d="M84 102L92 97L100 102L108 97L116 102" fill="none" {...stroke} strokeWidth={4.5} />
      </>
    ),
  },
  dizzy: {
    paw: '#d3e03a',
    body: (
      <>
        <path d="M100 26C100 4 124 4 122 14C120 22 110 18 112 13" fill="none" {...stroke} />
        <path d="M36 150Q30 96 48 60Q64 24 100 26Q138 24 152 60Q172 96 164 150Z" fill="#d3e03a" {...stroke} />
        {[76, 124].map((x) => (
          <Eye key={x} x={x} y={72} r={18}>
            <path
              className="spiral"
              style={{ transformOrigin: `${x}px 72px` }}
              d={`M${x} 72q4 -4 6 2q0 8 -8 7q-10 -3 -7 -12q6 -10 16 -5q9 8 3 18`}
              fill="none"
              stroke={INK}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </Eye>
        ))}
        <path className="mouth" d="M78 104Q84 96 90 104T102 104T114 104T124 102" fill="none" {...stroke} strokeWidth={4.5} />
      </>
    ),
  },
  fibber: {
    paw: '#ff7fb0',
    body: (
      <>
        <path d="M44 150V80Q44 34 100 34Q156 34 156 80V150Z" fill="#ff7fb0" {...stroke} />
        <path d="M66 44V4H134V44Z" fill={INK} {...stroke} />
        <path d="M66 34H134" stroke="#ffd23f" strokeWidth="8" />
        <path d="M44 46H156" {...stroke} strokeWidth={9} />
        <path d="M50 62Q74 52 100 64Q126 52 150 62Q152 90 126 90Q108 90 100 78Q92 90 74 90Q48 90 50 62Z" fill={INK} />
        <Eye x={77} y={73} r={11} />
        <Eye x={123} y={73} r={11} />
        <path className="nose" d="M94 84Q100 78 106 84L176 98Q184 104 174 108L98 98Q90 92 94 84Z" fill="#ff5d8f" {...stroke} />
        <path className="mouth" d="M78 108Q88 116 104 110" fill="none" {...stroke} strokeWidth={4.5} />
      </>
    ),
  },
  echo: {
    paw: '#8f8cff',
    body: (
      <>
        <g className="echo-far" opacity="0.28">
          <path d="M44 150V84L30 10L74 40Q100 30 126 40L170 10L156 84V150Z" fill="#8f8cff" />
        </g>
        <g className="echo-near" opacity="0.5">
          <path d="M44 150V84L30 10L74 40Q100 30 126 40L170 10L156 84V150Z" fill="#8f8cff" />
        </g>
        <path d="M44 150V84L30 10L74 40Q100 30 126 40L170 10L156 84V150Z" fill="#8f8cff" {...stroke} />
        <path d="M42 26L52 66L66 46ZM158 26L148 66L134 46Z" fill="#ffb3d1" {...stroke} strokeWidth={4} />
        <Eye x={80} y={78} r={15} iris="#ff7a2f" />
        <Eye x={120} y={78} r={15} iris="#ff7a2f" />
        <path d="M94 97L100 102L106 97Z" fill={INK} {...stroke} strokeWidth={3} />
        <path className="mouth" d="M84 108H116L110 117L104 109M96 109L90 117L84 108" fill={CREAM} {...stroke} strokeWidth={3.5} />
      </>
    ),
  },
};

export const Host = memo(function Host({ id, mood }: { id: HostId; mood: Mood }) {
  return (
    <svg viewBox="0 -6 200 126" className={`host host-${id} mood-${mood}`} data-host={id} aria-hidden>
      <g className="host-body">{PORTRAITS[id].body}</g>
    </svg>
  );
});

/** Drawn above the card, so the host holds its edge. */
export const Paws = memo(function Paws({ id }: { id: HostId }) {
  return (
    <svg viewBox="0 0 200 26" className="paws" aria-hidden>
      {[38, 162].map((x) => (
        <g key={x}>
          <path d={`M${x - 17} 8Q${x - 17} 0 ${x} 0Q${x + 17} 0 ${x + 17} 8V15Q${x + 14} 23 ${x + 7} 18Q${x} 25 ${x - 7} 18Q${x - 14} 23 ${x - 17} 15Z`} fill={PORTRAITS[id].paw} {...stroke} strokeWidth={4} />
        </g>
      ))}
    </svg>
  );
});
