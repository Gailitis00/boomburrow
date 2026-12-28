/**
 * Shop, loadout and crafting rules. Items are bought once and owned forever
 * (no ammo, no selling, no rarity). Every action validates first and only then
 * mutates the profile, so a failed action never leaves partial changes.
 */
import type { Cost, Item, Profile } from '../data/types';
import { getItem, isWeapon, maxUses, startUses } from '../data/items';
import * as econ from '../stats/econ';
import { RECIPES } from '../data/recipes';
import { getRace } from '../data/races';
import { ACHIEVEMENTS, TIER_NAMES } from '../data/achievements';
import type { RaceId } from '../data/types';
import { gainXp } from './progression';
import { computeStats, hadItem, owns, weaponUses } from './progression';
import { serverNow } from '../core/serverClock';

export type Result = { ok: true; msg: string } | { ok: false; msg: string };
const ok = (msg: string): Result => ({ ok: true, msg });
const fail = (msg: string): Result => ({ ok: false, msg });

/** Weapons on the battle quick bar = slots in the Inventory's tray. */
export const QUICKBAR_MAX = 7;

export function canAfford(p: Profile, c: Cost): boolean {
  return (c.coins ?? 0) <= p.coins && (c.gems ?? 0) <= p.gems;
}

export function costText(c: Cost): string {
  const parts: string[] = [];
  if (c.coins) parts.push(`${c.coins} coins`);
  if (c.gems) parts.push(`${c.gems} gems`);
  return parts.join(' + ') || 'Free';
}

/** Shop price in coins; it can be paid in gems instead (see gemPrice). 0 = free. */
export const shopPrice = (it: Item): number => it.cost.coins ?? 0;

export type BuyState = 'ok' | 'level' | 'funds' | 'owned' | 'hidden' | 'upgraded';

/** Limited weapons can be bought again (up to MAX_BUY_USES times) for +1 use per battle each. */
export const canBuyMoreUses = (p: Profile, it: Item): boolean =>
  isWeapon(it) && it.weapon.uses !== -1 && owns(p, it.id) && weaponUses(p, it.id) < maxUses(it);

export function buyState(p: Profile, it: Item): BuyState {
  if (it.shopHidden || it.category === 'material') return 'hidden';
  if (p.inventory[it.id]?.replacedBy) return 'upgraded';
  if (owns(p, it.id) && !canBuyMoreUses(p, it)) return 'owned';
  if (p.level < it.requiredLevel) return 'level';
  const price = shopPrice(it);
  if (!canPay(p, price, 'coins') && !canPay(p, price, 'gems')) return 'funds';
  return 'ok';
}

/** Buy an item once, with coins or with gems; it is yours permanently. Weapons join the quick bar if there is room. */
export function buy(p: Profile, id: string, pay: Pay = 'coins'): Result {
  const it = getItem(id);
  if (!it) return fail('Unknown item.');
  const st = buyState(p, it);
  if (st === 'hidden') return fail('Not sold in the shop.');
  if (st === 'owned') return fail(isWeapon(it) && it.weapon.uses !== -1 ? `Already at ${maxUses(it)} use${maxUses(it) === 1 ? '' : 's'} per battle.` : 'You already own this.');
  if (st === 'upgraded') return fail('You upgraded this at the Workbench.');
  if (st === 'level') return fail(`Requires level ${it.requiredLevel}.`);
  const price = shopPrice(it);
  if (!canPay(p, price, pay)) return fail(`Not enough ${pay}.`);
  if (pay === 'coins') p.coins -= price;
  else p.gems -= gemPrice(price);
  econ.purchase({ item: it.name, category: isWeapon(it) ? `weapon (${it.subCategory?.replace('_', ' ')})` : it.category, coins: pay === 'coins' ? price : 0, rubies: pay === 'gems' ? gemPrice(price) : 0, level: p.level });
  if (owns(p, id) && isWeapon(it)) {
    p.inventory[id].uses = weaponUses(p, id) + 1;
    return ok(`${it.name}: now ${usesText(it, p)} per battle.`);
  }
  p.inventory[id] = isWeapon(it) && it.weapon.uses !== -1 ? { itemId: id, uses: startUses(it) } : { itemId: id };
  if (isWeapon(it) && !p.loadout.quickBar.includes(id) && p.loadout.quickBar.length < QUICKBAR_MAX) p.loadout.quickBar.push(id);
  return ok(`${it.name} unlocked${isWeapon(it) ? ` (${usesText(it, p)} per battle)` : ''}.`);
}

