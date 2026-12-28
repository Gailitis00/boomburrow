/** Builds battle-ready Character objects from the profile, bot presets and boss defs. */
import type { BossDef, Character, CharacterStats, Difficulty, PassiveEffect, Profile } from '../data/types';
import { getItem, isWeapon, SPECIALS } from '../data/items';
import { computeStats, equippedIds, owns, weaponUses } from '../rpg/progression';
import { getRace, isRaceId } from '../data/races';
import { affixPassives } from '../rpg/forge';
import { serverNow } from '../core/serverClock';

const racePassives = (species: string): PassiveEffect[] => (isRaceId(species) ? getRace(species).passives.filter((x) => x.id !== 'jump_bonus').map((x) => ({ ...x })) : []);

let nextId = 1;
/** Each battle numbers its characters from 1, so both co-op players get the same ids. */
export function resetCharIds(): void { nextId = 1; }

function baseChar(name: string, team: Character['team'], stats: CharacterStats, look: Character['look']): Character {
  return {
    id: `c${nextId++}`, name, team, x: 0, y: 0, vx: 0, vy: 0, grounded: false, facing: team === 'player' ? 1 : -1,
    hp: stats.maxHp, stats, passives: [], statuses: [], alive: true, fallStartY: 0, aimAngle: Math.PI / 5, power: 0,
    ammo: {}, quickBar: [], weaponId: 'bazooka', look, jetFuel: 0, hurtT: 0, abilities: [],
  };
}

/**
 * `now` is when the fight starts: in co-op both browsers use the host's, or they could disagree about an item in its last second.
 * With `chestAbilities` off (ranked or tournament fights), chest items are only for show.
 */
export function createHero(p: Profile, { now = serverNow(), chestAbilities = true } = {}): Character {
  const worn = equippedIds(p, now), active = worn.filter((id) => chestAbilities || !getItem(id)?.chestOnly);
  const stats = computeStats(p, active);
  const race = getRace(p.race);
  const c = baseChar(p.name, 'player', stats, { ...race.look, size: 15, mask: worn.find((id) => id === p.loadout.mask) });
  c.abilities = [...race.abilities];
  c.passives.push(...race.passives.map((x) => ({ ...x })));
  for (const id of active) {
    const it = getItem(id);
    if (it?.passiveEffect) c.passives.push({ ...it.passiveEffect });
    c.passives.push(...affixPassives(p, id));
  }
  c.artifact = worn.find((id) => id === p.loadout.artifact);
  // per-battle uses: what the player bought (1..4 per limited weapon), unlimited stays unlimited
  for (const id of Object.keys(p.inventory)) { const it = getItem(id); if (isWeapon(it) && owns(p, id)) c.ammo[id] = weaponUses(p, id); }
  // single-use weapons from chests come on top; BattleView takes the fired ones off the profile
  for (const [id, n] of Object.entries(p.specials ?? {})) if (c.ammo[id] !== -1) c.ammo[id] = (c.ammo[id] ?? 0) + n;
  for (const it of SPECIALS) c.ammo[it.id] ??= 0; // always on show, greyed out without any
  c.quickBar = p.loadout.quickBar.filter((id) => c.ammo[id] !== undefined);
  c.weaponId = c.quickBar.find((id) => c.ammo[id] !== 0) ?? 'bazooka';
  return c;
}

const BOT_NAMES = ['Pip', 'Rumble', 'Nibs', 'Sprocket', 'Muddle', 'Bramble', 'Clank', 'Fidget'];
const BOT_COLORS = ['#7d8a96', '#9a6a5a', '#7a6e8a', '#6f8a72', '#a8946a'];

