/**
 * Forge: gear tiers (+1 to +10) and bonus rolls for masks and artifacts you own for good.
 *
 * Every tier adds 8% to the item's own stats. From +5 an upgrade can fail: you lose the coins and
 * materials but never the item or its tier, and every failure adds 10% to the next try.
 * Bonus slots open at +3, +6 and +9; each gets a random bonus that you can reroll for coins and gems.
 */
import type { PassiveEffect, Profile, StatBlock } from '../data/types';
import * as econ from '../stats/econ';
import { getItem } from '../data/items';
import { owns } from './progression';

export const MAX_TIER = 10;
export const TIER_STEP = 0.08;
export const AFFIX_SLOT_TIERS = [3, 6, 9];

export type AffixId = 'hp' | 'armor' | 'damage' | 'crit' | 'lifesteal' | 'heal' | 'poison' | 'fire';
export interface Affix { id: AffixId; value: number }

/** Bonus pool: [min, max] per roll. Damage, crit, lifesteal and resistances are fractions. */
export const AFFIXES: Record<AffixId, { name: string; min: number; max: number; step: number }> = {
  hp: { name: 'Max HP', min: 20, max: 60, step: 1 },
  armor: { name: 'Armor', min: 2, max: 6, step: 1 },
  damage: { name: 'Damage', min: 0.03, max: 0.08, step: 0.01 },
  crit: { name: 'Crit chance', min: 0.02, max: 0.05, step: 0.01 },
  lifesteal: { name: 'Lifesteal', min: 0.02, max: 0.05, step: 0.01 },
  heal: { name: 'Healing received', min: 0.1, max: 0.2, step: 0.01 },
  poison: { name: 'Poison protection', min: 0.1, max: 0.25, step: 0.01 },
  fire: { name: 'Fire protection', min: 0.1, max: 0.25, step: 0.01 },
};

export function affixText(a: Affix): string {
  const d = AFFIXES[a.id];
  const pct = a.id !== 'hp' && a.id !== 'armor';
  return `+${pct ? Math.round(a.value * 100) + '%' : a.value} ${d.name}`;
}

/** Only masks and artifacts you keep for good (not 24h boss trophies). */
export function canForge(p: Profile, id: string): boolean {
  const it = getItem(id);
  return !!it && (it.category === 'mask' || it.category === 'artifact') && !it.timedHours && owns(p, id) && p.inventory[id].expiresAt === undefined;
}

export const tierOf = (p: Profile, id: string): number => Math.max(0, Math.min(MAX_TIER, p.inventory[id]?.tier ?? 0));
export const affixSlots = (tier: number): number => AFFIX_SLOT_TIERS.filter((t) => tier >= t).length;

/** Chance to reach `next` (1..10): sure up to +4, then 80% falling to 30% at +10, plus 10% per failure in a row. */
export function upgradeChance(next: number, fails = 0): number {
  const base = next <= 4 ? 1 : Math.max(0.3, 1 - (next - 4) * 0.1 - (next >= 8 ? 0.05 : 0));
  return Math.min(1, base + fails * 0.1);
}

/** Cost to go from `tier` to `tier + 1`. */
export function upgradeCost(tier: number): { coins: number; materials: Record<string, number> } {
  const next = tier + 1;
  const coins = Math.round(250 * Math.pow(next, 1.6) / 10) * 10;
  const materials: Record<string, number> =
    next <= 3 ? { scrap: next + 1, wire: next } :
    next <= 6 ? { crystal: next - 2, ember: next - 3, scrap: 3 } :
    { storm: next - 5, core: next - 6, crystal: 2 };
  return { coins, materials };
}

export const REROLL_COST = { coins: 600, gems: 2 };

const roll = (id: AffixId, rnd: () => number): Affix => {
  const d = AFFIXES[id];
  const steps = Math.round((d.max - d.min) / d.step);
  return { id, value: Math.round((d.min + Math.floor(rnd() * (steps + 1)) * d.step) * 1000) / 1000 };
};

/** A random bonus, avoiding kinds the item already has. */
export function rollAffix(have: Affix[], rnd = Math.random): Affix {
  const pool = (Object.keys(AFFIXES) as AffixId[]).filter((id) => !have.some((a) => a.id === id));
  return roll(pool[Math.floor(rnd() * pool.length)] ?? 'hp', rnd);
}

