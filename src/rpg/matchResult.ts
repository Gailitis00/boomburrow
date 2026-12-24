/** Everything the victory and defeat screens show, worked out from the finished battle and its payout. */
import type { Battle } from '../game/battle';
import type { BonusCard, Payout } from './rewards';

export interface StarGoal { earned: boolean; label: string }
export interface MatchResult {
  win: boolean;
  coins: number;
  xp: number;
  stars: StarGoal[];
  cards: BonusCard[];
  gems: number;
  materials: Record<string, number>;
  /** a mask lent for some hours, and one that is kept */
  mask: { id: string; hours: number } | null;
  exclusive: string | null;
}

/** Second star: the team lost at most this share of its health. */
export const LITTLE_DAMAGE = 0.35;
/** Third star without a trick shot: one shot took this share of the toughest enemy's health, or this much. */
export const BIG_SHOT = { share: 0.45, damage: 250 };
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

export function matchResult(b: Battle, pay: Payout): MatchResult {
  return {
    win: pay.win, coins: pay.coins, xp: pay.xp, stars: starGoals(b), cards: pay.cards, gems: pay.gems, materials: pay.materials,
    mask: pay.mask ? { id: pay.mask, hours: pay.maskHours } : null, exclusive: pay.exclusive ?? null,
  };
}
