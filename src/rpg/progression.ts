import type { CharacterStats, Profile, StatBlock } from '../data/types';
import * as econ from '../stats/econ';
import { getRace } from '../data/races';
import { getItem, maxUses, startUses } from '../data/items';
import { forgedStats } from './forge';
import { serverNow } from '../core/serverClock';
import { CHEST_ITEMS } from '../data/chestItemSettings';

export const MAX_LEVEL = 30;
export const STAT_POINTS_PER_LEVEL = 3;
/** Max HP gained with every level (a level 1 Burrower has 170 HP). */
export const HP_PER_LEVEL = 10;
/** Coins and gems for reaching level `lv`. */
export const levelBonus = (lv: number): { coins: number; gems: number } => ({ coins: 100 + 25 * lv, gems: lv % 5 === 0 ? 2 : 1 });

/**
 * Add XP to the profile. Every level gained gives stat points, max HP, coins and gems, and is
 * remembered in `pendingLevelUp` so the main menu can show the level-up screen.
 */
export function gainXp(p: Profile, xp: number): number {
  const from = p.level;
  const lv = applyXp(p.level, p.xp, xp);
  p.level = lv.level; p.xp = lv.xp;
  if (!lv.levelsGained) return 0;
  let coins = 0, gems = 0;
  for (let l = from + 1; l <= lv.level; l++) { const b = levelBonus(l); coins += b.coins; gems += b.gems; }
  const pts = lv.levelsGained * STAT_POINTS_PER_LEVEL;
  p.statPoints += pts; p.coins += coins; p.gems += gems;
  for (let l = from + 1; l <= lv.level; l++) econ.levelUp(l);
  econ.income({ source: 'level up bonus', coins, xp: 0, rubies: gems });
  const prev = p.pendingLevelUp;
  p.pendingLevelUp = {
    from: prev?.from ?? from, to: lv.level,
    statPoints: (prev?.statPoints ?? 0) + pts, hp: (prev?.hp ?? 0) + lv.levelsGained * HP_PER_LEVEL,
    coins: (prev?.coins ?? 0) + coins, gems: (prev?.gems ?? 0) + gems,
  };
  return lv.levelsGained;
}

/** XP needed to go from `level` to `level+1`. */
export function xpToNext(level: number): number {
  const l = Math.max(1, Math.floor(level));
  return Math.round(100 * Math.pow(l, 1.5));
}

/** Pure: apply XP, returning new level/xp/points and how many levels were gained. */
export function applyXp(level: number, xp: number, gained: number): { level: number; xp: number; levelsGained: number } {
  let lv = level, x = xp + Math.max(0, gained), up = 0;
  while (lv < MAX_LEVEL && x >= xpToNext(lv)) { x -= xpToNext(lv); lv++; up++; }
  if (lv >= MAX_LEVEL) x = 0;
  return { level: lv, xp: x, levelsGained: up };
}

export const STAT_POINT_VALUES = { hp: 12, armor: 1, damage: 0.03, mobility: 0.04 } as const;

export const BASE_STATS: CharacterStats = { maxHp: 150, armor: 0, damageMult: 1, critChance: 0.05, mobility: 1 };

export function addBlock(s: CharacterStats, b: StatBlock, mult = 1): CharacterStats {
  return {
    maxHp: s.maxHp + (b.hp ?? 0) * mult,
    armor: s.armor + (b.armor ?? 0) * mult,
    damageMult: s.damageMult + (b.damage ?? 0) * mult,
    critChance: s.critChance + (b.critChance ?? 0) * mult,
    mobility: s.mobility + (b.mobility ?? 0) * mult,
  };
}

/** Owned and not expired (boss trophy masks last 24h, chest items 12h). */
export function owns(p: Profile, id: string, now = serverNow()): boolean {
  const o = p.inventory[id];
  return !!o && !o.replacedBy && (o.expiresAt === undefined || o.expiresAt > now);
}

/** Owned now, or owned before and upgraded into something else at the Workbench. */
export function hadItem(p: Profile, id: string): boolean {
  return !!p.inventory[id];
}

/** Uses per battle for a weapon the player owns: -1 unlimited, otherwise what was bought (1..4). */
export function weaponUses(p: Profile, id: string): number {
  const it = getItem(id);
  if (!it?.weapon) return 0;
  if (it.weapon.uses === -1) return -1;
  return Math.max(startUses(it), Math.min(maxUses(it), p.inventory[id]?.uses ?? 1));
}

/** Equipped item ids (1 mask + 1 held artifact), skipping empties and anything not owned. */
export function equippedIds(p: Profile, now = serverNow()): string[] {
  return [p.loadout.mask, p.loadout.artifact].filter((id): id is string => !!id && owns(p, id, now));
}

/** Final hero stats: base + level + race + stat points + equipped gear. */
export function computeStats(p: Profile, overrideEquip?: string[]): CharacterStats {
  let s = { ...BASE_STATS, maxHp: BASE_STATS.maxHp + (p.level - 1) * HP_PER_LEVEL };
  s = addBlock(s, getRace(p.race).stats);
  const a = p.allocated;
  s = addBlock(s, { hp: a.hp * STAT_POINT_VALUES.hp, armor: a.armor * STAT_POINT_VALUES.armor, damage: a.damage * STAT_POINT_VALUES.damage, mobility: 0 }); // mobility is not upgradable
  const worn = overrideEquip ?? equippedIds(p);
  for (const id of worn) {
    const it = getItem(id);
    if (!it) continue;
    s = addBlock(s, forgedStats(p, id)); // item stats with Forge tier and bonus rolls
  }
  if (worn.includes('wooden_staff')) s.damageMult *= 1 - CHEST_ITEMS.staff.damageCut;
  s.maxHp = Math.max(50, Math.round(s.maxHp));
  s.mobility = Math.max(0.4, s.mobility);
  s.critChance = Math.min(0.75, Math.max(0, s.critChance));
  return s;
}