export type ForgeResult = { ok: true; success: boolean; tier: number } | { ok: false; reason: string };

export function forgeUpgrade(p: Profile, id: string, rnd = Math.random): ForgeResult {
  if (!canForge(p, id)) return { ok: false, reason: 'Only masks and artifacts you own for good can be forged.' };
  const o = p.inventory[id];
  const tier = tierOf(p, id);
  if (tier >= MAX_TIER) return { ok: false, reason: 'Already at +10.' };
  const cost = upgradeCost(tier);
  if (p.coins < cost.coins) return { ok: false, reason: 'Not enough coins.' };
  for (const [m, n] of Object.entries(cost.materials)) if ((p.materials[m] ?? 0) < n) return { ok: false, reason: `Not enough ${getItem(m)?.name ?? m}.` };
  p.coins -= cost.coins;
  for (const [m, n] of Object.entries(cost.materials)) p.materials[m] -= n;
  const success = rnd() < upgradeChance(tier + 1, o.forgeFails ?? 0);
  econ.upgrade({ kind: 'forge', item: getItem(id)?.name ?? id, level: success ? tier + 1 : tier, success, coins: cost.coins, rubies: 0, materials: { ...cost.materials } });
  if (!success) { o.forgeFails = (o.forgeFails ?? 0) + 1; return { ok: true, success: false, tier }; }
  o.tier = tier + 1;
  o.forgeFails = 0;
  o.affixes = o.affixes ?? [];
  while (o.affixes.length < affixSlots(o.tier)) o.affixes.push(rollAffix(o.affixes, rnd));
  return { ok: true, success: true, tier: o.tier };
}

export function forgeReroll(p: Profile, id: string, slot: number, rnd = Math.random): { ok: boolean; reason?: string } {
  const o = p.inventory[id];
  if (!canForge(p, id) || !o.affixes?.[slot]) return { ok: false, reason: 'No bonus in that slot yet.' };
  if (p.coins < REROLL_COST.coins || p.gems < REROLL_COST.gems) return { ok: false, reason: 'Not enough coins or gems.' };
  p.coins -= REROLL_COST.coins; p.gems -= REROLL_COST.gems;
  o.affixes[slot] = rollAffix(o.affixes.filter((_, i) => i !== slot), rnd);
  return { ok: true };
}

/** The item's stats with its tier and bonus rolls applied. */
export function forgedStats(p: Profile, id: string): StatBlock {
  const it = getItem(id);
  if (!it) return {};
  const m = 1 + tierOf(p, id) * TIER_STEP;
  const s: StatBlock = {};
  if (it.stats.hp) s.hp = Math.round(it.stats.hp * m);
  if (it.stats.armor) s.armor = Math.round(it.stats.armor * m * 10) / 10;
  if (it.stats.damage) s.damage = Math.round(it.stats.damage * m * 1000) / 1000;
  if (it.stats.critChance) s.critChance = Math.round(it.stats.critChance * m * 1000) / 1000;
  if (it.stats.mobility) s.mobility = it.stats.mobility;
  for (const a of p.inventory[id]?.affixes ?? []) {
    if (a.id === 'hp') s.hp = (s.hp ?? 0) + a.value;
    else if (a.id === 'armor') s.armor = (s.armor ?? 0) + a.value;
    else if (a.id === 'damage') s.damage = (s.damage ?? 0) + a.value;
    else if (a.id === 'crit') s.critChance = (s.critChance ?? 0) + a.value;
  }
  return s;
}

/** Passives from bonus rolls (lifesteal, healing, protections). */
export function affixPassives(p: Profile, id: string): PassiveEffect[] {
  const map: Partial<Record<AffixId, PassiveEffect['id']>> = { lifesteal: 'lifesteal', heal: 'heal_bonus', poison: 'poison_resist', fire: 'burn_resist' };
  return (p.inventory[id]?.affixes ?? []).filter((a) => map[a.id]).map((a) => ({ id: map[a.id]!, value: a.value, text: affixText(a) }));
}

/** "Gas Mask +3" */
export function forgedName(p: Profile, id: string): string {
  const t = tierOf(p, id);
  return `${getItem(id)?.name ?? id}${t ? ` +${t}` : ''}`;
}