/** "3 uses" for the player's copy (or for a fresh purchase when no profile is given), "unlimited uses" for -1. */
export const usesText = (it: Item, p?: Profile): string => {
  if (it.weapon?.uses === -1) return 'unlimited uses';
  const n = p && owns(p, it.id) ? weaponUses(p, it.id) : startUses(it);
  return `${n} use${n === 1 ? '' : 's'}`;
};

/** What a chest item does, for the message: on a phone there is no pointer to hover it with. */
const ability = (it: Item): string => (it.chestOnly && it.passiveEffect ? ` ${it.passiveEffect.text}.` : '');

/** Puts a mask or an artifact in its slot. A chest item remembers what it replaced, because its time runs out (see purgeExpired). */
function wear(p: Profile, slot: 'mask' | 'artifact', it: Item): void {
  const cur = p.loadout[slot];
  if (cur === it.id) return;
  const { [slot]: old = [], ...rest } = p.loadout.before ?? {};
  const list = it.chestOnly ? [...old.filter((id) => id !== it.id && id !== cur), ...(cur ? [cur] : [])] : [];
  p.loadout[slot] = it.id;
  if (list.length) p.loadout.before = { ...rest, [slot]: list };
  else if (Object.keys(rest).length) p.loadout.before = rest;
  else delete p.loadout.before;
  if (it.chestOnly) econ.itemEvent({ item: it.name, event: 'equipped' });
}
/** Taken off by hand: nothing comes back on its own. */
function bare(p: Profile, slot: 'mask' | 'artifact'): void {
  p.loadout[slot] = null;
  if (p.loadout.before) { delete p.loadout.before[slot]; if (!Object.keys(p.loadout.before).length) delete p.loadout.before; }
}

/** One mask slot + one held artifact; weapons go on the quick bar. */
export function equip(p: Profile, id: string): Result {
  const it = getItem(id);
  const single = !!it && isWeapon(it) && (p.specials[id] ?? 0) > 0; // won from a chest: no level needed
  if (!it || (!owns(p, id) && !single)) return fail('You do not own that.');
  if (!single && p.level < it.requiredLevel) return fail(`Requires level ${it.requiredLevel}.`);
  if (it.category === 'mask') { wear(p, 'mask', it); return ok(`Wearing ${it.name}.${ability(it)}`); }
  if (it.category === 'artifact') { wear(p, 'artifact', it); return ok(`Holding ${it.name}.${ability(it)}`); }
  if (isWeapon(it)) {
    if (p.loadout.quickBar.includes(id)) return fail('Already on the quick bar.');
    if (p.loadout.quickBar.length >= QUICKBAR_MAX) return fail(`Quick bar is full (${QUICKBAR_MAX}).`);
    p.loadout.quickBar.push(id);
    return ok(`${it.name} added to the quick bar.`);
  }
  return fail('That cannot be equipped.');
}

export function unequip(p: Profile, id: string): Result {
  if (p.loadout.mask === id) { bare(p, 'mask'); return ok('Mask removed.'); }
  if (p.loadout.artifact === id) { bare(p, 'artifact'); return ok('Artifact put away.'); }
  const q = p.loadout.quickBar.indexOf(id);
  if (q >= 0) { p.loadout.quickBar.splice(q, 1); return ok('Removed from quick bar.'); }
  return fail('Not equipped.');
}

