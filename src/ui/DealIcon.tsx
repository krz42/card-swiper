import type { ReactNode } from 'react';
import type { CurseId, GiftId } from '../game/deals';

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

const ICONS: Record<GiftId | CurseId | 'unseen', ReactNode> = {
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
  mirror: (
    <>
      <ellipse cx="32" cy="27" rx="19" ry="23" {...solid(GOLD)} />
      <ellipse cx="32" cy="27" rx="12.5" ry="16.5" {...solid('#bfe6ff')} />
      <path d="M26 30L36 17M31 35L39 25" stroke={CREAM} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M32 50V60" {...line} strokeWidth={9} />
      <path d="M32 51V59" stroke={GOLD} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  glass: (
    <>
      <path d={HEART} {...solid('#c9efff')} />
      <path d="M32 19L26 29L36 35L30 53" {...line} strokeWidth={3} />
      <path d="M15 24Q16 17 22 16" stroke={CREAM} strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
  rush: (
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
  double: (
    <>
      <path d="M8 22L25 45M25 22L8 45" {...line} strokeWidth={13} />
      <path d="M8 22L25 45M25 22L8 45" {...line} stroke={PINK} strokeWidth={6} />
      <path d="M34 26Q34 10 47 10Q59 10 59 22Q59 31 47 42H60V55H33V44Q47 30 47 24Q47 21 44 26Z" {...solid(GOLD)} />
    </>
  ),
  headStart: (
    <>
      <path d="M32 4L56 26V40L32 18L8 40V26Z" {...solid(GOLD)} />
      <path d="M32 24L56 46V60L32 38L8 60V46Z" {...solid(PINK)} />
    </>
  ),
  cleanse: (
    <>
      <path d="M28 6L35 25L54 32L35 39L28 58L21 39L2 32L21 25Z" {...solid(BLUE)} />
      <path d="M28 6L35 25L54 32H28Z" fill={CREAM} opacity="0.75" />
      <path d="M52 4L55 11L62 14L55 17L52 24L49 17L42 14L49 11Z" {...solid(CREAM)} strokeWidth={3} />
    </>
  ),
  unseen: (
    <>
      <path d="M8 28H56V58H8Z" {...solid(PINK)} />
      <path d="M4 18H60V30H4Z" {...solid(PINK)} />
      <path d="M27 18H37V58H27Z" {...solid(GOLD)} />
      <path d="M32 18L14 14L18 4L30 8L32 18L34 8L46 4L50 14Z" {...solid(GOLD)} />
    </>
  ),
  tax: (
    <>
      <circle cx="30" cy="34" r="24" {...solid(GOLD)} />
      <path d="M36 2L62 2L62 40L50 34L46 24L37 21Z" fill={INK} />
      <path d="M18 36H38" {...line} strokeWidth={7} />
    </>
  ),
  blind: (
    <>
      <circle cx="32" cy="33" r="25" {...solid(CREAM)} />
      <path d="M32 17V33L43 40" {...line} strokeWidth={5} />
      <path d="M6 14L58 52" {...line} strokeWidth={14} />
      <path d="M6 14L58 52" {...line} stroke={RED} strokeWidth={7} />
    </>
  ),
  slowCombo: (
    <>
      <path d="M4 56Q4 47 14 47H44V26L48 20H56L60 28V46Q60 56 50 56Z" {...solid('#b7d97a')} />
      <path d="M49 20L46 9M56 20L60 9" {...line} strokeWidth={3.5} />
      <circle cx="26" cy="32" r="19" {...solid('#ff9a4d')} />
      <path d="M26 32Q26 26 31 28Q37 32 31 39Q22 44 16 36Q13 25 23 20" {...line} strokeWidth={3.5} />
      <path d="M53 28V30" {...line} />
    </>
  ),
  bossTime: (
    <>
      <path d="M6 26V6L19 16L32 3L45 16L58 6V26Z" {...solid(GOLD)} />
      <circle cx="32" cy="41" r="19" {...solid(CREAM)} />
      <path d="M32 30V41L40 46" {...line} strokeWidth={4.5} />
    </>
  ),
  burn: (
    <>
      <path d="M32 2C36 16 54 20 54 42C54 54 44 61 32 61C20 61 10 54 10 42C10 32 18 28 18 16C26 20 27 26 28 30C33 22 34 12 32 2Z" {...solid(RED)} />
      <ellipse cx="32" cy="45" rx="13" ry="12" {...solid(GOLD)} />
      <path d="M27 45H37" {...line} strokeWidth={4.5} />
    </>
  ),
  longDeck: (
    <>
      <path d="M10 44H46V60H10Z" {...solid(BLUE)} />
      <path d="M14 31H50V46H14Z" {...solid(PINK)} />
      <path d="M10 18H46V33H10Z" {...solid(GOLD)} />
      <path d="M16 5H52V20H16Z" {...solid(CREAM)} />
      <path d="M34 8V17M29.5 12.5H38.5" {...line} strokeWidth={3.5} />
    </>
  ),
  upside: (
    <g transform="rotate(180 32 32)">
      <rect x="11" y="5" width="42" height="54" rx="5" {...solid(CREAM)} />
      <path d="M23 24Q23 15 32 15Q41 15 41 23Q41 30 32 32V38" {...line} strokeWidth={6} />
      <path d="M32 47V48" {...line} strokeWidth={6} />
    </g>
  ),
  sprint: (
    <>
      <path d="M12 6V60" {...line} strokeWidth={7} />
      <path d="M14 8H58V40H14Z" {...solid(CREAM)} />
      <path d="M14 8H25V18.6H14ZM36 8H47V18.6H36ZM25 18.6H36V29.3H25ZM47 18.6H58V29.3H47ZM14 29.3H25V40H14ZM36 29.3H47V40H36Z" fill={INK} />
    </>
  ),
  toll: (
    <>
      <path d="M10 4H54V60L45 53L38.5 60L32 53L25.500 60L19 53L10 60Z" {...solid(CREAM)} />
      <path d="M19 17H45M19 27H45" {...line} strokeWidth={3.5} />
      <path d="M22 41H42" {...line} stroke={RED} strokeWidth={6.5} />
    </>
  ),
  noHeal: (
    <>
      <path d={HEART} {...solid('#8a7b94')} />
      <path d="M18 17L46 45M46 17L18 45" {...line} strokeWidth={13} />
      <path d="M18 17L46 45M46 17L18 45" {...line} stroke={RED} strokeWidth={6} />
    </>
  ),
  earlyBoss: (
    <>
      <path d="M12 4H52V60H12Z" {...solid('#6a3dff')} />
      <path d="M12 4L42 11V67L12 60Z" {...solid(RED)} />
      <path d="M34 36V40" {...line} strokeWidth={5} />
      <path d="M52 12V60" {...line} />
    </>
  ),
  heartNow: (
    <>
      <path d="M30 54C6 38 4 24 10 16C16 8 26 10 30 19L24 29L33 35Z" {...solid(RED)} />
      <path d="M36 54C60 38 62 24 56 16C50 8 40 10 36 17L31 28L40 34Z" {...solid('#a30f3a')} />
    </>
  ),
};

export function DealIcon({ id }: { id: GiftId | CurseId | 'unseen' }) {
  return (
    <svg viewBox="0 0 64 64" className="deal-icon" aria-hidden>
      {ICONS[id]}
    </svg>
  );
}
