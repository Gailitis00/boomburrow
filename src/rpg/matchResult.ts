/** Everything the victory and defeat screens show, worked out from the finished battle and its payout. */
import type { Battle } from '../game/battle';
import type { ChestId } from '../data/chestSettings';
import type { Payout } from './rewards';

export interface StarGoal { earned: boolean; label: string }
export interface MatchResult {
  win: boolean;
  coins: number;
  xp: number;
  stars: StarGoal[];
  gems: number;
  materials: Record<string, number>;
  /** a mask lent for some hours, and one that is kept */
  mask: { id: string; hours: number } | null;
  exclusive: string | null;
  /** a chest key that dropped */
  key: ChestId | null;
  /** where the coins came from; adds up to `coins` */
  breakdown: { label: string; coins: number }[];
  /** a line under the rewards, such as why a loss paid nothing */
  note?: string;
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

const REWARD_NOTES: Partial<Record<Payout['reason'], string>> = {
  'too short': 'No reward: the match was too short',
  'effort scaled': 'Smaller reward: last longer and land a hit for the full amount',
  'forfeit 50%': 'Forfeit: at most half of a loss reward',
  'safety net': 'No reward: too many quick losses in a row. Win or play a longer match',
  'daily cap': 'Daily limit of rewarded losses reached: XP only',
};

/** The coins, part by part: base, performance and streak, or what a loss was worth and what the rules took off. */
function breakdown(b: Battle, pay: Payout): MatchResult['breakdown'] {
  const boss = !!b.setup.bossId;
  if (!pay.win) {
    const cut = pay.coins - pay.uncutCoins, base = { label: boss ? 'Boss loss' : 'Base', coins: pay.uncutCoins };
    return cut ? [base, { label: CUTS[pay.reason] ?? 'Reduced', coins: cut }] : [base];
  }
  if (boss) return [{ label: pay.repeat ? 'Boss beaten again today' : 'First win today', coins: pay.baseCoins }];
  return [{ label: 'Base', coins: pay.baseCoins }, { label: 'Performance', coins: pay.performanceCoins }, { label: 'Win streak', coins: pay.streakCoins }];
}
const CUTS: Partial<Record<Payout['reason'], string>> = { 'too short': 'Too short', 'effort scaled': 'Low effort', 'forfeit 50%': 'Forfeit', 'safety net': 'Quick losses', 'daily cap': 'Daily limit' };

export function matchResult(b: Battle, pay: Payout): MatchResult {
  return {
    win: pay.win, coins: pay.coins, xp: pay.xp, stars: starGoals(b), gems: pay.gems, materials: pay.materials,
    mask: pay.mask ? { id: pay.mask, hours: pay.maskHours } : null, exclusive: pay.exclusive ?? null, key: pay.key,
    breakdown: breakdown(b, pay), note: REWARD_NOTES[pay.reason],
  };
}