/** Stat comparison for tooltips: current gear vs. gear with `id` in its slot. */
export function compareEquip(p: Profile, id: string): { key: string; before: number; after: number }[] {
  const it = getItem(id);
  if (!it || (it.category !== 'mask' && it.category !== 'artifact')) return [];
  const mask = p.loadout.mask && owns(p, p.loadout.mask) ? p.loadout.mask : null;
  const art = p.loadout.artifact && owns(p, p.loadout.artifact) ? p.loadout.artifact : null;
  const cur = [mask, art].filter((x): x is string => !!x);
  const next = (it.category === 'mask' ? [id, art] : [mask, id]).filter((x): x is string => !!x);
  const a = computeStats(p, cur), b = computeStats(p, next);
  return (Object.keys(a) as (keyof typeof a)[])
    .map((k) => ({ key: k, before: a[k], after: b[k] }))
    .filter((r) => Math.abs(r.before - r.after) > 1e-6);
}

export function allocatePoint(p: Profile, stat: keyof Profile['allocated']): Result {
  if (stat === 'mobility') return fail('Mobility is fixed and cannot be upgraded.');
  if (p.statPoints <= 0) return fail('No stat points left.');
  p.statPoints--;
  p.allocated[stat]++;
  return ok(`+1 ${stat}`);
}

export function respec(p: Profile): Result {
  const spent = Object.values(p.allocated).reduce((a, b) => a + b, 0);
  if (!spent) return fail('Nothing to reset.');
  if (p.gems < 1) return fail('Respec costs 1 gem.');
  p.gems -= 1;
  p.statPoints += spent;
  p.allocated = { hp: 0, armor: 0, damage: 0, mobility: 0 };
  return ok('Stat points refunded.');
}

// ---------------- Crafting ----------------

export type CraftState = 'ok' | 'owned' | 'branch' | 'level' | 'inputs' | 'uses' | 'funds';
export type Pay = 'coins' | 'gems';

/** Shop and Workbench prices can be paid in gems instead: 100 coins = 1 gem, rounded up. */
export const COINS_PER_GEM = 100;
export const gemPrice = (coins: number): number => Math.ceil(coins / COINS_PER_GEM);
export const canPay = (p: Profile, coins: number, pay: Pay): boolean => (pay === 'coins' ? p.coins >= coins : p.gems >= gemPrice(coins));

/**
 * A weapon can only be upgraded once every use per battle of the weapon it is made from has been bought
 * in the Shop. Returns [bought, max] while uses are still missing, else null (also for unlimited weapons).
 */
export function usesToBuy(p: Profile, recipeId: string): [number, number] | null {
  const r = RECIPES.find((x) => x.id === recipeId);
  const base = r && getItem(r.inputs[0]);
  if (!r || !isWeapon(base) || base.weapon.uses === -1 || !isWeapon(getItem(r.output))) return null;
  const have = weaponUses(p, base.id), max = maxUses(base);
  return have < max ? [have, max] : null;
}

export function craftState(p: Profile, recipeId: string): CraftState {
  const r = RECIPES.find((x) => x.id === recipeId);
  if (!r) return 'inputs';
  if (hadItem(p, r.output)) return 'owned';
  // the main input was already upgraded down another branch
  const via = p.inventory[r.inputs[0]]?.replacedBy;
  if (via && via !== r.output) return 'branch';
  if (p.level < r.requiredLevel) return 'level';
  if (!r.inputs.every((id) => owns(p, id))) return 'inputs';
  if (usesToBuy(p, recipeId)) return 'uses';
  if (!canPay(p, r.coins, 'coins') && !canPay(p, r.coins, 'gems')) return 'funds';
  return 'ok';
}

/**
 * Upgrade at the Workbench. The items used are consumed: the new item replaces them
 * (same quick-bar slot / equipped slot). Weapons keep the uses per battle of the one they replace.
 */
