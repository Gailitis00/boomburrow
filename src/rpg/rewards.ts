/** Applies the outcome of a battle to the profile: currencies, XP/levels, crate loot, boss trophy mask, progress. */
import type { Profile, Reward } from '../data/types';
import type { Battle } from '../game/battle';
import { arenaReward, BOSS_NODES, BOSSES } from '../data/bosses';
import { REWARDS } from '../data/rewardSettings';
import { gainXp } from './progression';
import { grantTimedMask } from './shop';
import { clockOffset } from '../core/serverClock';
import { dayKey, useCoopToken } from './tokens';
import type { ChestId } from '../data/chestSettings';
import { rollKey } from './chests';
import { COOP_TROPHY_HOURS, coopNode } from '../data/coop';

export interface Payout {
  win: boolean;
  /** everything earned: baseCoins + performanceCoins + streakCoins */
  coins: number;
  baseCoins: number;
  /** bonuses of a bot match won */
  performanceCoins: number;
  streakCoins: number;
  /** what a loss would have paid before the loss rules cut it (the same as baseCoins when they didn't, and for a win) */
  uncutCoins: number;
  gems: number;
  xp: number;
  /** materials found in supply crates (only kept on a win) */
  materials: Record<string, number>;
  /** boss trophy mask, and for how long */
  mask: string | null;
  maskHours: number;
  levelsGained: number;
  firstClear: boolean;
  /** a boss already beaten today: everything is multiplied by REWARDS.bosses.repeatShare */
  repeat: boolean;
  /** co-op exclusive mask won for good */
  exclusive?: string | null;
  /** a chest key that dropped */
  key: ChestId | null;
  /** the player gave up */
  forfeit?: boolean;
  /** which rule decided the payout */
  reason: RewardReason;
}

export type RewardReason = 'normal' | 'boss repeat' | 'too short' | 'effort scaled' | 'forfeit 50%' | 'safety net' | 'daily cap';

/** Was this boss (solo or co-op node) already beaten today? */
export const bossWonToday = (p: Profile, nodeId: string, now = Date.now()): boolean => p.bossDay?.day === dayKey(now) && p.bossDay.won.includes(nodeId);

/** What beating a boss again on the same day pays. */
export function repeatReward(r: Reward): Reward {
  const k = REWARDS.bosses.repeatShare, materials: Record<string, number> = {};
  for (const [m, n] of Object.entries(r.materials)) { const left = Math.floor(n * k); if (left) materials[m] = left; }
  return { ...r, coins: Math.round(r.coins * k), xp: Math.round(r.xp * k), gems: Math.floor(r.gems * k), materials };
}
export const REPEAT_NOTE = `Beaten today: ${Math.round(REWARDS.bosses.repeatShare * 100)}% of the reward until tomorrow. The mask is the same.`;

/** Turns the player on this screen has had. */
const ownTurns = (b: Battle): number => b.turnsBy[b.localHeroId] ?? 0;

/** The performance bonus of a won bot match, as a share of the win coins (0 to REWARDS.performance.max). */
export function performanceShare(b: Battle): number {
  const R = REWARDS.performance, bots = b.chars.filter((c) => c.team === 'enemy'), turns = Math.max(1, ownTurns(b));
  const health = bots.reduce((n, c) => n + c.stats.maxHp, 0) / Math.max(1, bots.length);
  const damage = Math.min(1, b.stats.damageDealt / Math.max(1, health) / turns / R.fullDamagePace);
  const knockouts = Math.min(1, b.stats.kills / turns / R.fullKnockoutPace);
  return R.max * (R.damageWeight * damage + (1 - R.damageWeight) * knockouts);
}

/** The win streak bonus as a share of the win coins, after `before` wins in a row. */
export const streakShare = (before: number): number => Math.min(REWARDS.streak.max, before * REWARDS.streak.step);

/** Applies REWARDS.losses to a loss: scales out.coins and out.xp and says which rule decided. */
function lossRules(p: Profile, b: Battle, out: Payout, now: number): void {
  const R = REWARDS.losses, g = (p.lossGuard ??= { shortRun: 0, day: '', paid: 0 });
  const today = dayKey(now);
  if (g.day !== today) { g.day = today; g.paid = 0; }
  const secs = b.clock, turns = ownTurns(b);
  const safetyOn = g.shortRun >= R.safetyLosses, short = secs < R.safetySeconds;
  // once the safety net is on, giving up late doesn't count as playing a full match
  const stillOn = safetyOn && (short || b.forfeited);
  if (short) g.shortRun++; else if (!stillOn) g.shortRun = 0;
  let share = 1;
  if (b.turnNo < R.minMatchTurns || secs < R.minSeconds) { share = 0; out.reason = 'too short'; }
  else if (stillOn) { share = 0; out.reason = 'safety net'; }
  else {
    share = Math.min(1, turns / R.fullTurns, b.stats.damageDealt < R.fullDamage ? R.noDamageShare : 1);
    if (share < 1) out.reason = 'effort scaled';
    if (b.forfeited) { share = Math.min(share, R.forfeitShare); out.reason = 'forfeit 50%'; }
  }
  out.coins = Math.round(out.coins * share);
  out.xp = Math.round(out.xp * share);
  if (out.coins > 0) {
    if (g.paid >= R.dailyPaidLosses) { out.coins = 0; out.reason = 'daily cap'; } else g.paid++;
  }
}

