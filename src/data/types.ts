// Core data models shared by every system (catalog, combat, AI, RPG, UI).

import type { ChestId } from './chestSettings';
export type ItemCategory = 'weapon' | 'mask' | 'artifact' | 'material';
export type WeaponSubCategory = 'close_range' | 'special' | 'long_range';

export interface Cost {
  coins?: number;
  gems?: number;
}

/** Additive stat deltas. Percent-like stats are fractions (0.05 = +5%). */
export interface StatBlock {
  hp?: number;
  armor?: number;
  /** damage multiplier delta, e.g. 0.1 = +10% damage */
  damage?: number;
  critChance?: number;
  /** walk speed multiplier delta */
  mobility?: number;
}

/** Passive hook ids resolved by combat/passives.ts */
export type PassiveId =
  | 'poison_immune'
  | 'heal_bonus'
  | 'aim_assist'
  | 'lifesteal'
  | 'knockback_resist'
  | 'jump_bonus'
  | 'freeze_resist'
  | 'thorns'
  | 'burn_immune'
  /** fraction of poison damage blocked (0.5 = 50%) */
  | 'poison_resist'
  /** fraction of fire/burning damage blocked */
  | 'burn_resist'
  /** chance to avoid a hit completely */
  | 'dodge'
  // chest items (numbers: data/chestItemSettings.ts); each is the whole ability of its item
  | 'natures_mend' | 'guiding_light' | 'rebirth' | 'ghost_fire';

export interface PassiveEffect {
  id: PassiveId;
  /** strength, meaning depends on the passive (fraction or flat) */
  value: number;
  text: string;
}

/** How a weapon behaves once fired. Each kind has a behaviour in weapons/registry.ts */
export type WeaponKind =
  | 'melee'
  | 'pellets' // shotgun family: several fast projectiles in a cone
  | 'bullet' // rifle/sniper: one very fast projectile (swept collision)
  | 'grenade' // bouncy, fused
  | 'mortar' // explodes on impact, may split into bomblets
  | 'rocket' // wind-affected, explodes on impact
  | 'homing'
  | 'airstrike' // targeted: drops bombs on a clicked x
  | 'meteors' // targeted: Meteor Shower (game/meteorShower.ts), numbers in physics/meteorSettings.ts
  | 'magnet' // Magnet Bomb: bounces once, sticks, pulls everything in and explodes (game/specials.ts)
  | 'swap' // Swap Ray: trades places with the first thing it hits (game/specials.ts)
  | 'jetpack' // utility: flight fuel this turn
  | 'heal'
  | 'shield'
  | 'bunker' // builds terrain around the user
  | 'grapple' // ninja rope: swing, does not end the turn
  | 'hammer' // melee: hits for 20% of the target's health (60..250) and sinks them into the ground
  | 'dynamite' // dropped at your feet, fused; you get the fuse time to run
  | 'molotov' // thrown, bursts on impact and leaves burning ground
  | 'barrel' // placed on the ground near you: rolls, burns and explodes (game/oilBarrels.ts)
  | 'drill'; // tunnels forward for a few seconds, steer up/down

export type StatusId = 'poison' | 'frozen' | 'shield' | 'armored' | 'burning' | 'oiled' | 'wet';

export interface WeaponSpec {
  kind: WeaponKind;
  damage: number;
  /** explosion radius in px (0 = no crater) */
  radius: number;
  /** speed in px/s at full power */
  speed: number;
  /** multiplier on wind response (rockets 1, bullets ~0) */
  windFactor: number;
  gravityFactor: number;
  knockback: number;
  /** for pellets/cluster: number of sub projectiles */
  count?: number;
  spreadDeg?: number;
  fuseSec?: number;
  /** how much of the damage is lost at the edge of the blast (default 0.55) */
  falloff?: number;
  /** whoever throws it can't move any more this turn */
  rooted?: boolean;
  bounciness?: number;
  /** cluster: bomblets spawned on detonation */
  cluster?: { count: number; damage: number; radius: number };
  status?: { id: StatusId; turns: number; value: number };
  /** lingering cloud (poison) */
  cloud?: { radius: number; turns: number; damage: number };
  /** extra damage at long range: + this fraction at 1200 px or more (sniper, railgun) */
  rangeBonus?: number;
  /** count the distance actually flown (homing missile) instead of the straight line */
  rangeByPath?: boolean;
  /** gas only: no blast, no crater, no knockback, just the cloud */
  gasOnly?: boolean;
  /** shock chain to nearby enemies */
  chain?: { range: number; damage: number };
  /** shots per turn before the turn ends (Hunting Rifle: 2) */
  shots?: number;
  /** fraction of the target's armor ignored (0.1 = 10%) */
  armorPierce?: number;
  /** ignore terrain (railgun) */
  piercing?: boolean;
  /** power fixed (bullets, melee) instead of charged */
  fixedPower?: boolean;
  /** something falls from the sky on a spot the player clicks (game/targeting.ts) */
  targeted?: boolean;
  /** molotov: burning patches left on the ground */
  fire?: { patches: number; spread: number; dps: number; secs: number };
  /** heal/shield amount, jetpack fuel */
  amount?: number;
  /** most uses per battle you can buy (default 4) */
  maxUses?: number;
  /** uses per battle you get with the first purchase (default 1); extra purchases add 1 each */
  startUses?: number;
  /** uses per battle once owned; -1 = unlimited. Better (pricier) items allow more uses. */
  uses: number;
  /** marks the weapon as costing the whole turn (false: utility you can combine with a shot) */
  endsTurn: boolean;
}