export function craft(p: Profile, recipeId: string, pay: Pay = 'coins'): Result {
  const r = RECIPES.find((x) => x.id === recipeId);
  if (!r) return fail('Unknown recipe.');
  const st = craftState(p, recipeId);
  if (st === 'owned') return fail('Already crafted.');
  if (st === 'branch') return fail('You already took the other upgrade path.');
  if (st === 'level') return fail(`Requires level ${r.requiredLevel}.`);
  if (st === 'inputs') return fail('You need to own the base weapons.');
  if (st === 'uses') { const [have, max] = usesToBuy(p, recipeId)!; return fail(`Buy all uses in the Shop first (${have}/${max}).`); }
  if (!canPay(p, r.coins, pay)) return fail(`Not enough ${pay}.`);
  if (pay === 'coins') p.coins -= r.coins;
  else p.gems -= gemPrice(r.coins);
  const out = getItem(r.output)!;
  const prevUses = isWeapon(out) ? weaponUses(p, r.inputs[0]) : 0;
  p.inventory[out.id] = isWeapon(out) && out.weapon.uses !== -1 ? { itemId: out.id, uses: Math.max(1, prevUses) } : { itemId: out.id };
  const merge = out.category === 'mask' || out.category === 'artifact';
  for (const id of r.inputs) {
    if (!p.inventory[id]) continue;
    // masks and artifacts are melted down into the new one: both originals are gone (buy them again to have them)
    if (merge) delete p.inventory[id];
    else p.inventory[id] = { itemId: id, replacedBy: out.id };
    const q = p.loadout.quickBar.indexOf(id);
    if (q >= 0) p.loadout.quickBar[q] = out.id;
    if (p.loadout.mask === id) p.loadout.mask = out.category === 'mask' ? out.id : null;
    if (p.loadout.artifact === id) p.loadout.artifact = out.category === 'artifact' ? out.id : null;
  }
  p.loadout.quickBar = p.loadout.quickBar.filter((id, i, a) => a.indexOf(id) === i);
  p.stats.crafted++;
  let depth = 0;
  for (let q = RECIPES.find((x) => x.output === out.id); q && depth < 20; q = RECIPES.find((x) => x.output === q!.inputs[0])) depth++;
  econ.upgrade({ kind: 'workbench', item: out.name, level: depth, success: true, coins: pay === 'coins' ? r.coins : 0, rubies: pay === 'gems' ? gemPrice(r.coins) : 0, materials: {} });
  if (isWeapon(out) && !p.loadout.quickBar.includes(out.id) && p.loadout.quickBar.length < QUICKBAR_MAX) p.loadout.quickBar.push(out.id);
  return ok(merge ? `Forged ${out.name}! Both originals were melted down.` : `Upgraded to ${out.name}!`);
}

/**
 * Throw away a weapon made at the Workbench (and anything upgraded from it) so the other upgrade
 * path opens again. The weapon it was made from comes back; the price is not refunded.
 */
export function discardCrafted(p: Profile, itemId: string): Result {
  const r = RECIPES.find((x) => x.output === itemId);
  const it = getItem(itemId);
  if (!r || !it || !isWeapon(it) || !p.inventory[itemId]) return fail('Only upgraded weapons can be discarded.');
  const later = p.inventory[itemId].replacedBy;
  if (later) discardCrafted(p, later);
  const base = r.inputs[0];
  const uses = p.inventory[itemId].uses;
  delete p.inventory[itemId];
  const b = getItem(base)!;
  p.inventory[base] = isWeapon(b) && b.weapon.uses !== -1 ? { itemId: base, uses: Math.max(1, uses ?? 1) } : { itemId: base };
  const q = p.loadout.quickBar.indexOf(itemId);
  if (q >= 0) p.loadout.quickBar[q] = base;
  p.loadout.quickBar = p.loadout.quickBar.filter((id, i, a) => a.indexOf(id) === i);
  return ok(`${it.name} discarded. ${b.name} is back, and both upgrade paths are open.`);
}

