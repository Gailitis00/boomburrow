/** Applies the outcome of a battle to the profile: currencies, XP/levels, crate loot, boss trophy mask, progress. */
import type { Profile, Reward } from '../data/types';
import type { Battle } from '../game/battle';
import { arenaReward, BOSS_NODES, BOSSES } from '../data/bosses';
import { gainXp } from './progression';
import { grantTimedMask } from './shop';
import { dayKey, useBossToken, useCoopToken } from './tokens';
import { COOP_TROPHY_HOURS, coopNode } from '../data/coop';

/** Extra coins on top of a win. */
export interface Bonus { id: 'streak' | 'first'; coins: number }

export interface Payout {
  win: boolean;
  /** everything earned, bonuses included */
  coins: number;
  /** coins before the bonuses */
  baseCoins: number;
  bonuses: Bonus[];
  gems: number;
  xp: number;
  /** materials found in supply crates (only kept on a win) */
  materials: Record<string, number>;
  /** boss trophy mask, and for how long */
  mask: string | null;
  maskHours: number;
  levelsGained: number;
  firstClear: boolean;
  /** a boss beaten before: half rewards, no gems */
  repeat?: boolean;
  /** co-op exclusive mask won for good */
  exclusive?: string | null;
  /** the player gave up */
  forfeit?: boolean;
  /** which reward rule decided a loss (always 'normal' for a win) */
  reason: RewardReason;
}

export type RewardReason = 'normal' | 'too short' | 'effort scaled' | 'forfeit 50%' | 'safety net' | 'daily cap';

/**
 * Rules for what a loss or a forfeit pays, so rewards come from playing and not from giving up fast.
 * The "normal loss reward" is the consolation share below.
 */
export const LOSS_RULES = {
  /** a loss or forfeit pays nothing before this many turns in the match (everyone's turns)... */
  minMatchTurns: 3,
  /** ...or before this many seconds of match time */
  minSeconds: 60,
  /** the full loss reward needs this many of the player's own turns... */
  fullTurns: 3,
  /** ...and at least this much damage dealt; fewer turns pay turns / fullTurns of it */
  fullDamage: 1,
  /** lasted the turns but dealt no damage: this share of the loss reward */
  noDamageShare: 0.5,
  /** a forfeit pays at most this share of the normal loss reward */
  forfeitShare: 0.5,
  /** after this many short losses in a row, losses pay nothing... */
  safetyLosses: 5,
  /** ...where short means under this many seconds; a win or a match this long ends the run */
  safetySeconds: 120,
  /** this many losses a day pay coins; after that a loss gives XP only */
  dailyPaidLosses: 20,
};

/** Beating a boss again pays this share of coins and XP (and no gems). */
export const REPEAT_FACTOR = 0.5;

/** Each win in a row adds this much, from the second win up to STREAK_MAX of them. */
export const STREAK_STEP = 0.1, STREAK_MAX = 5;
export const FIRST_WIN_COINS = 100;
/** A defeat pays this share of the win's coins and XP: the more of the enemy's health is gone, the more. */
export const CONSOLATION = { min: 0.15, max: 0.35 };
/** Share of the enemy team's health that was taken off, 0 to 1. */
function enemyWorn(b: Battle): number {
  const foes = b.chars.filter((c) => c.team === 'enemy' && !c.totem);
  const max = foes.reduce((n, c) => n + c.stats.maxHp, 0), left = foes.reduce((n, c) => n + (c.alive ? Math.max(0, c.hp) : 0), 0);
  return max ? 1 - left / max : 0;
}

/** Win streak and first win of the day. Also moves both counters on. */
function winBonuses(p: Profile, coins: number, now: number, streak = true): Bonus[] {
  const out: Bonus[] = [], today = dayKey(now);
  const n = streak ? ++p.streak.wins : 0;
  if (n > 1) {
    const share = Math.min(STREAK_MAX, n) * STREAK_STEP;
    out.push({ id: 'streak', coins: Math.round(coins * share) });
  }
  if (p.streak.lastWin !== today) out.push({ id: 'first', coins: FIRST_WIN_COINS });
  p.streak.lastWin = today;
  return out;
}