/** 'weapon': every weapon has its own picture in src/assets/weapons, found by its id. */
export type IconKind =
  | 'weapon'
  | 'mask_gas' | 'mask_medic' | 'mask_visor' | 'mask_horn' | 'mask_crown' | 'fang' | 'core' | 'feather' | 'gem' | 'scrap'
  | 'crystal' | 'toxin' | 'eye' | 'skull' | 'mask_goggles' | 'mask_feathers' | 'mask_mech' | 'mask_hood' | 'mask_plague' | 'mask_warlord'
  | 'mask_panama' | 'mask_samurai' | 'idol_blood' | 'core_titan' | 'coin' | 'gemstone' | 'heart' | 'statpoint' | 'powder' | 'wire'
  | 'hide' | 'oil' | 'mask_phoenix' | 'mask_skull' | 'staff' | 'lantern';

export interface Item {
  id: string;
  name: string;
  category: ItemCategory;
  subCategory?: WeaponSubCategory;
  cost: Cost;
  requiredLevel: number;
  stats: StatBlock;
  passiveEffect?: PassiveEffect;
  description: string;
  icon: IconKind;
  /** main colour used by icons and in-world drawing */
  color: string;
  weapon?: WeaponSpec;
  /** not sold in the shop (crafted, found or boss reward only) */
  shopHidden?: boolean;
  /** a chest-only weapon: every copy is used up when fired, and only one of these can be used a turn */
  special?: boolean;
  /** a mask or artifact that only chests give, for CHESTS.exclusiveHours */
  chestOnly?: boolean;
  /** boss trophy masks: hours the reward lasts */
  timedHours?: number;
}

export interface Recipe {
  id: string;
  output: string;
  /** items you must own (the new item replaces them) */
  inputs: string[];
  coins: number;
  requiredLevel: number;
}

// ---------- Characters ----------

export type Team = 'player' | 'enemy';
export type RaceId = 'burrower' | 'felid' | 'bogling' | 'delver' | 'stoneborn' | 'corvid' | 'wyrmling';

/** Movement abilities a race can grant (handled by physics/character + battle). */
export type RaceAbility = 'wall_climb' | 'flight' | 'glide' | 'dig' | 'swim_escape' | 'super_jump' | 'no_drown';

export type PerkIcon = 'hp' | 'armor' | 'damage' | 'crit' | 'steady' | 'star' | 'climb' | 'jump' | 'water' | 'poison' | 'dig' | 'ice' | 'glide' | 'aim' | 'fly' | 'fire';

export interface RaceDef {
  id: RaceId;
  name: string;
  /** level at which the race can be purchased */
  unlockLevel: number;
  cost: Cost;
  stats: StatBlock;
  passives: PassiveEffect[];
  abilities: RaceAbility[];
  /** 2-3 notes on the Races screen, each with its picture from assets/races/icons */
  perks: { icon: PerkIcon; text: string }[];
  look: { body: string; belly: string; species: CharacterLook['species'] };
  lore: string;
}

export interface CharacterStats {
  maxHp: number;
  armor: number;
  damageMult: number;
  critChance: number;
  mobility: number;
}

export interface StatusEffect {
  id: StatusId;
  turns: number;
  value: number;
  /** burning: lit by this character's Ghost Fire (green flames, exact damage) */
  ghost?: string;
}

export type Difficulty = 'easy' | 'medium' | 'hard' | 'boss';

export interface Rope {
  state: 'flying' | 'attached';
  /** hook head while flying */
  hx: number; hy: number; hvx: number; hvy: number;
  /** where the hook was fired from (its range is measured from here) */
  ox: number; oy: number;
  /** wrap points; last one is the active pivot. side = which way the rope bent when it wrapped */
  anchors: { x: number; y: number; side?: number }[];
  /** free length from the active pivot */
  length: number;
  /** seconds until the rope may creak again */
  creakT?: number;
}