/** The boss or co-op node this battle was fought for. */
function nodeOf(b: Battle): { id: string; reward: Reward } | undefined {
  const { bossId, nodeId, coop } = b.setup;
  if (!bossId) return undefined;
  return coop ? coopNode(bossId) : BOSS_NODES.find((n) => (nodeId ? n.id === nodeId : n.bossId === bossId));
}

/** Coins, XP, gems and boss materials before the bonuses and the loss rules. */
function baseReward(b: Battle, win: boolean, repeat: boolean): Reward {
  const node = nodeOf(b);
  if (!node) return win ? arenaReward(b.setup.difficulty) : { ...REWARDS.bots[b.setup.difficulty].loss, gems: 0, materials: {} };
  // a loss against a boss already beaten today counts from the smaller reward too, or losing would pay more than winning
  const r = repeat ? repeatReward(node.reward) : node.reward, k = REWARDS.bosses.lossShare;
  return win ? r : { coins: Math.round(r.coins * k), xp: Math.round(r.xp * k), gems: 0, materials: {} };
}

export function settleBattle(p: Profile, b: Battle, now = Date.now(), rnd = Math.random): Payout {
  const win = b.result === 'win', node = nodeOf(b), coop = !!b.setup.coop && !!b.setup.bossId;
  const repeat = !!node && bossWonToday(p, node.id, now);
  const r = baseReward(b, win, repeat);
  const out: Payout = {
    win, coins: r.coins, baseCoins: r.coins, performanceCoins: 0, streakCoins: 0, uncutCoins: r.coins, gems: r.gems, xp: r.xp,
    reason: win && repeat ? 'boss repeat' : 'normal', forfeit: !win && b.forfeited, repeat,
    materials: win ? { ...b.loot } : {}, mask: null, maskHours: b.setup.coop ? COOP_TROPHY_HOURS : 24, levelsGained: 0, firstClear: false, key: null,
  };
  // co-op wins pay guaranteed rare materials on top of what the crates gave
  for (const [m, n] of Object.entries(r.materials)) out.materials[m] = (out.materials[m] ?? 0) + n;
  if (!win) {
    lossRules(p, b, out, now);
    out.baseCoins = out.coins;
    p.streak.wins = 0; // any loss, a forfeit too, ends the streak
  } else {
    if (p.lossGuard) p.lossGuard.shortRun = 0;
    if (node) {
      const today = dayKey(now);
      if (p.bossDay?.day !== today) p.bossDay = { day: today, won: [] };
      if (!repeat) p.bossDay!.won.push(node.id);
    } else {
      // the bonuses are for bot matches only, and boss wins leave the streak as it is
      out.performanceCoins = Math.round(r.coins * performanceShare(b));
      out.streakCoins = Math.round(r.coins * streakShare(p.streak.wins));
      out.coins += out.performanceCoins + out.streakCoins;
      p.streak.wins++;
    }
  }
  if (win) {
    const { difficulty } = b.setup, bossNo = BOSS_NODES.findIndex((n) => n.id === node?.id) + 1;
    out.key = rollKey(p, coop ? { coop: true } : node ? { bossNo, repeat } : { bots: difficulty }, rnd);
    if (out.key) p.keys[out.key]++;
  }
  p.coins += out.coins;
  p.gems += out.gems;
  for (const [m, n] of Object.entries(out.materials)) p.materials[m] = (p.materials[m] ?? 0) + n;
  if (win && coop) {
    const def = BOSSES[b.setup.bossId!];
    const node = coopNode(b.setup.bossId!)!;
    const key = node.id;
    out.firstClear = !p.progress[key];
    p.progress[key] = (p.progress[key] ?? 0) + 1;
    if (def && !(p.inventory[def.maskId] && !p.inventory[def.maskId].expiresAt)) { grantTimedMask(p, def.maskId, COOP_TROPHY_HOURS, now + clockOffset()); out.mask = def.maskId; }
    if (out.firstClear && node.exclusive && !p.inventory[node.exclusive]) { p.inventory[node.exclusive] = { itemId: node.exclusive }; out.exclusive = node.exclusive; }
    useCoopToken(p, now); // one co-op boss win a day
  } else if (win && b.setup.mode === 'boss' && b.setup.bossId) {
    const def = BOSSES[b.setup.bossId];
    if (def) { grantTimedMask(p, def.maskId, 24, now + clockOffset()); out.mask = def.maskId; }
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
