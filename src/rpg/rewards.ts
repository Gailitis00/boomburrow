/** Applies the outcome of a battle to the profile: currencies, XP/levels, crate loot, boss trophy mask, progress. */
import type { Profile, Reward } from '../data/types';
import type { Battle } from '../game/battle';
import { arenaReward, BOSS_NODES, BOSSES } from '../data/bosses';
import { gainXp } from './progression';
import { grantTimedMask } from './shop';
import { useBossToken, useCoopToken } from './tokens';
import { COOP_TROPHY_HOURS, coopNode } from '../data/coop';

export interface Payout {
  win: boolean;
  coins: number;
  gems: number;
  xp: number;
  /** materials found in supply crates (only kept on a win) */
  materials: Record<string, number>;
  /** boss trophy mask granted for 24h */
  mask: string | null;
  levelsGained: number;
  firstClear: boolean;
  /** a boss beaten before: half rewards, no gems */
  repeat?: boolean;
  /** co-op exclusive mask won for good */
  exclusive?: string | null;
}

/** Beating a boss again pays this share of coins and XP (and no gems). */
export const REPEAT_FACTOR = 0.5;

export function rewardFor(b: Battle): Reward {
  if (b.setup.coop && b.setup.bossId) {
    const node = coopNode(b.setup.bossId);
    if (node) return node.reward;
  }
  if (b.setup.mode === 'boss' && b.setup.nodeId) {
    const node = BOSS_NODES.find((n) => n.id === b.setup.nodeId);
    if (node) return node.reward;
  }
  const bots = Math.max(1, b.chars.filter((c) => c.team === 'enemy' && !c.ai?.bossId).length);
  return arenaReward(b.setup.difficulty, bots);
}

export function settleBattle(p: Profile, b: Battle, now = Date.now()): Payout {
  const win = b.result === 'win';
  const r = rewardFor(b);
  const out: Payout = {
    win, coins: win ? r.coins : 0, gems: win ? r.gems : 0, xp: win ? r.xp : 0,
    materials: win ? { ...b.loot } : {}, mask: null, levelsGained: 0, firstClear: false,
  };
  const coop = !!b.setup.coop && !!b.setup.bossId;
  // a boss you have already beaten pays half and no gems (its mask is still yours for the day)
  const nodeKey = coop ? coopNode(b.setup.bossId!)?.id : b.setup.mode === 'boss' ? b.setup.nodeId : undefined;
  const repeat = !!nodeKey && (p.progress[nodeKey] ?? 0) > 0;
  if (win && repeat) { out.coins = Math.round(out.coins * REPEAT_FACTOR); out.xp = Math.round(out.xp * REPEAT_FACTOR); out.gems = 0; }
  out.repeat = repeat;
  // co-op wins pay guaranteed rare materials on top of what the crates gave
  if (win && coop) for (const [m, n] of Object.entries(r.materials)) { const k = repeat ? Math.floor(n * REPEAT_FACTOR) : n; if (k) out.materials[m] = (out.materials[m] ?? 0) + k; }
  if (win) out.coins += Math.round(b.stats.damageDealt * 0.08 * (repeat ? REPEAT_FACTOR : 1));
  p.coins += out.coins;
  p.gems += out.gems;
  for (const [m, n] of Object.entries(out.materials)) p.materials[m] = (p.materials[m] ?? 0) + n;
  if (win && coop) {
    const def = BOSSES[b.setup.bossId!];
    const node = coopNode(b.setup.bossId!)!;
    const key = node.id;
    out.firstClear = !p.progress[key];
    p.progress[key] = (p.progress[key] ?? 0) + 1;
    if (def && !(p.inventory[def.maskId] && !p.inventory[def.maskId].expiresAt)) { grantTimedMask(p, def.maskId, COOP_TROPHY_HOURS, now); out.mask = def.maskId; }
    if (out.firstClear && node.exclusive && !p.inventory[node.exclusive]) { p.inventory[node.exclusive] = { itemId: node.exclusive }; out.exclusive = node.exclusive; }
    useCoopToken(p, now); // one co-op boss win a day
  } else if (win && b.setup.mode === 'boss' && b.setup.bossId) {
    const def = BOSSES[b.setup.bossId];
    if (def) { grantTimedMask(p, def.maskId, 24, now); out.mask = def.maskId; }
    useBossToken(p, now); // one boss win a day
  }
  out.levelsGained = gainXp(p, out.xp);
  if (win) p.stats.wins++; else p.stats.losses++;
  p.stats.shots += b.stats.shots;
  p.stats.kills += b.stats.kills;
  p.stats.damage += Math.round(b.stats.damageDealt);
  p.stats.crates += b.stats.crates;
  p.stats.ropes += b.stats.ropes;
  p.stats.bigHits += b.stats.bigHits;
  p.stats.barrelKills += b.stats.barrelKills;
  if (b.stats.bossKilled) p.stats.bossKills++;
  if (win && b.stats.damageTaken === 0) p.stats.flawless++;
  if (win && b.setup.nodeId && !coop) {
    out.firstClear = !p.progress[b.setup.nodeId];
    p.progress[b.setup.nodeId] = (p.progress[b.setup.nodeId] ?? 0) + 1;
  }
  return out;
}