export interface CharacterLook {
  body: string;
  belly: string;
  mask?: string; // mask item id
  size: number; // radius in px
  /** visual archetype */
  species: 'burrower' | 'felid' | 'bogling' | 'delver' | 'stoneborn' | 'corvid' | 'wyrmling' | 'scientist' | 'shaman' | 'mech' | 'shadow' | 'drone' | 'grunt';
  /** held artifact item id (for portraits) */
  artifact?: string;
}

/** Live combatant inside a battle. */
export interface Character {
  id: string;
  name: string;
  team: Team;
  x: number; // feet position
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  facing: 1 | -1;
  hp: number;
  stats: CharacterStats;
  passives: PassiveEffect[];
  statuses: StatusEffect[];
  alive: boolean;
  /** boss ward totem: never takes a turn; the boss is warded while one stands */
  totem?: boolean;
  /** GR-1ND plating: starting armor (5% of it is lost per hit) */
  plating?: number;
  /** highest y reached while airborne (for fall damage) */
  fallStartY: number;
  aimAngle: number; // radians, 0 = facing direction horizontal, + = up
  power: number; // 0..1
  /** uses left this battle per weapon id (-1 unlimited) */
  ammo: Record<string, number>;
  quickBar: string[];
  weaponId: string;
  look: CharacterLook;
  ai?: { difficulty: Difficulty; bossId?: string };
  jetFuel: number;
  /** held artifact (drawn in hand) */
  artifact?: string;
  rope?: Rope;
  /** battle clock when the rope was last let go, until the character lands */
  releasedAt?: number;
  /** race movement abilities */
  abilities: RaceAbility[];
  /** backflip spin angle in radians while airborne (undefined = not flipping) */
  spin?: number;
  /** path of a backflip until it lands: way (screen direction), seconds in the air, LEFT/RIGHT held this tick */
  flip?: { dir: -1 | 1; t: number; steer: -1 | 0 | 1; /** share of the turning done, 0 to 1 */ done: number; /** full turns, chosen at the launch */ turns: number };
  /** bogling water escape already used this battle */
  swimUsed?: boolean;
  /** Phoenix Mask: Rebirth already used this battle */
  rebirthUsed?: boolean;
  /** what chest items did this battle, by ability (stats logger): HP healed or damage dealt */
  abilityUse?: Partial<Record<PassiveId, { times: number; amount: number }>>;
  /** clinging to a wall (felid), -1/1 = wall side */
  cling?: -1 | 1;
  /** Felid climbing mode: stuck to a surface. (px,py) = contact point, (nx,ny) = surface normal pointing out of the ground */
  climb?: { px: number; py: number; nx: number; ny: number; d: number };
  /** bending the knees before a jump: seconds left, and whether it is a backflip */
  crouch?: { t: number; back: boolean };
  /** in the air because of its own jump, which plays faster than a fall */
  leap?: boolean;
  /** a Magnet Bomb is pulling it this tick (only for its picture) */
  dragged?: boolean;
  /** time of the last jump press (double-tap detection) and where the character stood */
  lastJumpAt?: number;
  jumpFrom?: { x: number; y: number; grounded: boolean };
  /** jetpack item active this turn (flight without leaving the ground first) */
  jetItem?: boolean;
  /** drill in progress: seconds left and world heading (radians, 0 = right, +y down) */
  drill?: { t: number; angle: number; carveT: number; vy?: number };
  /** seconds of burning left (molotov fire) and the per-second tick accumulator */
  burnT?: number;
  /** px/s: gliding over spilled ink */
  slide?: number;
  burnAcc?: number;
  /** who lit the fire (credited with the burn damage) */
  burnBy?: string;
  /** set on fire by burning oil (whose barrel it was), or thrown by its blast and not landed yet (for the achievement) */
  oilBurn?: 'player' | 'other';
  barrelBlown?: boolean;
  /** ms since last hurt (for flash) */
  hurtT: number;
}

// ---------- Terrain ----------

export interface TerrainTheme {
  /** colours of the clouds at the bottom of a map without water, back to front (default: white) */
  mist?: [string, string, string];
 
  id: string;
  name: string;
  sky: [string, string];
  far: string;
  mid: string;
  dirt: [string, string];
  rim: string;
  grass: string;
  water: string;
  stone: string;
}

// ---------- Bosses / Map ----------

export type BossAbilityKind = 'summon' | 'armor' | 'telegraph_barrage' | 'heal' | 'teleport' | 'poison_rain'
  /** raises the water for the rest of the fight */
  | 'flood'
  /** storm winds for the next round */
  | 'gale';

