/**
 * Online co-op: the same bosses, tougher (see COOP_BOSS in battle.ts), on their own chain.
 * Rewards are much better: 2.5x coins and XP and double gems (REWARDS.coop), guaranteed rare materials, the boss's trophy
 * mask for 48h, and an exclusive co-op mask on the first clear of every third co-op boss.
 */
import type { Profile, Reward } from './types';
import { BOSS_NODES } from './bosses';
import { REWARDS } from './rewardSettings';

export interface CoopNode { id: string; bossId: string; requires?: string; requiredLevel: number; reward: Reward; exclusive?: string }

const RARES = ['crystal', 'ember', 'storm', 'core'];
const EXCLUSIVES: Record<number, string> = { 2: 'coop_twin_goggles', 5: 'coop_bond_plate', 8: 'coop_pact_hood', 11: 'coop_kin_plumes', 14: 'coop_allied_crown' };

export const COOP_NODES: CoopNode[] = BOSS_NODES.map((n, i) => {
  const mats: Record<string, number> = { [RARES[i % RARES.length]]: 2 + Math.floor(i / 3), [RARES[(i + 1) % RARES.length]]: 1 + Math.floor(i / 5) };
  return {
    id: `coop:${n.bossId}`, bossId: n.bossId, requires: i > 0 ? `coop:${BOSS_NODES[i - 1].bossId}` : undefined, requiredLevel: n.requiredLevel,
    reward: { coins: Math.round(n.reward.coins * REWARDS.coop.coins), xp: Math.round(n.reward.xp * REWARDS.coop.xp), gems: Math.round(n.reward.gems * REWARDS.coop.rubies), materials: mats },
    exclusive: EXCLUSIVES[i],
  };
});

export const COOP_TROPHY_HOURS = 48;

export function coopNode(bossId: string): CoopNode | undefined { return COOP_NODES.find((n) => n.bossId === bossId); }

export function coopUnlocked(p: Profile, n: CoopNode): boolean {
  if (p.settings.allBosses) return true;
  if (p.level < n.requiredLevel) return false;
  return !n.requires || (p.progress[n.requires] ?? 0) > 0;
}
