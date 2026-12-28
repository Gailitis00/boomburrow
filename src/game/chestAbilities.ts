/**
 * What the masks and artifacts from chests do in a fight. The numbers are in data/chestItemSettings.ts.
 * Both co-op games run this, so it only uses the battle's own state and never asks who is watching.
 */
import type { Character, PassiveId } from '../data/types';
import { CHEST_ITEMS } from '../data/chestItemSettings';
import type { Battle } from './battle';
import { passiveValue } from './factory';

/** What the renderer needs to show an ability. Pictures only: nothing in the fight reads it. */
export type AbilityEvent = { kind: 'mend' | 'rebirth'; charId: string; x: number; y: number };

/** A blast smaller than this is a bullet or a pellet hitting the ground, not an explosion. */
const EXPLOSION = 20;

/** Note for the stats logger. */
export function countAbility(c: Character, id: PassiveId, amount: number): void {
  const u = ((c.abilityUse ??= {})[id] ??= { times: 0, amount: 0 });
  u.times++; u.amount += amount;
}

/** Wooden Staff: a little health at the start of the wearer's turn, after poison and fire have done their work. */
export function naturesMend(b: Battle, c: Character): void {
  const heal = passiveValue(c, 'natures_mend');
  if (!heal || !c.alive || c.hp >= c.stats.maxHp) return;
  const before = c.hp;
  b.heal(c, heal);
  countAbility(c, 'natures_mend', c.hp - before);
  b.abilityEvents.push({ kind: 'mend', charId: c.id, x: c.x, y: c.y });
}

/** Lantern: how much of the wind reaches this character's shots (1 = all of it). */
export const windShare = (c: Character): number => 1 - Math.min(1, passiveValue(c, 'guiding_light'));

/** Burning Skeleton Mask: an enemy caught in the wearer's explosion burns with green fire. */
export function ghostFire(b: Battle, owner: Character, hit: Character, radius: number): void {
  const damage = passiveValue(owner, 'ghost_fire');
  if (!damage || radius <= EXPLOSION || hit.team === owner.team) return;
  b.addStatus(hit, { id: 'burning', turns: CHEST_ITEMS.skull.turns, value: damage, ghost: owner.id });
}

/** Phoenix Mask: true if `c`, just brought down to no health, comes back instead. Drowning and leaving the map are not hits. */
export function rebirth(b: Battle, c: Character): boolean {
  if (!passiveValue(c, 'rebirth') || c.rebirthUsed) return false;
  const { hp, damage, radius } = CHEST_ITEMS.phoenix;
  c.rebirthUsed = true;
  c.hp = Math.max(1, Math.round(c.stats.maxHp * hp));
  const y = c.y - c.look.size;
  b.abilityEvents.push({ kind: 'rebirth', charId: c.id, x: c.x, y });
  b.float(c.x, c.y - 118, 'REBIRTH!', '#ffc83a', true);
  b.sounds.push('barrel_whoosh', 'small_boom');
  b.shake = Math.max(b.shake, 9);
  let dealt = 0;
  for (const o of b.alive()) {
    if (o !== c && Math.hypot(o.x - c.x, o.y - o.look.size - y) < radius + o.look.size) dealt += b.damage(c, o, damage, undefined, { fixed: true, noCrit: true, noReflect: true, color: '#ff9a3a', element: 'fire' });
  }
  countAbility(c, 'rebirth', dealt);
  return true;
}