export function createBot(difficulty: Exclude<Difficulty, 'boss'>, seed: number, level: number): Character {
  const hp = { easy: 130, medium: 165, hard: 200 }[difficulty] + level * 8; // in step with the hero (170 HP at level 1)
  const stats: CharacterStats = { maxHp: hp, armor: difficulty === 'hard' ? 4 : 0, damageMult: { easy: 0.8, medium: 0.95, hard: 1.05 }[difficulty], critChance: 0.05, mobility: 1 };
  const name = BOT_NAMES[seed % BOT_NAMES.length];
  const c = baseChar(name, 'enemy', stats, { body: BOT_COLORS[seed % BOT_COLORS.length], belly: '#ffffff', species: 'burrower', size: 15,
    mask: difficulty === 'hard' ? 'horned_helm' : difficulty === 'medium' ? 'gas_mask' : undefined });
  c.ai = { difficulty };
  const kit = ['bazooka', 'wrench', 'grenade', 'shotgun', 'hunting_rifle'];
  if (difficulty !== 'easy') kit.push('cluster_mortar', 'medkit');
  if (difficulty === 'hard') kit.push('sniper', 'poison_grenade');
  for (const id of kit) c.ammo[id] = getItem(id)!.weapon!.uses;
  c.quickBar = Object.keys(c.ammo);
  return c;
}

export function createBoss(def: BossDef): Character {
  // every boss wears its own trophy mask (the one you win from it) and gets that mask's stats
  const mask = getItem(def.maskId);
  const ms = mask?.stats ?? {};
  const stats: CharacterStats = { maxHp: def.baseHp + (ms.hp ?? 0), armor: def.armor + (ms.armor ?? 0), damageMult: def.damageMult + (ms.damage ?? 0), critChance: 0.05 + (ms.critChance ?? 0), mobility: 0.8 };
  const c = baseChar(def.name, 'enemy', stats, { body: def.body, belly: def.belly, species: def.species, size: 24, mask: mask ? def.maskId : undefined });
  c.ai = { difficulty: 'boss', bossId: def.id };
  if (def.noDrown) c.abilities = ['no_drown'];
  if (def.swimOnce) c.abilities.push('swim_escape');
  if (def.plating) { c.stats.armor = def.plating + (ms.armor ?? 0); c.plating = c.stats.armor; }
  for (const w of def.weapons) c.ammo[w] = -1;
  if (c.ammo.airstrike === -1) c.ammo.airstrike = 2; // Nyx: two airstrikes a battle
  c.ammo.medkit = 0;
  c.quickBar = [...def.weapons];
  c.weaponId = def.weapons[0];
  // bosses are the same races players can pick: they get that race's passives, plus their weight
  const passives: PassiveEffect[] = [{ id: 'knockback_resist', value: 0.6, text: 'Heavy' }, ...racePassives(def.species)];
  if (mask?.passiveEffect) passives.push({ ...mask.passiveEffect });
  if (def.dodge) passives.push({ id: 'dodge', value: def.dodge, text: `${Math.round(def.dodge * 100)}% chance to dodge` });
  c.passives = passives;
  return c;
}

export function createMinion(def: BossDef, dmgMult: number, n: number): Character {
  const m = def.minion;
  const stats: CharacterStats = { maxHp: m.hp, armor: 0, damageMult: dmgMult * 0.8, critChance: 0.03, mobility: 1 };
  const c = baseChar(`${m.name} ${n}`, 'enemy', stats, { body: m.body, belly: '#ffffff', species: m.species, size: 13 });
  c.ai = { difficulty: 'medium' };
  c.passives = racePassives(m.species);
  for (const w of m.weapons) c.ammo[w] = -1;
  c.quickBar = [...m.weapons];
  c.weaponId = m.weapons[0];
  return c;
}

export const passiveValue = (c: Character, id: PassiveEffect['id']): number =>
  c.passives.reduce((s, p) => (p.id === id ? s + p.value : s), 0);

/** Ward totem planted by a boss: no weapons, never takes a turn, the boss is warded while it stands. */
export function createTotem(def: BossDef, n: number, hp: number): Character {
  const stats: CharacterStats = { maxHp: hp, armor: 0, damageMult: 0, critChance: 0, mobility: 0 };
  const c = baseChar(`Ward Totem ${n}`, 'enemy', stats, { body: '#6a6a7a', belly: '#b8f0ff', species: 'stoneborn', size: 22 }); // hitbox covers most of the carved pole
  c.ai = { difficulty: 'medium' };
  c.totem = true;
  c.passives = [{ id: 'knockback_resist', value: 0.5, text: 'Heavy' }];
  return c;
}