/** Boss trophy: the boss's mask for `hours` (re-beating refreshes the timer). */
export function grantTimedMask(p: Profile, maskId: string, hours = 24, now = serverNow()): void {
  // time collected from chests can already reach further
  p.inventory[maskId] = { itemId: maskId, expiresAt: Math.max(now + hours * 3600_000, p.inventory[maskId]?.expiresAt ?? 0) };
}

/** A mask or artifact for `hours`. With `add`, time still left on it is kept and `hours` go on top. One owned for good stays that way. */
export function grantTimed(p: Profile, id: string, hours: number, now = serverNow(), add = false): void {
  const had = p.inventory[id];
  if (had && had.expiresAt === undefined) return;
  p.inventory[id] = { itemId: id, expiresAt: (add ? Math.max(now, had?.expiresAt ?? 0) : now) + hours * 3600_000 };
}

// ---------------- Races ----------------

export type RaceState = 'active' | 'owned' | 'ok' | 'level' | 'funds';

export function raceState(p: Profile, id: RaceId): RaceState {
  const r = getRace(id);
  if (p.race === id) return 'active';
  if (p.races.includes(id)) return 'owned';
  if (p.level < r.unlockLevel) return 'level';
  if (!canAfford(p, r.cost)) return 'funds';
  return 'ok';
}

export function buyRace(p: Profile, id: RaceId): Result {
  const r = getRace(id);
  const st = raceState(p, id);
  if (st === 'active' || st === 'owned') return fail('Already unlocked.');
  if (st === 'level') return fail(`Unlocks at level ${r.unlockLevel}.`);
  if (st === 'funds') return fail('Not enough coins or gems.');
  p.coins -= r.cost.coins ?? 0;
  p.gems -= r.cost.gems ?? 0;
  p.races.push(id);
  p.race = id;
  return ok(`You are now a ${r.name}.`);
}

export function setRace(p: Profile, id: RaceId): Result {
  if (!p.races.includes(id)) return fail('Unlock this race first.');
  p.race = id;
  return ok(`Playing as ${getRace(id).name}.`);
}

// ---------------- Achievements ----------------

export interface AchievementView { id: string; claimed: number; tier: number | null; goal: number; value: number; ready: boolean; done: boolean }

/** Current state of an achievement: the next tier to earn (null once all three are claimed). */
export function achievementView(p: Profile, id: string): AchievementView {
  const a = ACHIEVEMENTS.find((x) => x.id === id)!;
  const claimed = p.achievements[id] ?? 0;
  const value = p.stats[a.stat] ?? 0;
  if (claimed >= 3) return { id, claimed, tier: null, goal: a.goals[2], value, ready: false, done: true };
  const goal = a.goals[claimed];
  return { id, claimed, tier: claimed, goal, value, ready: value >= goal, done: false };
}

export function claimAchievement(p: Profile, id: string): Result & { levelsGained?: number } {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return fail('Unknown achievement.');
  const v = achievementView(p, id);
  if (v.done) return fail('Already completed at every tier.');
  if (!v.ready) return fail(`Progress ${v.value}/${v.goal}.`);
  const r = a.rewards[v.tier!];
  p.coins += r.coins; p.gems += r.gems;
  econ.income({ source: 'achievement', coins: r.coins, xp: r.xp, rubies: r.gems });
  const levelsGained = gainXp(p, r.xp);
  const lv = { levelsGained };
  p.achievements[id] = v.claimed + 1;
  return { ...ok(`${a.name} (${TIER_NAMES[v.tier!]}) complete: +${r.coins} coins, +${r.xp} XP${r.gems ? `, +${r.gems} gems` : ''}`), levelsGained: lv.levelsGained };
}

export const achievementsReady = (p: Profile): number => ACHIEVEMENTS.filter((a) => achievementView(p, a.id).ready).length;
