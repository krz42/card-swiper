// The signs of the bosses: hard flat shapes lit pink from the left and cyan from the right.

import type { ReactNode } from 'react';
import type { BossId } from '../game/bosses';

const INK = '#170b20';
const BONE = '#f4e9d2';
const YELLOW = '#ffd21f';
/** Dark, middle, light. */
const HOT = ['#6e1145', '#e02a72', '#ff7fae'];
const COLD = ['#0b4560', '#12a3b4', '#6ff0e2'];

const poly = (points: string, fill: string) => <polygon key={points + fill} points={points} fill={fill} stroke={fill} strokeWidth="0.6" />;

/** A square ring as four planes, each with its own light. */
function ring(r: number, w: number, colours: string[]) {
  const a = r - w;
  return [
    poly(`${-r},${-r} ${r},${-r} ${a},${-a} ${-a},${-a}`, colours[0]),
    poly(`${r},${-r} ${r},${r} ${a},${a} ${a},${-a}`, colours[1]),
    poly(`${r},${r} ${-r},${r} ${-a},${a} ${a},${a}`, colours[2]),
    poly(`${-r},${r} ${-r},${-r} ${-a},${-a} ${-a},${a}`, colours[3]),
  ];
}

const card = (x: number, y: number, turn: number, fill: string, dark: string) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <polygon points="-34,-48 34,-48 34,48 -34,48" fill={INK} />
    <polygon points="-29,-43 29,-43 29,43 -29,43" fill={fill} />
    <polygon points="29,-43 29,43 -29,43" fill={dark} />
  </g>
);

const SIGNS: Record<BossId, ReactNode> = {
  // One crystal cut in two; the halves slid past each other.
  mirra: (
    <>
      <g transform="translate(-5 -13)">
        {poly('-4,-78 -58,-8 -4,-2', HOT[1])}
        {poly('-58,-8 -4,78 -4,-2', HOT[0])}
        {poly('-4,-78 -30,-14 -4,-2', HOT[2])}
      </g>
      <g transform="translate(5 13)">
        {poly('4,-78 58,-8 4,-2', COLD[2])}
        {poly('58,-8 4,78 4,-2', COLD[1])}
        {poly('4,78 30,-5 4,-2', COLD[0])}
      </g>
    </>
  ),
  // An eye with a heavy lid.
  blink: (
    <>
      {poly('-92,4 -44,-50 44,-50 92,4 44,54 -44,54', INK)}
      {poly('-80,4 -40,-14 40,-14 80,4 40,44 -40,44', BONE)}
      {poly('0,-14 24,-6 32,14 22,34 0,42 -22,34 -32,14 -24,-6', INK)}
      {poly('0,-14 0,36 -17,29 -25,14 -18,-4', HOT[1])}
      {poly('0,-14 0,36 17,29 25,14 18,-4', COLD[1])}
      {poly('-9,2 9,2 9,24 -9,24', INK)}
      {poly('-92,4 -44,-50 0,-50 0,4 -38,2', HOT[1])}
      {poly('92,4 44,-50 0,-50 0,4 38,2', COLD[1])}
      {poly('-92,4 -38,2 0,4 0,-10 -44,-14', HOT[0])}
      {poly('92,4 38,2 0,4 0,-10 44,-14', COLD[0])}
    </>
  ),
  // A stop-sign clock, a minute to midnight.
  ticktock: (
    <>
      {poly('-32,-78 32,-78 78,-32 78,32 32,78 -32,78 -78,32 -78,-32', INK)}
      {poly('0,-66 -27,-66 -66,-27 -66,27 -27,66 0,66', HOT[1])}
      {poly('0,-66 27,-66 66,-27 66,27 27,66 0,66', COLD[1])}
      {poly('0,-46 -19,-46 -46,-19 -46,19 -19,46 19,46 46,19 46,-19 19,-46', BONE)}
      <g transform="rotate(-9)">{poly('-5,8 -5,-42 0,-50 5,-42 5,8', INK)}</g>
      <g transform="rotate(-62)">{poly('-6,8 -6,-28 0,-36 6,-28 6,8', HOT[1])}</g>
      {poly('-9,-9 9,-9 9,9 -9,9', INK)}
    </>
  ),
  // Squares that turn as they shrink.
  dizzy: (
    <g className="sign-spin">
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 13}) scale(${0.8 ** i})`}>
          {ring(62, 13, i % 2 ? [INK, INK, INK, INK] : [HOT[2], COLD[2], COLD[0], HOT[1]])}
        </g>
      ))}
    </g>
  ),
  // Equals, crossed out.
  fibber: (
    <>
      {poly('-70,-38 0,-38 0,-10 -70,-10', HOT[1])}
      {poly('0,-38 70,-38 70,-10 0,-10', COLD[1])}
      {poly('-70,14 0,14 0,42 -70,42', HOT[0])}
      {poly('0,14 70,14 70,42 0,42', COLD[0])}
      {poly('18,-82 58,-72 -18,86 -58,76', INK)}
      {poly('24,-74 47,-68 -24,78 -47,72', YELLOW)}
      {poly('47,-68 -24,78 -35,75 36,-71', BONE)}
    </>
  ),
  // The card before, and the one before that.
  echo: (
    <>
      {card(-38, 14, -16, COLD[2], COLD[1])}
      {card(-4, 2, -3, HOT[2], HOT[1])}
      {card(34, -4, 11, YELLOW, '#ff9a1f')}
    </>
  ),
};

export function Sign({ id }: { id: BossId }) {
  return (
    <svg viewBox="-100 -92 200 184" className="sign" aria-hidden>
      {SIGNS[id]}
    </svg>
  );
}
