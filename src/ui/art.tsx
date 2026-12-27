// Drawings for every kind of card. Data in, SVG out; colours that repeat come from the CSS variables of the card.

import type { Art, Face, KindId, Lang, Shape } from '../game/cards';
import type { T } from '../i18n';

const INK = '#1a1423';
const CREAM = '#fff6e6';
const INK_COLOURS = { yellow: '#ffd91f', blue: '#2563ff', white: '#ffffff', black: '#1a1423' } as const;

export function CardArt({ art, lang, t }: { art: Art; lang: Lang; t: T }) {
  switch (art.type) {
    case 'lines':
      return <Lines lines={art.lines} />;
    case 'faces':
      return <Faces faces={art.faces} />;
    case 'polygon':
      return (
        <svg viewBox="-1.2 -1.2 2.4 2.4" className="art">
          <polygon points={art.points.map((p) => p.join()).join(' ')} transform="translate(0.05 0.07)" fill={INK} opacity="0.25" />
          <polygon points={art.points.map((p) => p.join()).join(' ')} fill={CREAM} stroke={INK} strokeWidth="0.07" strokeLinejoin="miter" />
        </svg>
      );
    case 'tokens':
      return (
        <svg viewBox="0 0 1 1" className="art">
          {art.tokens.map((k, i) => (
            <g key={i} transform={`translate(${k.x} ${k.y}) rotate(${k.turn}) scale(${art.size})`}>
              <ShapePath shape={k.shape} fill={[CREAM, INK, 'var(--accent)'][k.tint]} />
            </g>
          ))}
        </svg>
      );
    case 'ink':
      return <BigWord text={t(`ink.${art.word}`)} colour={INK_COLOURS[art.ink]} printed={art.ink !== 'black'} />;
    case 'word':
      return <BigWord text={art.words[lang]} colour={INK} />;
    case 'clock':
      return <Clock hour={art.hour} minute={art.minute} />;
    case 'twin':
      return <Twin {...art} />;
    case 'dice':
      return <Dice dice={art.dice} />;
    case 'row':
      return <Stairs numbers={art.numbers} />;
    case 'meta':
      return (
        <svg viewBox="0 0 100 70" className="art art-wide">
          <path d="M4 36Q50 -16 96 36Q50 86 4 36Z" fill={CREAM} stroke={INK} strokeWidth="5" />
          <g className="meta-pupil">
            <circle cx="50" cy="35" r="20" fill="var(--accent)" stroke={INK} strokeWidth="4" />
            <circle cx="50" cy="35" r="9" fill={INK} />
            <circle cx="57" cy="27" r="5" fill={CREAM} />
          </g>
        </svg>
      );
  }
}

/** What the drawing shows, in words, for a screen reader; null when the card is text already. */
export function describeArt(art: Art, t: T): string | null {
  switch (art.type) {
    case 'faces':
      return t(art.faces.every((f) => JSON.stringify(f) === JSON.stringify(art.faces[0])) ? 'art.facesSame' : 'art.facesOdd', { n: art.faces.length });
    case 'polygon':
      return t('art.polygon', { n: art.points.length });
    case 'tokens':
      return [...new Set(art.tokens.map((k) => k.shape))].map((s) => `${t(`shape.${s}`)}: ${art.tokens.filter((k) => k.shape === s).length}`).join(', ');
    case 'ink':
      return t('art.ink', { word: `@ink.${art.word}`, ink: `@ink.${art.ink}` });
    case 'clock':
      return t('art.clock', { t: `${art.hour}:${String(art.minute).padStart(2, '0')}` });
    case 'twin':
      return t(art.mirrored ? 'art.mirrored' : 'art.turned');
    case 'dice':
      return t('art.dice', { list: art.dice.join(', ') });
    default:
      return null;
  }
}

/** Font size in % of the card's width, so the longest line fills the card and never leaves it. */
function fit(text: string, max: number, perLetter = 0.72): string {
  return `${Math.min(max, 82 / (text.length * perLetter))}cqw`;
}

