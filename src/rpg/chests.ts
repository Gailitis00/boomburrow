/** Chest and key rules. The numbers are in data/chestSettings.ts. */
import type { Difficulty, Profile } from '../data/types';
import { CHEST_IDS, CHESTS, type ChestId, type ChestLine } from '../data/chestSettings';
import { getItem } from '../data/items';
import * as econ from '../stats/econ';
import { grantTimed } from './shop';
import { owns, weaponUses } from './progression';
import { serverNow } from '../core/serverClock';

export type ChestReward =
  | { kind: 'coins'; amount: number }
  | { kind: 'gems'; amount: number }
  | { kind: 'weapon'; id: string }
  | { kind: 'exclusive'; id: string; hours: number }
  | { kind: 'jackpot'; coins: number; gems: number };

export const noKeys = (): Record<ChestId, number> => ({ common: 0, rare: 0, epic: 0, boss: 0, coop: 0 });
export const keyCount = (p: Profile): number => CHEST_IDS.reduce((n, id) => n + p.keys[id], 0);
export const chestsUnlocked = (p: Profile): boolean => p.level >= CHESTS.unlockLevel;

/** What was just won. `bossNo` counts from 1, `repeat` = already beaten today. */
export type KeySource = { bots: Exclude<Difficulty, 'boss'> } | { bossNo: number; repeat: boolean } | { coop: true };

/** The key a won match drops, if any. */
export function rollKey(p: Profile, won: KeySource, rnd = Math.random): ChestId | null {
  if (!chestsUnlocked(p)) return null;
  const K = CHESTS.keys;
  if ('bots' in won) return rnd() < K.bots.chance ? K.bots.key[won.bots] : null;
  if ('coop' in won) return rnd() < K.coop.chance ? K.coop.key : null;
  if (won.bossNo < K.bosses.from || (won.repeat && K.bosses.oncePerDay)) return null;
  return rnd() < K.bosses.chance ? K.bosses.key : null;
}

/** An exclusive the player already keeps for good would be worth nothing, so it is left out of the roll. */
const canGet = (p: Profile, l: ChestLine): boolean => l.kind !== 'exclusive' || !owns(p, l.id) || p.inventory[l.id].expiresAt !== undefined;

function pick(list: ChestLine[], rnd: () => number): ChestLine {
  let r = rnd() * list.reduce((n, l) => n + l.weight, 0);
  for (const l of list) { r -= l.weight; if (r < 0) return l; }
  return list[list.length - 1];
}

export function rollRewards(p: Profile, id: ChestId, rnd = Math.random): ChestReward[] {
  const def = CHESTS.chests[id], out: ChestReward[] = [];
  let left = def.list.filter((l) => canGet(p, l));
  for (let n = rnd() < def.second ? 2 : 1; n > 0 && left.length; n--) {
    const l = pick(left, rnd);
    left = left.filter((x) => x !== l);
    if (l.kind === 'coins' || l.kind === 'gems') out.push({ kind: l.kind, amount: l.min + Math.floor(rnd() * (l.max - l.min + 1)) });
    else if (l.kind === 'weapon') out.push({ kind: 'weapon', id: l.ids[Math.floor(rnd() * l.ids.length)] });
    else if (l.kind === 'exclusive') out.push({ kind: 'exclusive', id: l.id, hours: CHESTS.exclusiveHours });
    else out.push({ kind: 'jackpot', coins: l.coins, gems: l.gems });
  }
  return out;
}

export function rewardText(r: ChestReward): string {
  if (r.kind === 'coins') return `${r.amount} coins`;
  if (r.kind === 'gems') return `${r.amount} rubies`;
  if (r.kind === 'jackpot') return `Jackpot: ${r.coins} coins, ${r.gems} rubies`;
  const name = getItem(r.id)?.name ?? r.id;
  return r.kind === 'weapon' ? `${name} +1` : `${name} (${r.hours} h)`;
}

/** Uses one key and gives the rewards at once; the caller saves. Null when there is no key. */
export function openChest(p: Profile, id: ChestId, rnd = Math.random, now = serverNow()): ChestReward[] | null {
  if (!chestsUnlocked(p) || !(p.keys[id] > 0)) return null;
  const rewards = rollRewards(p, id, rnd);
  p.keys[id]--;
  let coins = 0, rubies = 0;
  for (const r of rewards) {
    if (r.kind === 'coins') coins += r.amount;
    else if (r.kind === 'gems') rubies += r.amount;
    else if (r.kind === 'jackpot') { coins += r.coins; rubies += r.gems; }
    else if (r.kind === 'weapon') p.specials[r.id] = (p.specials[r.id] ?? 0) + 1;
    else {
      grantTimed(p, r.id, r.hours, now, true);
      if (getItem(r.id)?.chestOnly) econ.itemEvent({ item: getItem(r.id)!.name, event: 'received', source: `${CHESTS.chests[id].name.toLowerCase()} chest` }, now);
    }
  }
  p.coins += coins; p.gems += rubies;
  econ.chestOpened({ chest: id, rewards: rewards.map(rewardText), coins, rubies }, now);
  econ.income({ source: `${CHESTS.chests[id].name.toLowerCase()} chest`, coins, xp: 0, rubies }, now);
  return rewards;
}

// ---------------- single-use weapons ----------------

/** Single-use copies of a weapon won from chests. */
export const specialCount = (p: Profile, id: string): number => p.specials[id] ?? 0;

/**
 * Takes the single-use weapons fired in a battle off the stack: the uses the player owns for good go first.
 * `uses` is the battle's count so far and `taken` what was already taken for it, so it can be called after every shot.
 * Returns true if anything changed.
 */
export function takeSpecials(p: Profile, uses: Record<string, number>, taken: Record<string, number>): boolean {
  let changed = false;
  for (const id of Object.keys(p.specials)) {
    const own = owns(p, id) ? weaponUses(p, id) : 0;
    if (own === -1) continue;
    const n = Math.min(p.specials[id], (uses[id] ?? 0) - own - (taken[id] ?? 0));
    if (n <= 0) continue;
    taken[id] = (taken[id] ?? 0) + n;
    p.specials[id] -= n;
    changed = true;
    if (p.specials[id] > 0) continue;
    delete p.specials[id];
    // a chest-only weapon keeps its place on the quick bar, greyed out, until the next one is won
    if (!owns(p, id) && !getItem(id)?.special) p.loadout.quickBar = p.loadout.quickBar.filter((q) => q !== id);
  }
  return changed;
}
