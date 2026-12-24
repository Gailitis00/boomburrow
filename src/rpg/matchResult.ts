/** Everything the victory and defeat screens show, worked out from the finished battle and its payout. */
import type { Profile } from '../data/types';
import type { Battle } from '../game/battle';
import type { Bonus, BonusCard, Payout } from './rewards';
import { ACHIEVEMENTS } from '../data/achievements';
import { TIPS } from '../data/tips';
import { achievementView } from './shop';

export interface StarGoal { earned: boolean; label: string }
export type BadgeId = 'mvp' | 'best' | 'dealt' | 'taken';
export interface Badge { id: BadgeId; label: string; value: string }
/** How close the player was: `share` (0 to 1) fills the bar under the text. */
export interface SoClose { text: string; share: number; /** achievement it is about; otherwise the enemy's health */ achievement?: string }

export interface MatchResult {
  win: boolean;
  /** coins before the bonuses, and with them */
  baseCoins: number;
  coins: number;
  bonuses: Bonus[];
  xp: number;
  /** level and XP before the battle */
  before: { level: number; xp: number };
  stars: StarGoal[];
  badges: Badge[];
  cards: BonusCard[];
  gems: number;
  materials: Record<string, number>;
  /** a mask lent for some hours, and one that is kept */
  mask: { id: string; hours: number } | null;
  exclusive: string | null;
  /** a boss beaten before pays half */
  repeat: boolean;
  soClose: SoClose | null;
  tip: string;
}

/** Second star: the team lost at most this share of its health. */
export const LITTLE_DAMAGE = 0.35;
/** Third star without a trick shot: one shot took this share of the toughest enemy's health, or this much. */
export const BIG_SHOT = { share: 0.45, damage: 250 };
/** The enemy's health is worth a "So close!" below this share. */
const NEARLY = 0.5;

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export function starGoals(b: Battle): StarGoal[] {
  const win = b.result === 'win', s = b.stats;
  const health = (team: string) => b.chars.filter((c) => c.team === team && !c.totem).map((c) => c.stats.maxHp);
  const mine = health('player').reduce((n, v) => n + v, 0), toughest = Math.max(1, ...health('enemy'));
  const tough = win && s.damageTaken <= mine * LITTLE_DAMAGE;
  const trick = win && s.trickShots > 0, big = win && s.bestShot >= Math.min(BIG_SHOT.damage, toughest * BIG_SHOT.share);
  return [
    { earned: win, label: 'Won' },
    { earned: tough, label: tough && !s.damageTaken ? 'Untouched' : 'Little damage' },
    { earned: trick || big, label: big && !trick ? 'Big shot' : 'Trick shot' },
  ];
}

function badges(b: Battle, stars: StarGoal[]): Badge[] {
  const s = b.stats, out: Badge[] = [];
  if (stars.every((q) => q.earned)) out.push({ id: 'mvp', label: 'All 3 stars', value: 'MVP' });
  if (s.bestShot > 0) out.push({ id: 'best', label: 'Best shot', value: fmt(s.bestShot) });
  out.push({ id: 'dealt', label: 'Damage dealt', value: fmt(s.damageDealt) }, { id: 'taken', label: 'Taken', value: fmt(s.damageTaken) });
  return out.slice(0, 3);
}

/** The enemy's last health if it was nearly beaten, otherwise the achievement that is closest to done. */
export function soClose(p: Profile, b: Battle): SoClose | null {
  const foes = b.chars.filter((c) => c.team === 'enemy' && !c.totem), alive = foes.filter((c) => c.alive);
  const left = alive.reduce((n, c) => n + Math.max(1, Math.ceil(c.hp)), 0), max = foes.reduce((n, c) => n + c.stats.maxHp, 0);
  if (alive.length && left / max <= NEARLY) {
    return { text: alive.length > 1 ? `${alive.length} enemies had ${fmt(left)} HP left` : `${b.boss ? alive[0].name : 'Enemy'} had ${fmt(left)} HP left`, share: left / max };
  }
  const next = ACHIEVEMENTS.map((a) => ({ a, v: achievementView(p, a.id) })).filter(({ v }) => !v.done && !v.ready && v.value > 0)
    .sort((x, y) => y.v.value / y.v.goal - x.v.value / x.v.goal)[0];
  return next ? { text: `${next.a.name} ${fmt(next.v.value)} / ${fmt(next.v.goal)}`, share: next.v.value / next.v.goal, achievement: next.a.id } : null;
}

/** Call after settleBattle, so the achievements count this battle. */
export function matchResult(p: Profile, b: Battle, pay: Payout, rand: () => number = Math.random): MatchResult {
  const stars = starGoals(b);
  return {
    win: pay.win, baseCoins: pay.baseCoins, coins: pay.coins, bonuses: pay.bonuses, xp: pay.xp, before: pay.before,
    stars, badges: badges(b, stars), cards: pay.cards, gems: pay.gems, materials: pay.materials,
    mask: pay.mask ? { id: pay.mask, hours: pay.maskHours } : null, exclusive: pay.exclusive ?? null, repeat: !!pay.repeat,
    soClose: pay.win ? null : soClose(p, b), tip: TIPS[Math.floor(rand() * TIPS.length)],
  };
}