/** Applies LOSS_RULES to a loss: scales out.coins and out.xp and says which rule decided. */
function lossRules(p: Profile, b: Battle, out: Payout, now: number): void {
  const R = LOSS_RULES, g = (p.lossGuard ??= { shortRun: 0, day: '', paid: 0 });
  const today = dayKey(now);
  if (g.day !== today) { g.day = today; g.paid = 0; }
  const secs = b.clock, hero = b.localHero();
  const myTurns = hero ? b.turnsBy[hero.id] ?? 0 : 0;
  const safetyOn = g.shortRun >= R.safetyLosses;
  g.shortRun = secs < R.safetySeconds ? g.shortRun + 1 : 0;
  let share = 1;
  if (b.turnNo < R.minMatchTurns || secs < R.minSeconds) { share = 0; out.reason = 'too short'; }
  else if (safetyOn && secs < R.safetySeconds) { share = 0; out.reason = 'safety net'; }
  else {
    if (myTurns < R.fullTurns) { share = Math.min(1, myTurns / R.fullTurns); out.reason = 'effort scaled'; }
    else if (b.stats.damageDealt < R.fullDamage) { share = R.noDamageShare; out.reason = 'effort scaled'; }
    if (b.forfeited && share > R.forfeitShare) { share = R.forfeitShare; out.reason = 'forfeit 50%'; }
    else if (b.forfeited) out.reason = 'forfeit 50%';
  }
  out.coins = Math.round(out.coins * share);
  out.xp = Math.round(out.xp * share);
  if (out.coins > 0) {
    if (g.paid >= R.dailyPaidLosses) { out.coins = 0; out.reason = 'daily cap'; } else g.paid++;
  }
}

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
  // a defeat still pays a little
  const share = win ? 1 : CONSOLATION.min + (CONSOLATION.max - CONSOLATION.min) * enemyWorn(b);
  const out: Payout = {
    win, coins: Math.round(r.coins * share), gems: win ? r.gems : 0, xp: Math.round(r.xp * share),
    baseCoins: 0, bonuses: [], reason: 'normal', forfeit: !win && b.forfeited,
    materials: win ? { ...b.loot } : {}, mask: null, maskHours: b.setup.coop ? COOP_TROPHY_HOURS : 24, levelsGained: 0, firstClear: false,
  };
  const coop = !!b.setup.coop && !!b.setup.bossId;
  // a boss you have already beaten pays half and no gems (its mask is still yours for the day)
  const nodeKey = coop ? coopNode(b.setup.bossId!)?.id : b.setup.mode === 'boss' ? b.setup.nodeId : undefined;
  const repeat = !!nodeKey && (p.progress[nodeKey] ?? 0) > 0;
  if (repeat) { out.coins = Math.round(out.coins * REPEAT_FACTOR); out.xp = Math.round(out.xp * REPEAT_FACTOR); out.gems = 0; }
  out.repeat = repeat;
  // co-op wins pay guaranteed rare materials on top of what the crates gave
  if (win && coop) for (const [m, n] of Object.entries(r.materials)) { const k = repeat ? Math.floor(n * REPEAT_FACTOR) : n; if (k) out.materials[m] = (out.materials[m] ?? 0) + k; }
  if (win) out.coins += Math.round(b.stats.damageDealt * 0.08 * (repeat ? REPEAT_FACTOR : 1));
  if (!win) lossRules(p, b, out, now);
  else if (p.lossGuard) p.lossGuard.shortRun = 0;
  out.baseCoins = out.coins;
  if (win) {
    // a streak only grows and pays in bot matches: bosses pay well enough already
    const bots = b.setup.mode !== 'boss' && !b.setup.coop;
    out.bonuses = winBonuses(p, out.baseCoins, now, bots);
    for (const q of out.bonuses) out.coins += q.coins;
  } else p.streak.wins = 0; // any loss, a forfeit too, ends the streak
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
