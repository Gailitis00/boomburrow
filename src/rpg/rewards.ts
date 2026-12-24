/** Applies the outcome of a battle to the profile: currencies, XP/levels, crate loot, boss trophy mask, progress. */
import type { Profile, Reward } from '../data/types';
import { ITEMS } from '../data/items';
import type { Battle } from '../game/battle';
import { arenaReward, BOSS_NODES, BOSSES } from '../data/bosses';
import { gainXp } from './progression';
import { grantTimedMask } from './shop';
import { dayKey, useBossToken, useCoopToken } from './tokens';
import { COOP_TROPHY_HOURS, coopNode } from '../data/coop';

/** Extra coins on top of a win. */
export interface Bonus { id: 'streak' | 'first'; label: string; value: string; coins: number }
export type BonusCard = { kind: 'coins'; coins: number } | { kind: 'material'; id: string; count: number } | { kind: 'mask'; id: string };

export interface Payout {
  win: boolean;
  /** everything earned, bonuses included (not the bonus card) */
  coins: number;
  /** coins before the bonuses */
  baseCoins: number;
  bonuses: Bonus[];
  /** level and XP before this battle's XP was added */
  before: { level: number; xp: number };
  /** three face-down cards after a win: the player keeps one (takeCard) */
  cards: BonusCard[];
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
}

/** Beating a boss again pays this share of coins and XP (and no gems). */
export const REPEAT_FACTOR = 0.5;

/** Each win in a row adds this much, from the second win up to STREAK_MAX of them. */
export const STREAK_STEP = 0.1, STREAK_MAX = 5;
export const FIRST_WIN_COINS = 100;
/** A defeat pays this share of the win's coins and XP: the more of the enemy's health is gone, the more. */
export const CONSOLATION = { min: 0.15, max: 0.35 };
/** What a bonus card holds. Masks are lent for a day, like boss trophies. */
export const CARD_ODDS = { mask: 0.04, material: 0.36 };
export const CARD_MASK_HOURS = 24;

/** Share of the enemy team's health that was taken off, 0 to 1. */
function enemyWorn(b: Battle): number {
  const foes = b.chars.filter((c) => c.team === 'enemy' && !c.totem);
  const max = foes.reduce((n, c) => n + c.stats.maxHp, 0), left = foes.reduce((n, c) => n + (c.alive ? Math.max(0, c.hp) : 0), 0);
  return max ? 1 - left / max : 0;
}

/** Win streak and first win of the day. Also moves both counters on. */
function winBonuses(p: Profile, coins: number, now: number): Bonus[] {
  const out: Bonus[] = [], today = dayKey(now);
  const n = ++p.streak.wins;
  if (n > 1) {
    const share = Math.min(STREAK_MAX, n) * STREAK_STEP;
    out.push({ id: 'streak', label: `WIN STREAK x${n}`, value: `+${Math.round(share * 100)}%`, coins: Math.round(coins * share) });
  }
  if (p.streak.lastWin !== today) out.push({ id: 'first', label: 'FIRST WIN TODAY', value: `+${FIRST_WIN_COINS}`, coins: FIRST_WIN_COINS });
  p.streak.lastWin = today;
  return out;
}

/** Three cards. `baseCoins` sets the size of the coin cards. */
export function dealCards(p: Profile, baseCoins: number, rand: () => number = Math.random): BonusCard[] {
  const masks = ITEMS.filter((it) => it.category === 'mask' && !it.shopHidden && !p.inventory[it.id]);
  const mats = ITEMS.filter((it) => it.category === 'material');
  return Array.from({ length: 3 }, (): BonusCard => {
    const r = rand(), of = <T>(list: T[]): T => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
    if (r < CARD_ODDS.mask && masks.length) return { kind: 'mask', id: of(masks).id };
    if (r < CARD_ODDS.mask + CARD_ODDS.material) return { kind: 'material', id: of(mats).id, count: 1 + Math.floor(rand() * 2) };
    return { kind: 'coins', coins: Math.max(20, Math.round((baseCoins * (0.1 + rand() * 0.2)) / 5) * 5) };
  });
}

/** The player picked this card. */
export function takeCard(p: Profile, card: BonusCard, now = Date.now()): void {
  if (card.kind === 'coins') p.coins += card.coins;
  else if (card.kind === 'material') p.materials[card.id] = (p.materials[card.id] ?? 0) + card.count;
  else if (!p.inventory[card.id]) grantTimedMask(p, card.id, CARD_MASK_HOURS, now);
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
    baseCoins: 0, bonuses: [], before: { level: p.level, xp: p.xp }, cards: [],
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
  out.baseCoins = out.coins;
  if (win) {
    out.bonuses = winBonuses(p, out.baseCoins, now);
    for (const q of out.bonuses) out.coins += q.coins;
  } else p.streak.wins = 0;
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
  if (b.stats.bossKilled) p.stats.bossKills++;
  if (win && b.stats.damageTaken === 0) p.stats.flawless++;
  if (win && b.setup.nodeId && !coop) {
    out.firstClear = !p.progress[b.setup.nodeId];
    p.progress[b.setup.nodeId] = (p.progress[b.setup.nodeId] ?? 0) + 1;
  }
  if (win) out.cards = dealCards(p, out.baseCoins);
  return out;
}
