import type { ReactNode } from 'react';
import type { PerkId } from '../game/perks';

const INK = '#170b20';
const CREAM = '#fffaf0';
const RED = '#ff2e5b';
const GOLD = '#ffd21f';
const GREEN = '#12d6a0';
const BLUE = '#19cfe0';
const PINK = '#ff4d97';

const HEART = 'M32 54C8 38 6 24 12 16C18 8 28 10 32 19C36 10 46 8 52 16C58 24 56 38 32 54Z';
const line = { fill: 'none', stroke: INK, strokeWidth: 4, strokeLinecap: 'square' as const, strokeLinejoin: 'miter' as const };
const solid = (fill: string) => ({ fill, stroke: INK, strokeWidth: 3.5, strokeLinejoin: 'miter' as const, strokeLinecap: 'square' as const });

const ICONS: Record<PerkId, ReactNode> = {
  spareHeart: (
    <>
      <path d={HEART} {...solid(RED)} />
      <path d="M32 24V40M24 32H40" {...line} stroke={CREAM} strokeWidth={5} />
    </>
  ),
  armour: (
    <>
      <path d="M32 6L54 13V31Q54 49 32 58Q10 49 10 31V13Z" {...solid(BLUE)} />
      <path d="M32 6V58Q10 49 10 31V13Z" fill={CREAM} opacity="0.45" />
      <path d="M22 32L30 40L43 24" {...line} strokeWidth={5.5} />
    </>
  ),
  phoenix: (
    <>
      <path d="M32 4C38 16 54 22 52 40C51 52 42 59 32 59C22 59 13 52 12 40C11 30 19 27 20 17C27 21 27 27 28 30C33 24 34 14 32 4Z" {...solid('#ff7a2f')} />
      <path d="M32 52C20 44 22 36 26 34C30 32 32 38 32 38C32 38 34 32 38 34C42 36 44 44 32 52Z" fill={GOLD} stroke={INK} strokeWidth="3" />
    </>
  ),
  slowSand: (
    <>
      <path d="M16 8H48M16 56H48" {...line} strokeWidth={6} />
      <path d="M19 9H45Q45 24 34 32Q45 40 45 55H19Q19 40 30 32Q19 24 19 9Z" {...solid(CREAM)} />
      <path d="M23 20H41Q38 27 32 31Q26 27 23 20ZM22 54Q23 44 32 42Q41 44 42 54Z" fill={GOLD} />
      <path d="M32 32V42" stroke={GOLD} strokeWidth="3" />
    </>
  ),
  medic: (
    <>
      <rect x="8" y="18" width="48" height="36" rx="7" {...solid(CREAM)} />
      <path d="M23 18V11H41V18" {...line} />
      <path d="M32 26V46M22 36H42" stroke={RED} strokeWidth="8" />
    </>
  ),
  maybe: (
    <>
      <path d="M32 5L54 28H42V40H22V28H10Z" {...solid(GOLD)} />
      <circle cx="32" cy="54" r="5" {...solid(GOLD)} />
    </>
  ),
  tell: (
    <>
      <g transform="rotate(14 32 34)">
        <rect x="16" y="9" width="32" height="46" rx="6" {...solid(CREAM)} />
        <path d="M25 27Q28 23 31 27M35 27Q38 23 41 27M26 38Q32 44 40 36" {...line} strokeWidth={3} />
      </g>
      <path d="M7 24V40M57 8L62 14" {...line} />
    </>
  ),
  hotStreak: (
    <>
      <path d="M10 48L22 34L32 42L52 16" {...line} strokeWidth={11} />
      <path d="M10 48L22 34L32 42L52 16" fill="none" stroke="#ff7a2f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M37 11L56 9L55 29Z" {...solid('#ff7a2f')} />
    </>
  ),
  softLanding: (
    <>
      <path d="M6 30Q8 7 32 7Q56 7 58 30Q50 23 45 30Q39 23 32 30Q25 23 19 30Q14 23 6 30Z" {...solid(PINK)} />
      <path d="M7 30L28 49M57 30L36 49M32 30V46" {...line} strokeWidth={3} />
      <rect x="23" y="45" width="18" height="14" rx="4" {...solid(CREAM)} />
    </>
  ),
  quickDraw: <path d="M37 4L12 36H28L24 60L52 25H35Z" {...solid(GOLD)} />,
  mathDegree: (
    <>
      <path d="M16 30V44Q32 56 48 44V30" {...solid(BLUE)} />
      <path d="M32 12L60 26L32 40L4 26Z" {...solid(INK)} />
      <path d="M32 26L53 30V46" {...line} stroke={GOLD} strokeWidth={3.5} />
      <circle cx="53" cy="48" r="4" fill={GOLD} />
    </>
  ),
  sharpEye: (
    <>
      <path d="M4 33Q32 2 60 33Q32 64 4 33Z" {...solid(CREAM)} />
      <circle cx="32" cy="33" r="13" {...solid(GREEN)} />
      <circle cx="32" cy="33" r="5.5" fill={INK} />
      <circle cx="37" cy="28" r="3.2" fill={CREAM} />
    </>
  ),
  trickster: (
    <>
      <path d="M10 44C2 30 4 16 12 12C16 22 22 24 24 26C26 18 28 10 32 5C36 10 38 18 40 26C42 24 48 22 52 12C60 16 62 30 54 44Z" {...solid(PINK)} />
      <path d="M32 5C36 10 38 18 40 26C42 24 48 22 52 12C60 16 62 30 54 44H32Z" fill={BLUE} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M10 44H54V53Q32 60 10 53Z" {...solid(GOLD)} />
      <circle cx="12" cy="11" r="4.5" {...solid(GOLD)} />
      <circle cx="32" cy="5.5" r="4.5" {...solid(GOLD)} />
      <circle cx="52" cy="11" r="4.5" {...solid(GOLD)} />
    </>
  ),
  optimist: (
    <>
      <path d="M32 3V10M32 54V61M3 32H10M54 32H61M12 12L17 17M47 47L52 52M52 12L47 17M17 47L12 52" {...line} strokeWidth={5} />
      <circle cx="32" cy="32" r="18" {...solid(GOLD)} />
      <path d="M25 28V29M39 28V29M23 36Q32 45 41 36" {...line} />
    </>
  ),
  pessimist: (
    <>
      <path d="M18 36A11 11 0 0 1 16 15A16 16 0 0 1 46 14A12 12 0 0 1 48 36Z" {...solid('#b9c6de')} />
      <path d="M25 21V22M38 21V22M25 30Q32 24 39 30" {...line} strokeWidth={3.5} />
      <path d="M20 44L16 56M33 44L29 56M46 44L42 56" {...line} stroke={BLUE} strokeWidth={5} />
    </>
  ),
  cliffhanger: (
    <>
      <path d="M4 60V20H30L26 30L32 38L25 48L29 60Z" {...solid('#b98a5a')} />
      <path d="M4 20H31" stroke={GREEN} strokeWidth="7" strokeLinecap="round" />
      <path d="M46 57C34 49 33 41 36 37C39 33 44 34 46 39C48 34 53 33 56 37C59 41 58 49 46 57Z" {...solid(RED)} />
      <path d="M31 20Q44 20 46 36" {...line} strokeWidth={3} />
    </>
  ),
  bossHunter: (
    <>
      <path d="M8 22L20 30L32 10L44 30L56 22L51 50H13Z" {...solid(GOLD)} />
      <path d="M13 50H51V57H13Z" {...solid(RED)} />
      <circle cx="32" cy="40" r="5" {...solid(BLUE)} strokeWidth={3} />
    </>
  ),
  shortDeck: (
    <>
      <rect x="9" y="12" width="28" height="38" rx="5" transform="rotate(-12 23 31)" {...solid(BLUE)} />
      <rect x="24" y="16" width="28" height="38" rx="5" transform="rotate(10 38 35)" {...solid(CREAM)} />
      <path d="M32 36H46" stroke={RED} strokeWidth="7" strokeLinecap="round" transform="rotate(10 38 35)" />
    </>
  ),
  mirrorPact: (
    <>
      <ellipse cx="32" cy="27" rx="19" ry="23" {...solid(GOLD)} />
      <ellipse cx="32" cy="27" rx="12.5" ry="16.5" {...solid('#bfe6ff')} />
      <path d="M26 30L36 17M31 35L39 25" stroke={CREAM} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M32 50V60" {...line} strokeWidth={9} />
      <path d="M32 51V59" stroke={GOLD} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  glassPact: (
    <>
      <path d={HEART} {...solid('#c9efff')} />
      <path d="M32 19L26 29L36 35L30 53" {...line} strokeWidth={3} />
      <path d="M15 24Q16 17 22 16" stroke={CREAM} strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
  rushPact: (
    <>
      <path d="M26 5H38M32 5V13" {...line} strokeWidth={6} />
      <circle cx="32" cy="36" r="22" {...solid(CREAM)} />
      <path d="M32 36V14A22 22 0 0 1 54 36Z" fill={RED} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M3 28H12M1 38H9M4 48H13" {...line} />
    </>
  ),
  snack: (
    <>
      <path d="M10 28Q10 10 32 10Q54 10 54 28Z" {...solid('#ffb066')} />
      <path d="M8 34Q14 28 20 34T32 34T44 34T56 34" {...line} stroke={GREEN} strokeWidth={6} />
      <rect x="9" y="37" width="46" height="7" rx="3" fill="#8a4b2a" stroke={INK} strokeWidth="3" />
      <path d="M10 46H54Q54 57 44 57H20Q10 57 10 46Z" {...solid('#ffb066')} />
      <path d="M22 19V20M32 16V17M42 20V21" {...line} stroke={CREAM} />
    </>
  ),
  tip: (
    <>
      <ellipse cx="32" cy="48" rx="20" ry="8" {...solid(GOLD)} />
      <ellipse cx="32" cy="38" rx="20" ry="8" {...solid(GOLD)} />
      <ellipse cx="32" cy="28" rx="20" ry="8" {...solid(GOLD)} />
      <ellipse cx="32" cy="17" rx="20" ry="8" {...solid('#ffdf80')} />
      <path d="M26 17H38" {...line} strokeWidth={3.5} />
    </>
  ),
};

export function PerkIcon({ id }: { id: PerkId }) {
  return (
    <svg viewBox="0 0 64 64" className="perk-icon" aria-hidden>
      {ICONS[id]}
    </svg>
  );
}