function Lines({ lines }: { lines: string[] }) {
  const longest = lines.reduce((a, b) => (b.length > a.length ? b : a));
  return (
    <div className="art-lines" style={{ fontSize: fit(longest, lines.length === 3 ? 14.5 : 19.5) }} data-testid="lines">
      {lines.map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  );
}

function BigWord({ text, colour, printed = false }: { text: string; colour: string; printed?: boolean }) {
  return (
    <div className={`art-word ${printed ? 'printed' : ''}`} style={{ fontSize: fit(text, 17, 0.86), color: colour }}>
      {text}
    </div>
  );
}

function ShapePath({ shape, fill }: { shape: Shape; fill: string }) {
  const p = { fill, stroke: INK, strokeWidth: 0.1, strokeLinejoin: 'round' as const };
  switch (shape) {
    case 'circle':
      return <circle r="0.46" {...p} />;
    case 'square':
      return <rect x="-0.4" y="-0.4" width="0.8" height="0.8" rx="0.04" {...p} />;
    case 'triangle':
      return <polygon points="0,-0.5 0.48,0.36 -0.48,0.36" {...p} />;
    case 'star':
      return (
        <polygon
          points={Array.from({ length: 10 }, (_, i) => {
            const r = i % 2 ? 0.24 : 0.54;
            const a = (i * Math.PI) / 5 - Math.PI / 2;
            return `${(r * Math.cos(a)).toFixed(3)},${(r * Math.sin(a)).toFixed(3)}`;
          }).join(' ')}
          {...p}
        />
      );
  }
}

const SKINS = ['#ffd23f', '#ff9db0', '#9be37a', '#86cdff', '#ffb066'];

function FaceDrawing({ f }: { f: Face }) {
  const line = { fill: 'none', stroke: INK, strokeWidth: 5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <>
      {f.extra === 3 && <path d="M38 10Q44 -6 50 8Q56 -8 63 9" {...line} />}
      <circle cx="50" cy="50" r="42" fill={SKINS[f.skin]} stroke={INK} strokeWidth="5" />
      {f.extra === 1 && (
        <g fill="#ff5d5d" opacity="0.65">
          <circle cx="20" cy="58" r="8" />
          <circle cx="80" cy="58" r="8" />
        </g>
      )}
      {f.extra === 2 && <path d="M24 25L42 30M76 25L58 30" {...line} />}
      {f.eyes === 0 && (
        <g fill={INK}>
          <circle cx="34" cy="43" r="6.5" />
          <circle cx="66" cy="43" r="6.5" />
        </g>
      )}
      {f.eyes === 1 && (
        <g stroke={INK} strokeWidth="4">
          <circle cx="34" cy="43" r="11" fill={CREAM} />
          <circle cx="66" cy="43" r="11" fill={CREAM} />
          <circle cx="36" cy="45" r="3" fill={INK} />
          <circle cx="68" cy="45" r="3" fill={INK} />
        </g>
      )}
      {f.eyes === 2 && <path d="M25 46Q34 32 43 46M57 46Q66 32 75 46" {...line} />}
      {f.eyes === 3 && (
        <>
          <circle cx="34" cy="43" r="6.5" fill={INK} />
          <path d="M57 44H76" {...line} />
        </>
      )}
      {f.eyes === 4 && <path d="M27 36L41 50M41 36L27 50M59 36L73 50M73 36L59 50" {...line} />}
      {f.mouth === 0 && <path d="M32 64Q50 82 68 64" {...line} />}
      {f.mouth === 1 && <path d="M30 62H70Q68 84 50 84Q32 84 30 62Z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />}
      {f.mouth === 2 && <path d="M35 69H65" {...line} />}
      {f.mouth === 3 && <circle cx="50" cy="70" r="8.5" fill={INK} />}
      {f.mouth === 4 && <path d="M33 76Q50 58 67 76" {...line} />}
    </>
  );
}

function Faces({ faces }: { faces: Face[] }) {
  const cols = faces.length === 4 ? 2 : faces.length === 12 ? 4 : 3;
  const rows = faces.length / cols;
  return (
    <svg viewBox={`-6 -10 ${cols * 112} ${rows * 112}`} className={cols === 4 ? 'art art-wide' : 'art'}>
      {faces.map((f, i) => (
        <g key={i} transform={`translate(${(i % cols) * 112} ${Math.floor(i / cols) * 112})`}>
          <FaceDrawing f={f} />
        </g>
      ))}
    </svg>
  );
}

function Clock({ hour, minute }: { hour: number; minute: number }) {
  const hand = (turn: number, length: number, width: number, colour: string) => (
    <line x1="0" y1={length * 0.18} x2="0" y2={-length} stroke={colour} strokeWidth={width} strokeLinecap="round" transform={`rotate(${turn})`} />
  );
  return (
    <svg viewBox="-56 -56 112 112" className="art">
      <circle cy="4" r="50" fill={INK} opacity="0.25" />
      <circle r="50" fill={CREAM} stroke={INK} strokeWidth="6" />
      {Array.from({ length: 12 }, (_, i) =>
        i % 3 ? <line key={i} y1="-42" y2="-36" stroke={INK} strokeWidth="4" strokeLinecap="round" transform={`rotate(${i * 30})`} /> : null,
      )}
      {[12, 3, 6, 9].map((n, i) => (
        <text key={n} x={[0, 35, 0, -35][i]} y={[-35, 0, 35, 0][i]} className="clock-number" textAnchor="middle" dominantBaseline="central">
          {n}
        </text>
      ))}
      {hand((hour % 12) * 30 + minute / 2, 17, 8, INK)}
      {hand(minute * 6, 27, 5, '#e02440')}
      <circle r="4.5" fill={INK} />
    </svg>
  );
}

function Twin({ cells, turnA, turnB, mirrored }: Extract<Art, { type: 'twin' }>) {
  const w = Math.max(...cells.map(([x]) => x)) + 1;
  const h = Math.max(...cells.map(([, y]) => y)) + 1;
  const piece = (fill: string) => (
    <g transform={`translate(${-w / 2} ${-h / 2})`}>
      {cells.map(([x, y]) => (
        <rect key={`${x}${y}`} x={x} y={y} width="1" height="1" fill={fill} stroke={INK} strokeWidth="0.13" />
      ))}
    </g>
  );
  return (
    <svg viewBox="-5 -2.6 10 5.2" className="art art-wide">
      <g transform={`translate(-2.5 0) rotate(${turnA})`}>{piece(CREAM)}</g>
      <line y1="-2" y2="2" stroke={INK} strokeWidth="0.1" strokeDasharray="0.05 0.3" strokeLinecap="round" />
      <g transform={`translate(2.5 0) rotate(${turnB}) scale(${mirrored ? -1 : 1} 1)`}>{piece('var(--accent)')}</g>
    </svg>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
const DICE_PLACES: Record<number, [number, number, number][]> = {
  2: [[-27, -20, -12], [27, 22, 14]],
  3: [[-29, -27, -10], [30, -20, 12], [-2, 31, 5]],
  4: [[-29, -29, -9], [30, -27, 11], [-30, 30, 8], [29, 31, -12]],
};

function Dice({ dice }: { dice: number[] }) {
  return (
    <svg viewBox="-60 -60 120 120" className="art">
      {dice.map((n, i) => {
        const [x, y, turn] = DICE_PLACES[dice.length][i];
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <rect x="-22" y="-18" width="44" height="44" rx="9" fill={INK} opacity="0.3" />
            <rect x="-22" y="-22" width="44" height="44" rx="9" fill={CREAM} stroke={INK} strokeWidth="4" />
            {PIPS[n].map(([px, py], j) => (
              <circle key={j} cx={px * 11} cy={py * 11} r={n === 1 ? 6.5 : 4.6} fill={n === 1 ? '#e02440' : INK} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function Stairs({ numbers }: { numbers: number[] }) {
  return (
    <svg viewBox="0 0 120 112" className="art">
      {numbers.map((n, i) => (
        <g key={i} transform={`translate(${i * 19} ${i * 22})`}>
          <rect x="2" y="2" width="40" height="20" rx="5" fill={i % 2 ? 'var(--accent)' : CREAM} stroke={INK} strokeWidth="3" />
          <text x="22" y="12.8" className="stair-number" textAnchor="middle" dominantBaseline="central">
            {n}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** The small sign of a kind: in the corners of its cards and in the list of new cards. */
export function KindGlyph({ kind }: { kind: KindId }) {
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const d: Record<KindId, string> = {
    sum: 'M12 5V19M5 12H19',
    parity: 'M8 5V19M16 5V19',
    than: 'M7 5L17 12L7 19',
    versus: 'M9 6L3 12L9 18M15 6L21 12L15 18',
    faces: 'M8.5 9V10M15.5 9V10M7.5 14.5Q12 19 16.5 14.5M12 2.5A9.5 9.5 0 1 1 11.9 2.5',
    corners: 'M12 3L21 10L17.5 20.5H6.5L3 10Z',
    count: 'M7 7V7.1M17 7V7.1M12 12V12.1M7 17V17.1M17 17V17.1',
    ink: 'M12 3Q19 12 18 15.5A6.2 6.2 0 0 1 6 15.5Q5 12 12 3Z',
    clock: 'M12 7V12L15.5 14M12 2.5A9.5 9.5 0 1 1 11.9 2.5',
    twin: 'M4 5V19H9M20 5V19H15',
    dice: 'M4 4H20V20H4ZM9 9V9.1M15 15V15.1',
    word: 'M9 6L3 12L9 18M3.5 12H20.5M15 6L21 12L15 18',
    steps: 'M3 6H8V11H13V16H18V21',
    meta: 'M2.5 12Q12 2 21.5 12Q12 22 2.5 12ZM12 11.5V12.5',
  };
  return (
    <svg viewBox="0 0 24 24" className="glyph" aria-hidden>
      <path d={d[kind]} {...s} strokeWidth={kind === 'count' ? 4.5 : 3} />
    </svg>
  );
}