export interface BossAbility {
  kind: BossAbilityKind;
  /** phase index (0-based) from which it may be used */
  fromPhase: number;
  cooldown: number;
  value: number;
  text: string;
}

export interface BossDef {
  id: string;
  /** trophy mask granted for 24h when beaten */
  maskId: string;
  damageMult: number;
  name: string;
  title: string;
  species: CharacterLook['species'];
  body: string;
  belly: string;
  baseHp: number;
  armor: number;
  weapons: string[];
  /** HP fractions where phases begin, e.g. [0.66, 0.33] */
  phases: number[];
  abilities: BossAbility[];
  minion: { name: string; hp: number; weapons: string[]; species: CharacterLook['species']; body: string };
  /** the hand-made map (src/maps) of the fight */
  map: string;
  /** climbs back out of the water instead of drowning */
  noDrown?: boolean;
  /** survives one fall into the water per battle (leaps back out) */
  swimOnce?: boolean;
  /** Old Moss: a one-hit ward totem appears somewhere on the map every 2nd boss turn */
  wardTotems?: boolean;
  /** GR-1ND: starts with this much armor, losing 5% of it per hit; poison and fire only strip plating */
  plating?: number;
  /** Nyx: teleports away if a hero is close after its turn */
  blinkAway?: boolean;
  /** chance to dodge a hit completely */
  dodge?: number;
}

export interface Reward {
  coins: number;
  gems: number;
  xp: number;
  materials: Record<string, number>;
  /** chance-based drop of an item id */
  drop?: { itemId: string; chance: number };
}

export interface BossNode {
  id: string;
  bossId: string;
  x: number; // map position 0..1
  y: number;
  requires?: string; // node id that must be beaten
  requiredLevel: number;
  reward: Reward;
}

// ---------- Save / profile ----------

export interface OwnedItem {
  itemId: string;
  /** epoch ms when a timed item (boss mask) expires */
  expiresAt?: number;
  /** limited weapons: uses per battle bought so far (1..4) */
  uses?: number;
  /** Forge tier for masks and artifacts (0..10) */
  tier?: number;
  /** failed Forge attempts in a row (each adds 10% to the next try) */
  forgeFails?: number;
  /** Forge bonus rolls (slots open at +3, +6, +9) */
  affixes?: { id: 'hp' | 'armor' | 'damage' | 'crit' | 'lifesteal' | 'heal' | 'poison' | 'fire'; value: number }[];
  /** set when this item was upgraded at the Workbench into another item (no longer usable) */
  replacedBy?: string;
}

export interface Profile {
  version: number;
  name: string;
  level: number;
  xp: number;
  statPoints: number;
  allocated: { hp: number; armor: number; damage: number; mobility: number };
  race: RaceId;
  /** purchased races */
  races: RaceId[];
  /** achievement id -> tiers claimed (0..3) */
  achievements: Record<string, number>;
  coins: number;
  gems: number;
  materials: Record<string, number>;
  inventory: Record<string, OwnedItem>;
  loadout: {
    mask: string | null; artifact: string | null; quickBar: string[];
    /** what was worn before a chest item, latest last: it comes back when the chest item's time is up */
    before?: { mask?: string[]; artifact?: string[] };
  };
  /** node id -> times beaten */
  progress: Record<string, number>;
  settings: { sound: boolean; debug: boolean; keys: Record<string, string>; /** admin: every boss open, whatever your level */ allBosses?: boolean; /** weapons whose first-time hint has been read */ hints?: string[] };
  stats: ProfileStats;
  /** arena tokens: battle tokens (1 per fight, refill 1 per 15 min, max 10) */
  tokens: { battle: number; battleAt: number; day: string; /** co-op boss wins left today */ coop: number };
  /** bot matches won in a row */
  streak: { wins: number };
  /** bosses beaten on that local day ("2026-12-21"), by node id: beating one again the same day pays less */
  bossDay?: { day: string; won: string[] };
  /** anti-farming: short losses in a row, and losses that paid coins today */
  lossGuard?: { shortRun: number; day: string; paid: number };
  /** unopened chest keys by chest */
  keys: Record<ChestId, number>;
  /** single-use weapons won from chests: weapon id -> how many are left */
  specials: Record<string, number>;
  /** the Chest Island's unlock animation has been shown */
  chestIslandSeen?: boolean;
  /** level-up not yet shown on the main menu */
  pendingLevelUp?: { from: number; to: number; statPoints: number; hp: number; coins: number; gems: number };
}

/** Lifetime counters used by achievements. */
export interface ProfileStats {
  wins: number; losses: number; shots: number;
  kills: number; bossKills: number; damage: number; crates: number; ropes: number;
  crafted: number; flawless: number; bigHits: number;
  /** enemies knocked out by oil barrels */
  barrelKills: number;
}
