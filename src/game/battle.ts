/**
 * Battle state machine + combat resolution. Advanced only via update(DT) at a
 * fixed timestep by the game loop. Rendering/UI read its state; they never mutate it
 * except through the public command methods (move/jump/aim/fire...).
 */
import type { BossDef, Character, Difficulty, StatusEffect, TerrainTheme, WeaponSpec } from '../data/types';
import { getItem, isWeapon } from '../data/items';
import { BOSSES } from '../data/bosses';
import { TerrainMask } from '../terrain/mask';
import { pickSpawns } from '../terrain/generator';
import { findGroundY } from '../terrain/collision';
import { THEMES } from '../terrain/themes';
import { getMap, mapForSeed, mapSpawns, mapTerrain, type GameMap } from '../maps';
import { PHYS } from '../physics/constants';
import { launchVelocity } from '../physics/ballistics';
import { stepProjectile, type Projectile, type ProjectileWorld } from '../physics/projectile';
import { aimWorldAngle, applyKnockback, climbRotation, climbStep, jump, startClimb, stepCharacter, stepSpin, walk } from '../physics/character';
import { fireHook, releaseRope, stepRope, type RopeInput } from '../physics/rope';
import { JUMP_PACE } from '../physics/jumpSettings';
import { ROPE } from '../physics/ropeSettings';
import { ROPE_START, ropeFlags, ropeLevel, type Flag } from '../terrain/ropeLevel';
import { addBarrel, ageOil, barrelAt, barrelSpot, beingPlaced, blastBarrels, fireOnWater, groundChanged, knockBarrels, spill, updateBarrels, type Oil, type OilBarrel } from './oilBarrels';
import { isWet, updatePuddles } from './puddles';
import { countAbility, ghostFire, naturesMend, rebirth, windShare, type AbilityEvent } from './chestAbilities';
import { landOnInk, onInk, stepSlide } from './slippery';
import { MISSILE_POWER, targetKind, targetSpot, type Dir, type Spot, type Target } from './targeting';
import { RAID_DELAY, raidDropping, updateRaids, type AirRaid } from './airRaid';
import { bombSounds, fireSwapRay, specialBlast, SPECIAL_IDS, updateMagnets } from './specials';
import { SPECIAL_LEVEL, SPECIAL_START, specialLevel } from '../terrain/specialLevel';
import { ageEmbers, meteorLanded, METEOR_ID, startShower, updateEmbers, updateShower, type Ember, type MeteorShower } from './meteorShower';
import { METEOR } from '../physics/meteorSettings';
import { METEOR_LEVEL, METEOR_START, meteorLevel } from '../terrain/meteorLevel';
import { BARREL } from '../physics/barrelSettings';
import { BARREL_LEVEL, BARREL_START, barrelLevel } from '../terrain/barrelLevel';
import { BACKFLIP_SPOTS, backflipLevel } from '../terrain/backflipLevel';
import { clamp, deg, normalize } from '../math/vec';
import { resetCharIds, createBoss, createBot, createHero, createMinion, createTotem, passiveValue } from './factory';
import type { Profile } from '../data/types';
import { BotController } from '../ai/controller';

export type Phase = 'start' | 'aim' | 'flight' | 'retreat' | 'settle' | 'over';

export interface BattleSetup {
  mode: 'arena' | 'boss';
  seed: number;
  difficulty: Exclude<Difficulty, 'boss'>;
  bossId?: string;
  nodeId?: string;
  bots?: number;
  /** hand-made map (src/maps), used by tests and tools; players can't choose, the random seed picks one */
  mapId?: string;
  /** online co-op: the friend's profile (their hero joins the player team, turns go host, friend, boss) */
  coop?: { guest: Profile };
  /** when the fight was set up (serverNow): what is worn is checked against this, so both co-op games agree. Now if left out */
  startedAt?: number;
  /** false: the abilities of chest masks and artifacts do nothing (for ranked and tournament fights) */
  chestAbilities?: boolean;
  /** a practice level: no rewards, and a knock-out only puts you back at the start. true = rope practice, 'barrels' = the barrel test level, 'backflip' = the backflip test level, 'meteors' = the meteor test level, 'specials' = the chest weapon test level */
  practice?: boolean | 'barrels' | 'backflip' | 'meteors' | 'specials';
}

/** The rope practice level (Settings > Rope practice). */
export const ROPE_PRACTICE: BattleSetup = { mode: 'arena', seed: 1, difficulty: 'easy', practice: true };

/** The barrel test level (Settings > Barrel test). */
export const BARREL_TEST: BattleSetup = { mode: 'arena', seed: 1, difficulty: 'easy', practice: 'barrels' };

/** The backflip test level (Settings > Backflip test). */
export const BACKFLIP_TEST: BattleSetup = { mode: 'arena', seed: 1, difficulty: 'easy', practice: 'backflip' };

/** The meteor test level (Settings > Meteor test). */
export const METEOR_TEST: BattleSetup = { mode: 'arena', seed: 1, difficulty: 'easy', practice: 'meteors' };

/** The test level of the chest weapons (Settings > Chest weapon test). */
export const SPECIAL_TEST: BattleSetup = { mode: 'arena', seed: 1, difficulty: 'easy', practice: 'specials' };
/** Copies of each chest weapon in the test level, filled up again when they are gone. */
const TEST_STACK = 4;

/** Test levels with dummies: where they stand, and where you start. */
const DUMMY_LEVELS: Record<string, { dummies: { x: number; y: number }[]; start: { x: number; y: number } }> = {
  barrels: { dummies: BARREL_LEVEL.dummies, start: BARREL_START },
  meteors: { dummies: METEOR_LEVEL.dummies, start: METEOR_START },
  specials: { dummies: SPECIAL_LEVEL.dummies, start: SPECIAL_START },
};

/** Co-op bosses are tougher versions of the solo bosses. */
export const COOP_BOSS = { hp: 1.8, armor: 6, damage: 1.15 };

/** Network log the host fills for the friend's screen (particle bursts and terrain edits since the last snapshot). */
export interface NetOut { fx: [number, number, number, string, number, Particle['kind']][]; terrain: TerrainEvent[]; sounds: SoundEvent[] }

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; g: number; kind?: 'smoke' | 'spark' | 'debris' | 'bubble' }
export interface Floater { x: number; y: number; text: string; color: string; t: number; big?: boolean }
export interface Cloud { x: number; y: number; r: number; turns: number; damage: number; ownerId: string }
export interface Telegraph { x: number; radius: number; count: number; damage: number; ownerId: string }
export interface Crate { id: number; x: number; y: number; vy: number; landed: boolean; chute: boolean; loot: Record<string, number>; dead?: boolean }
export interface Hazard { id: number; kind: 'barrel' | 'mine'; x: number; y: number; vy: number; /** seconds until it goes off (0 = quiet) */ fuse: number }
export interface Bolt { x0: number; y0: number; x1: number; y1: number; t: number }
export type TerrainEvent = { type: 'carve' | 'add'; x: number; y: number; r: number; inner?: number; half?: 'top' | 'bottom' };
export type SoundEvent = 'boom' | 'small_boom' | 'shoot' | 'gun' | 'swing' | 'hurt' | 'jump' | 'splash' | 'heal' | 'shield' | 'zap' | 'freeze' | 'turn' | 'win' | 'lose' | 'bounce' | 'click' | 'phase' | 'anvil' | 'rope_fire' | 'rope_thunk' | 'rope_creak' | 'rope_whoosh'
  | 'barrel_place' | 'barrel_ping' | 'barrel_clang' | 'barrel_whoosh' | 'barrel_boom' | 'tick'
  | 'meteor_rumble' | 'meteor_whistle' | 'meteor_boom' | 'fire_crackle' | 'radio' | 'planes' | 'magnet_hum' | 'magnet_boom' | 'swap_zwip' | 'swap_miss' | 'titan_clunk' | 'titan_tick' | 'titan_boom' | 'key_turn' | 'chest_open' | 'fanfare';

/** What the renderer needs to show a weapon being used. Pictures only: nothing in the fight reads it. */
export type WeaponEvent = { kind: 'swing' | 'shot' | 'throw' | 'use'; charId: string; weaponId: string }
  | { kind: 'impact'; x: number; y: number; weaponId: string; melee?: boolean; /** size of the explosion */ blast?: number }
  /** the Swap Ray, and the two places that were traded (`hit` false: it was wasted) */
  | { kind: 'swap'; weaponId: string; x0: number; y0: number; x1: number; y1: number; a: { x: number; y: number }; b: { x: number; y: number }; hit: boolean };
/** Fired from a gun or a launcher (not thrown or dropped): these fly faster. */
const FIRED = new Set<WeaponSpec['kind']>(['pellets', 'bullet', 'rocket', 'homing']);
/** Shots that show their own impact. */
const SHOWS_IMPACT = new Set<WeaponSpec['kind']>(['pellets', 'bullet', 'rocket', 'homing', 'molotov', 'grenade', 'mortar', 'dynamite', 'magnet']);

export interface BossState { def: BossDef; charId: string; phase: number; cooldowns: Record<string, number>; minionCount: number }

/** generated boss ground */
const W = 2600, H = 1300, WATER = 1235;

/** A hit from this far away is a trick shot. */
const TRICK_DISTANCE = 900;

/** Barrels and mines on hand-made maps. They hurt everyone the same, whoever set them off. */
export const HAZARD_BLAST = { barrel: { damage: 45, radius: 58, knockback: 330 }, mine: { damage: 35, radius: 44, knockback: 300 } };

/** Supply crate material odds (sum to 1). */
export const CRATE_TABLE: [string, number][] = [['scrap', 0.24], ['toxin', 0.14], ['crystal', 0.12], ['powder', 0.13], ['wire', 0.1], ['hide', 0.08], ['oil', 0.08], ['ember', 0.05], ['storm', 0.03], ['core', 0.03]];

/** War Hammer: 35% of the target's current health, never below 60 or above 280. */
export const hammerDamage = (hp: number): number => Math.round(clamp(hp * 0.35, 60, 280));

/** Fraction of poison damage a character blocks (1 = immune). */
export const poisonResist = (c: Character): number => (passiveValue(c, 'poison_immune') > 0 ? 1 : clamp(passiveValue(c, 'poison_resist'), 0, 1));
/** Fraction of fire damage a character blocks (1 = immune). */
export const burnResist = (c: Character): number => (passiveValue(c, 'burn_immune') > 0 || passiveValue(c, 'ghost_fire') > 0 ? 1 : clamp(passiveValue(c, 'burn_resist'), 0, 1));
/** Toxic clouds: damage to anyone who starts their turn inside one (once per turn, however many overlap). */
export const CLOUD_DAMAGE = 50;
/** Damage the boss still takes while a ward totem stands. */
export const WARD_FACTOR = 0.35;
/** How high the water can rise in total. */
export const FLOOD_MAX = 120;
/** Starting water line. */
export const WATER_START = WATER;

/** Which way round the surface (1 or -1) moves the climber towards screen direction `dir`. */
function climbDir(cl: NonNullable<Character['climb']>, dir: -1 | 1): number {
  // tangent for d=1 is the normal turned 90 degrees clockwise on screen
  const tx = -cl.ny;
  if (Math.abs(tx) > 0.3) return Math.sign(tx) === dir ? 1 : -1;
  // on a wall: pressing towards the wall climbs up, away from it climbs down
  const ty = cl.nx; // tangent y for d=1
  const towardWall = dir === -Math.sign(cl.nx);
  return towardWall === (ty < 0) ? 1 : -1;
}

export class Battle {
  readonly setup: BattleSetup;
  readonly width: number;
  readonly height: number;
  /** hand-made map of this fight (boss fights still use generated ground until all 13 maps exist) */
  readonly map: GameMap | undefined;
  /** water line at the start; far below the map when there is no water */
  readonly waterStart: number;
  /** water line (bosses can flood it higher) */
  waterLevel: number;
  /** storm winds: turns left */
  galeTurns = 0;
  /** boss turns taken (Old Moss raises a totem every 4th) */
  bossTurns = 0;
  private totemCount = 0;
  readonly theme: TerrainTheme;
  readonly terrain: TerrainMask;
  chars: Character[] = [];
  projectiles: Projectile[] = [];
  particles: Particle[] = [];
  weaponEvents: WeaponEvent[] = [];
  /** chest item abilities going off, for the renderer */
  abilityEvents: AbilityEvent[] = [];
  floaters: Floater[] = [];
  clouds: Cloud[] = [];
  /** molotov flames on the ground */
  fires: { x: number; y: number; r: number; t: number; ownerId: string; dps: number; secs: number }[] = [];
  /** W/S steering for the drill this tick (-1 up, 1 down) */
  drillSteer = 0;
  telegraphs: Telegraph[] = [];
  bolts: Bolt[] = [];
  graves: { x: number; y: number; name: string }[] = [];
  crates: Crate[] = [];
  /** explosive barrels and mines */
  hazards: Hazard[] = [];
  /** placed oil barrels, and the oil they spill (oilBarrels.ts) */
  barrels: OilBarrel[] = [];
  oils: Oil[] = [];
  placedThisTurn = 0;
  /** the Meteor Shower going on, and the embers on the ground (meteorShower.ts) */
  shower: MeteorShower | null = null;
  /** airstrikes on their way (airRaid.ts) */
  raids: AirRaid[] = [];
  /** the spot a player clicked for a strike; it blinks until the strike arrives. `top` = height of the click */
  mark: { x: number; y: number; t: number } | null = null;
  embers: Ember[] = [];
  /** the direction walked on spilled ink this tick */
  private slideDir: -1 | 0 | 1 = 0;
  /** how often each character used each weapon, by id (stats logger) */
  weaponUses: Record<string, Record<string, number>> = {};
  /** chest weapons fired this turn (one is the limit) */
  specialsThisTurn = 0;
  /** a Titan Grenade was thrown: no moving until the turn is over */
  rooted = false;
  /** test levels: the wind never changes */
  steadyWind: number | null = null;
  /** the weapon to go back to after placing a barrel */
  private beforeBarrel = '';
  /** a player's oil barrel is dealing the damage right now */
  byBarrel = false;
  /** test levels: the dummies take turns and fight back */
  sparring = false;
  /** materials the player picked up from supply crates this battle */
  loot: Record<string, number> = {};
  /** grappling-hook input for the active character, set each tick by the UI */
  ropeInput: RopeInput = { swing: 0, climb: 0 };
  terrainEvents: TerrainEvent[] = [];
  sounds: SoundEvent[] = [];
  banner: { text: string; t: number; color: string } | null = null;
  shake = 0;
  wind = 0;
  phase: Phase = 'start';
  timer: number = PHYS.TURN_TIME;
  phaseT = 0;
  currentId = '';
  turnNo = 0;
  /** turns each character has had, by id (rewards for a loss depend on how long the player lasted) */
  turnsBy: Record<string, number> = {};
  /** the player gave up (Forfeit in the pause menu) */
  forfeited = false;
  result: 'win' | 'lose' | null = null;
  boss: BossState | null = null;
  rng: () => number;
  rngA = 0;
  /** every terrain edit since the start (co-op resync rebuilds the ground from it) */
  terrainLog: TerrainEvent[] = [];
  ai: BotController;
  /** last AI aim for the debug overlay */
  aiDebug: { points: { x: number; y: number }[]; impact: { x: number; y: number } | null; target: { x: number; y: number } | null } = { points: [], impact: null, target: null };
  /** jetpack thrust requested this tick by the active character */
  thrust: -1 | 0 | 1 | 2 = 0;
  charging = false;
  stats = { damageDealt: 0, damageTaken: 0, shots: 0, kills: 0, bossKilled: false, crates: 0, ropes: 0, bigHits: 0, barrelKills: 0, bestShot: 0, trickShots: 0 };
  /** the player's last shot, for bestShot and trickShots: damage so far, fired in mid-air or from the rope, already counted */
  private lastShot = { damage: 0, airborne: false, counted: false };
  /** corvid glide requested this tick (hold Up in the air) */
  glide: -1 | 0 | 1 | 2 = 0;
  private digT = 0;
  private pid = 1;
  /** the hero this screen controls (co-op: each player has their own) */
  localHeroId = '';
  /** host side of a co-op fight: what to send the friend */
  netOut: NetOut | null = null;
  /** co-op: characters still to act this round (players in order, then one enemy) */
  private roundQueue: string[] = [];
  private lastTeam: Character['team'] = 'enemy';
  private teamIdx: Record<string, number> = { player: 0, enemy: 0 };
  private turnFired = false;
  private settleT = 0;
  /** shots fired this turn with a multi-shot weapon (Hunting Rifle) */
  shotsThisTurn = 0;
  /** hooks fired this turn */
  hooksThisTurn = 0;
  /** places to reach in the rope practice level */
  flags: Flag[] = [];
  /** simulation clock in seconds */
  clock = 0;
  /** clock time of the last damage dealt to anyone (the turn waits for damage to finish) */
  private lastHurtAt = -10;
  /** the climbing character moved along the surface this tick */
  private climbMoved = false;

  constructor(setup: BattleSetup, profile: Profile) {
    this.setup = setup;
    resetCharIds();
    // mulberry32 on a field, so the state can be saved and sent (co-op resync)
    this.rngA = setup.seed >>> 0 || 0x9e3779b9;
    this.rng = () => {
      this.rngA = (this.rngA + 0x6d2b79f5) >>> 0;
      let t = this.rngA;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const bossDef = setup.bossId ? BOSSES[setup.bossId] : undefined;
    this.map = setup.practice ? undefined : getMap(bossDef?.map ?? setup.mapId) ?? mapForSeed(setup.seed);
    this.width = this.map?.width ?? W; this.height = this.map?.height ?? H;
    this.waterStart = this.waterLevel = this.map ? this.map.waterLevel ?? this.map.height + 400 : WATER;
    this.theme = THEMES[this.map?.theme ?? 'meadow'] ?? THEMES.meadow;
    this.terrain = this.freshTerrain();

    const rules = { now: setup.startedAt, chestAbilities: setup.chestAbilities };
    const hero = createHero(profile, rules);
    const heroes = [hero];
    if (setup.coop) heroes.push(createHero(setup.coop.guest, rules));
    this.localHeroId = hero.id;
    const enemies: Character[] = [];
    if (bossDef) {
      const b = createBoss(bossDef);
      if (setup.coop) {
        b.stats.maxHp = Math.round(b.stats.maxHp * COOP_BOSS.hp); b.hp = b.stats.maxHp;
        b.stats.armor += COOP_BOSS.armor; b.stats.damageMult *= COOP_BOSS.damage;
        if (b.plating) b.plating = b.stats.armor;
      }
      enemies.push(b);
      this.boss = { def: bossDef, charId: b.id, phase: 0, cooldowns: {}, minionCount: 0 };
    } else if (!setup.practice) {
      const n = clamp(setup.bots ?? 1, 1, 3);
      for (let i = 0; i < n; i++) enemies.push(createBot(setup.difficulty, setup.seed + i, profile.level));
    }
    if (setup.practice === 'barrels') {
      BARREL_LEVEL.dummies.forEach((p, i) => { const d = createBot('easy', i, 1); d.name = `Dummy ${i + 1}`; this.place(d, p); d.facing = -1; enemies.push(d); });
      this.chars = [hero, ...enemies];
      hero.quickBar = ['oil_barrel', 'hammer', 'wrench', 'shotgun', 'hunting_rifle', 'molotov', 'grenade', 'bazooka'];
      for (const id of hero.quickBar) hero.ammo[id] = -1;
      hero.weaponId = 'oil_barrel';
      this.place(hero, BARREL_START);
      for (const p of BARREL_LEVEL.barrels) addBarrel(this, this.pid++, '', p.x, p.y);
      spill(this, BARREL_LEVEL.slick.x, this.waterLevel - 4, BARREL.slick, false, true)!.turns = 99;
      this.ai = new BotController(this);
      return;
    }
    if (setup.practice === 'meteors') {
      METEOR_LEVEL.dummies.forEach((p, i) => { const d = createBot('easy', i, 1); d.name = `Dummy ${i + 1}`; this.place(d, p); d.facing = -1; enemies.push(d); });
      this.chars = [hero, ...enemies];
      hero.quickBar = [METEOR_ID, 'airstrike', 'bazooka', 'oil_barrel', 'molotov', 'bunker'];
      for (const id of hero.quickBar) hero.ammo[id] = -1;
      hero.weaponId = METEOR_ID;
      this.place(hero, METEOR_START);
      for (const p of METEOR_LEVEL.barrels) addBarrel(this, this.pid++, '', p.x, p.y);
      spill(this, METEOR_LEVEL.slick.x, METEOR_LEVEL.slick.y, BARREL.slick, false, true)!.turns = 99;
      this.steadyWind = 0;
      this.ai = new BotController(this);
      return;
    }
    if (setup.practice === 'specials') {
      SPECIAL_LEVEL.dummies.forEach((p, i) => { const d = createBot('easy', i, 1); d.name = `Dummy ${i + 1}`; this.place(d, p); d.facing = -1; enemies.push(d); });
      this.chars = [hero, ...enemies];
      hero.quickBar = [...SPECIAL_IDS, 'grenade', 'bazooka', 'grapple'];
      for (const id of hero.quickBar) hero.ammo[id] = SPECIAL_IDS.includes(id) ? TEST_STACK : -1;
      hero.weaponId = hero.quickBar[0];
      this.place(hero, SPECIAL_START);
      for (const p of SPECIAL_LEVEL.barrels) addBarrel(this, this.pid++, '', p.x, p.y);
      this.hazards.push({ id: this.pid++, kind: 'mine', ...SPECIAL_LEVEL.mine, vy: 0, fuse: 0 });
      this.steadyWind = 0;
      this.ai = new BotController(this);
      return;
    }
    this.chars = [...heroes, ...enemies];
    if (setup.practice === 'backflip') {
      hero.facing = 1;
      this.toSpot(0);
      this.ai = new BotController(this);
      return;
    }
    if (setup.practice) {
      this.flags = ropeFlags();
      hero.quickBar = ['grapple', 'dynamite', 'grenade'];
      for (const id of hero.quickBar) hero.ammo[id] = -1;
      hero.weaponId = 'grapple';
      hero.aimAngle = deg(55);
      this.place(hero, ROPE_START);
      this.ai = new BotController(this);
      return;
    }
    const at = mapSpawns(this.map!, heroes.length, enemies.length, setup.seed);
    heroes.forEach((c, i) => this.place(c, at.heroes[i]));
    enemies.forEach((c, i) => this.place(c, at.enemies[i]));
    // everyone looks at the closest opponent
    for (const [team, foes] of [[heroes, enemies], [enemies, heroes]]) for (const c of team) {
      const foe = foes.reduce((a, b) => (Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a));
      c.facing = c.x <= foe.x ? 1 : -1;
    }
    for (const kind of ['barrel', 'mine'] as const) for (const p of this.map!.hazards[`${kind}s`]) this.hazards.push({ id: this.pid++, kind, x: p.x, y: p.y, vy: 0, fuse: 0 });
    this.ai = new BotController(this);
  }

  /** Backflip test level: stand in front of ledge `i`, with the ledge behind. */
  toSpot(i: number): void {
    const c = this.hero()!;
    this.spot = i;
    c.vx = 0; c.vy = 0; c.rope = undefined; c.climb = undefined; c.flip = undefined; c.spin = undefined; c.facing = 1;
    this.place(c, BACKFLIP_SPOTS[i]);
  }
  private spot = 0;

  private place(c: Character, p: { x: number; y: number }) {
    c.x = p.x; c.y = p.y - 1; c.grounded = false; c.fallStartY = c.y;
  }

  // ------------------------------------------------------------------ queries
  current(): Character | undefined { return this.chars.find((c) => c.id === this.currentId); }
  char(id: string): Character | undefined { return this.chars.find((c) => c.id === id); }
  alive(team?: Character['team']): Character[] { return this.chars.filter((c) => c.alive && (!team || c.team === team)); }
  hero(): Character | undefined { return this.chars.find((c) => c.team === 'player'); }
  /** the hero controlled on this screen */
  localHero(): Character | undefined { return this.char(this.localHeroId) ?? this.hero(); }
  isLocalTurn(): boolean { return this.isPlayerTurn() && this.currentId === this.localHero()?.id; }
  isPlayerTurn(): boolean { const c = this.current(); return !!c && c.team === 'player' && !c.ai; }
  /** The side a player's called strike comes from, while it can still be changed: until the planes or the first meteor set off. */
  strikeDir(): Dir | null {
    if (this.phase !== 'flight' || !this.mark || !this.isPlayerTurn()) return null;
    const r = this.raids.at(-1), s = this.shower;
    if (r) return r.exact && r.t < r.delay ? r.dir : null;
    return s && s.landed === 0 && s.drops.length === s.total ? s.dir : null;
  }
  turnStrike(dir: Dir): void {
    if (this.strikeDir() === null) return;
    (this.raids.at(-1) ?? this.shower!).dir = dir;
  }
  canAim(): boolean { return this.phase === 'aim' && this.isPlayerTurn() && !this.turnFired && !this.placing(); }
  canMove(): boolean { return (this.phase === 'aim' || this.phase === 'retreat') && !!this.current() && !this.placing(); }
  /** Busy putting an oil barrel down: no walking or shooting until it stands. */
  placing(): boolean { const c = this.current(); return !!c && !!beingPlaced(this, c); }
  weaponSpec(c: Character): WeaponSpec | undefined { const it = getItem(c.weaponId); return isWeapon(it) ? it.weapon : undefined; }
  enemiesOf(c: Character): Character[] { return this.alive().filter((o) => o.team !== c.team); }
  isSolid = (x: number, y: number): boolean => this.terrain.isSolid(x, y);
  bounds() { return { width: this.width, height: this.height, waterLevel: this.waterLevel }; }

  // ------------------------------------------------------------------ commands
  move(dir: -1 | 1, dt: number): void {
    const c = this.current();
    if (!c || !this.canMove() || this.isFrozen(c)) return;
    if (c.climb) {
      // A/D follow the surface; keep the same way round while the key is held
      const cl = c.climb;
      if (!this.climbMoved && cl.d === 0) cl.d = climbDir(cl, dir);
      if (cl.d !== 0 && !climbStep(c, this.terrain, cl.d as 1 | -1, PHYS.WALK_SPEED * c.stats.mobility * dt)) this.leaveClimb(c);
      this.climbMoved = true;
      return;
    }
    if (c.flip && !c.grounded) { c.flip.steer = dir; return; } // a little control over where the backflip lands
    if (!c.grounded || c.drill) return;
    // knees bent: a running start goes on, but nothing turns it round any more
    if (c.crouch && (c.crouch.back || dir !== c.facing)) return;
    if (onInk(this, c)) { this.slideDir = dir; return; }
    const moved = walk(c, this.terrain, dir, dt);
    // Delver: tunnel through whatever blocks the way
    if (!moved && c.abilities.includes('dig')) {
      this.digT += dt;
      if (this.digT >= 0.12) {
        this.digT = 0;
        const r = c.look.size;
        const x = c.x + dir * (r * 0.5 + 6), y = c.y - r - 1;
        this.terrain.carveCircle(x, y, r + 7);
        this.pushTerrain({ type: 'carve', x, y, r: r + 7 });
        this.particlesBurst(x + dir * 6, y, 4, this.theme.dirt[0], 90, 'debris');
        c.facing = dir;
      }
    }
  }

  jump(back = false): void {
    const c = this.current();
    if (!c || !this.canMove() || c.drill) return;
    if (c.rope) { if (c.rope.state === 'attached') this.letGo(c, back); return; }
    const now = this.clock;
    // Felid: a second tap of Jump right after the first enters climbing mode
    if (c.climb) {
      // jumping off a surface leaves climbing mode
      const n = c.climb;
      this.leaveClimb(c);
      if (n.ny < -0.7) { c.grounded = true; jump(c, back, passiveValue(c, 'jump_bonus')); }
      else { c.vx = n.nx * 230; c.vy = n.ny * 230 - 60; c.fallStartY = c.y; }
      c.lastJumpAt = undefined;
      this.sounds.push('jump');
      return;
    }
    if (!back && c.abilities.includes('wall_climb') && c.lastJumpAt !== undefined && now - c.lastJumpAt < 0.4) {
      c.lastJumpAt = undefined;
      const from = c.jumpFrom;
      if ((from && startClimb(c, this.terrain, from.x, from.y)) || startClimb(c, this.terrain, c.x, c.y)) {
        c.vx = 0; c.vy = 0; c.spin = undefined; c.crouch = undefined;
        this.float(c.x, c.y - c.look.size * 2 - 16, 'CLIMBING', '#c8f0a0');
        this.sounds.push('click');
        return;
      }
      if (!c.grounded) return;
    }
    c.lastJumpAt = now;
    c.jumpFrom = { x: c.x, y: c.y, grounded: c.grounded };
    if (!c.grounded) return;
    c.crouch ??= { t: back ? JUMP_PACE.flipCrouch : JUMP_PACE.crouch, back };
  }

  /** One tick of the crouch before a jump, then off the ground. */
  private stepCrouch(c: Character, dt: number): void {
    if (!c.crouch) return;
    if (c.climb || c.rope || c.drill) { c.crouch = undefined; return; }
    // a step off an edge with the knees bent still jumps
    if ((c.crouch.t -= dt) > 1e-6 && c.grounded) return;
    c.grounded = true;
    jump(c, c.crouch.back, passiveValue(c, 'jump_bonus'));
    this.sounds.push('jump');
  }

  /** Drop out of Felid climbing mode (falls from where it is). */
  leaveClimb(c: Character): void {
    if (!c.climb) return;
    c.climb = undefined;
    c.grounded = false;
    c.fallStartY = c.y;
    c.vx = 0; c.vy = 0;
  }

  setAim(angle: number, facing?: 1 | -1): void {
    const c = this.current();
    if (!c || this.phase !== 'aim') return;
    c.aimAngle = clamp(angle, deg(-85), deg(89));
    if (facing) c.facing = facing;
  }

  /** Uses left, and not a second chest weapon in the same turn. */
  canUse(c: Character, id: string): boolean {
    return (c.ammo[id] === -1 || (c.ammo[id] ?? 0) > 0) && !(this.specialsThisTurn > 0 && getItem(id)?.special);
  }

  selectWeapon(id: string): boolean {
    const c = this.current();
    if (!c || this.phase !== 'aim' || this.turnFired) return false;
    if (!isWeapon(getItem(id))) return false;
    if (this.shotsThisTurn > 0 && id !== c.weaponId) return false; // finish the rifle's shots first
    if (!this.canUse(c, id)) return false;
    if (this.weaponSpec(c)?.kind !== 'barrel') this.beforeBarrel = c.weaponId;
    c.weaponId = id;
    c.power = 0;
    this.sounds.push('click');
    return true;
  }

  /** Fire the current weapon. `target` is for weapons that are used by clicking a spot (targeting.ts); a bad spot costs nothing. */
  fire(power: number, target?: Target): boolean {
    const c = this.current();
    if (!c) return false;
    const it = getItem(c.weaponId);
    if (!isWeapon(it)) return false;
    const spec = it.weapon;
    if (spec.kind === 'grapple') return this.useGrapple();
    if (this.phase !== 'aim' || this.turnFired || this.isFrozen(c) || this.placing()) return false;
    if (spec.kind === 'barrel') return this.placeBarrel(c);
    if (c.rope) {
      if (c.rope.state !== 'attached') return false;
      if (ROPE.attackWhileHanging === 'endsRope') this.letGo(c);
      else if (!this.canDrop(c)) return false; // let go of the rope first
    }
    if (c.drill) return false; // still drilling
    const ammo = c.ammo[c.weaponId] ?? 0;
    if (!this.canUse(c, c.weaponId)) return false;
    if (spec.targeted && !target) return false;
    if (target && targetKind(spec) && !c.ai) {
      const dir: Dir = target.dir ?? (target.x >= c.x ? 1 : -1), spot = targetSpot(this, c, spec, target.x, target.y, dir);
      if (!spot.ok) return false;
      // it stays exactly where the player put it; what falls from the sky hits the ground below it
      this.mark = { x: spot.x, y: targetKind(spec) === 'sky' ? target.y : spot.y, t: 0 };
      this.sounds.push('radio');
      target = { ...spot, dir };
    }
    this.countUse(c, c.weaponId);
    if (it.special) this.specialsThisTurn++;
    if (ammo !== -1) c.ammo[c.weaponId] = ammo - 1;
    const hanging = !!c.rope;
    this.charging = false;
    c.power = spec.fixedPower ? 1 : clamp(power, PHYS.MIN_POWER, 1);
    if (c.team === 'player') {
      this.stats.shots++;
      this.lastShot = { damage: 0, airborne: hanging || (!c.grounded && !c.climb), counted: false };
    }
    const res = hanging ? this.dropFromRope(c, spec) : this.useWeapon(c, c.weaponId, spec, c.power, target);
    if (spec.kind === 'heal' && c.ai && res) { this.turnFired = true; this.phase = 'flight'; this.phaseT = 0; } // bots heal instead of attacking
    const multi = (spec.shots ?? 1) > 1 && spec.endsTurn;
    if (multi) this.shotsThisTurn++;
    if (multi && this.shotsThisTurn < (spec.shots ?? 1)) {
      // more shots left this turn
      const left = (spec.shots ?? 1) - this.shotsThisTurn;
      this.float(c.x, c.y - c.look.size * 2 - 30, `${left} more shot${left > 1 ? 's' : ''}`, '#ffe08a');
    } else if (spec.endsTurn && spec.kind === 'grenade' && !spec.rooted) {
      // grenades: the turn is spent, but you can run while the fuse burns
      this.turnFired = true;
      this.phase = 'retreat';
      this.timer = Math.max(PHYS.RETREAT_TIME, (spec.fuseSec ?? 3) + 0.5);
      this.phaseT = 0;
    } else if (spec.endsTurn) {
      this.turnFired = true;
      this.phase = 'flight';
      this.phaseT = 0;
      if (spec.rooted) { this.rooted = true; c.crouch = undefined; }
    }
    if (spec.kind === 'swap') c.power = 0; // the turn goes on: the next weapon charges from nothing
    if (!this.canUse(c, c.weaponId)) c.weaponId = c.quickBar.find((id) => this.canUse(c, id)) ?? 'bazooka';
    if (hanging && c.ammo.grapple) c.weaponId = 'grapple'; // the fire button is for the rope again, to get away
    return res;
  }

  private countUse(c: Character, weaponId: string): void { const u = (this.weaponUses[c.id] ??= {}); u[weaponId] = (u[weaponId] ?? 0) + 1; }

  /** A new id for something on the map. */
  nextId(): number { return this.pid++; }

  /** Oil barrel: a free action that puts it down where it is carried. The turn goes on with the weapon you had before. */
  private placeBarrel(c: Character): boolean {
    const ammo = c.ammo[c.weaponId] ?? 0;
    if (c.rope || c.drill || ammo === 0) return false;
    const spot = barrelSpot(this, c);
    if (!spot.ok) { this.float(c.x, c.y - c.look.size * 2 - 30, spot.why, '#ffb0b0'); this.sounds.push('click'); return false; }
    addBarrel(this, this.pid++, c.id, spot.x, spot.y).down = BARREL.placeTime;
    this.placedThisTurn++;
    this.countUse(c, c.weaponId);
    if (ammo > 0) c.ammo[c.weaponId] = ammo - 1;
    const usable = (id: string) => id !== c.weaponId && this.canUse(c, id);
    c.weaponId = usable(this.beforeBarrel) ? this.beforeBarrel : c.quickBar.find(usable) ?? 'bazooka';
    return true;
  }

  /** Grappling hook: fire, or release if already out. Never ends the turn, works in retreat time too. */
  useGrapple(): boolean {
    const c = this.current();
    if (!c || !this.canMove() || this.isFrozen(c)) return false;
    if (c.rope) {
      if (c.rope.state !== 'attached') return false; // the hook is still on its way
      this.letGo(c);
      return true;
    }
    if (this.hooksLeft() <= 0) { this.float(c.x, c.y - c.look.size * 2 - 30, 'No hooks left this turn', '#ffb0b0'); this.sounds.push('click'); return false; }
    const angle = aimWorldAngle(c);
    c.cling = undefined;
    this.leaveClimb(c);
    fireHook(c, this.terrain, angle);
    this.hooksThisTurn++;
    if (c.team === 'player') this.stats.ropes++;
    this.sounds.push('rope_fire');
    return true;
  }

  hooksLeft(): number { return Math.max(0, ROPE.hooksPerTurn - this.hooksThisTurn); }

  /** Can the chosen weapon be dropped while hanging on the rope? */
  canDrop(c: Character): boolean {
    const kind = this.weaponSpec(c)?.kind;
    return ROPE.attackWhileHanging === 'drop' && c.rope?.state === 'attached' && (kind === 'dynamite' || kind === 'grenade' || kind === 'magnet');
  }

  /** Let go of the rope and fly off; a fast one turns into a backflip. */
  private letGo(c: Character, flip = false): void {
    const speed = Math.hypot(c.vx, c.vy);
    releaseRope(c);
    c.releasedAt = this.clock;
    if (flip || speed > ROPE.backflipSpeed) {
      if (Math.abs(c.vx) > 60) c.facing = c.vx > 0 ? 1 : -1;
      c.spin = 0;
    }
    this.sounds.push(speed > 200 ? 'rope_whoosh' : 'click');
  }

  /** Dynamite or a bomb let go from the rope: it falls with the speed of the swing. */
  private dropFromRope(c: Character, spec: WeaponSpec): boolean {
    const fuse = spec.fuseSec ?? 3;
    this.spawn(c, c.weaponId, spec, c.x, c.y + 4, c.vx * 0.6, c.vy * 0.6, spec.kind === 'magnet' ? {} : { fuse, maxAge: fuse + 2 });
    this.sounds.push('click');
    if (spec.kind !== 'magnet') this.float(c.x, c.y - 46, spec.rooted ? 'HOLD ON!' : 'RUN!', '#ffb04a', true);
    this.turnFired = true;
    this.phase = 'retreat';
    this.timer = fuse + 0.3;
    this.phaseT = 0;
    return true;
  }

  /** Aim the hook anywhere, also while walking or in the air (angle in radians on screen, up is positive). */
  aimAt(angle: number): void {
    const c = this.current();
    if (!c || !this.canMove() || !Number.isFinite(angle) || (c.rope && ROPE.attackWhileHanging === 'drop')) return;
    const a = angle + climbRotation(c); // from the screen to the character's own up
    c.facing = Math.cos(a) >= 0 ? 1 : -1;
    c.aimAngle = Math.atan2(Math.sin(a), Math.abs(Math.cos(a)));
  }

  /** Move the current character's rope by one tick. */
  private swing(c: Character, dt: number, input: RopeInput): void {
    const r = c.rope!, way = Math.sign(c.vx);
    const ev = stepRope(c, this.terrain, dt, input);
    if (ev === 'missed') this.sounds.push('click');
    else if (ev === 'loose') { c.releasedAt = this.clock; this.sounds.push('small_boom'); this.float(c.x, c.y - 50, 'The hook came loose!', '#ffb0b0'); }
    else if (ev === 'attached') {
      c.spin = undefined; c.flip = undefined; c.releasedAt = undefined;
      this.sounds.push('rope_thunk');
      this.shake = Math.max(this.shake, 4);
      this.particlesBurst(r.anchors[0].x, r.anchors[0].y, 6, this.theme.dirt[0], 110, 'debris');
    } else if (c.rope?.state === 'attached') {
      // the rope groans at each end of a swing
      r.creakT = Math.max(0, (r.creakT ?? 0.4) - dt);
      if (way && Math.sign(c.vx) === -way && r.creakT <= 0) { this.sounds.push('rope_creak'); r.creakT = 0.55; }
    }
  }

  /** Practice: back to the start instead of a knock-out. */
  private backToStart(c: Character): void {
    this.particlesBurst(c.x, Math.min(c.y, this.waterLevel), 14, '#bfe8ff', 200, 'bubble');
    this.sounds.push('splash');
    c.hp = c.stats.maxHp; c.vx = 0; c.vy = 0; c.rope = undefined; c.spin = undefined; c.releasedAt = undefined; c.burnT = undefined; c.statuses = [];
    if (this.setup.practice === 'backflip') { this.toSpot(this.spot); return; }
    const level = DUMMY_LEVELS[String(this.setup.practice)];
    if (!level) { this.place(c, ROPE_START); return; }
    const { dummies, start } = level;
    const dummy = this.chars.filter((o) => o.team === 'enemy').indexOf(c);
    this.place(c, dummies[dummy] ?? start);
    c.y -= 60; // drops in, so a hole there does not matter
  }

  private checkFlags(c: Character): void {
    for (const f of this.flags) {
      if (f.done || Math.hypot(c.x - f.x, c.y - f.y) > 46) continue;
      f.done = true;
      const n = this.flags.filter((q) => q.done).length;
      this.float(f.x, f.y - 70, `${f.name}!`, '#ffe08a', true);
      this.banner = { text: n === this.flags.length ? 'You reached every flag!' : `Flag ${n} of ${this.flags.length}`, t: 2, color: '#ffe08a' };
      this.sounds.push('heal');
    }
  }

  skipTurn(): void {
    if (this.phase === 'aim' || this.phase === 'retreat') this.endTurn();
  }

  // ------------------------------------------------------------------ weapons
  private muzzle(c: Character, angle: number) {
    const cy = c.y - c.look.size;
    const d = c.look.size + 8;
    return { x: c.x + Math.cos(angle) * d, y: cy - Math.sin(angle) * d };
  }

  private spawn(c: Character, weaponId: string, spec: WeaponSpec, x: number, y: number, vx: number, vy: number, opts: Partial<Projectile> = {}): Projectile {
    const p = this.shot(this.pid++, c, weaponId, spec, x, y, vx, vy, opts);
    this.projectiles.push(p);
    return p;
  }

  private shot(id: number, c: Character, weaponId: string, spec: WeaponSpec, x: number, y: number, vx: number, vy: number, opts: Partial<Projectile>): Projectile {
    return {
      id, weaponId, spec, ownerId: c.id, x, y, vx, vy, age: 0, fuse: spec.fuseSec ?? 0,
      env: { wind: this.wind, windFactor: spec.windFactor * windShare(c), gravityFactor: spec.gravityFactor },
      damage: spec.damage, radius: spec.radius, isSub: false, resting: false, trail: [], dead: false, ox: x, oy: y,
      maxAge: spec.kind === 'pellets' ? 0.5 : spec.kind === 'bullet' ? 3 : spec.kind === 'grenade' ? (spec.fuseSec ?? 3) + 1 : PHYS.MAX_FLIGHT,
      ...opts,
    };
  }

  /** A homing missile leaving `c`'s hand for a clicked spot. Not in the fight yet: targeting tries several. */
  missile(c: Character, angle: number, homeTo: { x: number; y: number }, via?: { x: number; y: number }): Projectile {
    const spec = getItem('homing_missile')!.weapon!, m = this.muzzle(c, angle), v = launchVelocity(angle, MISSILE_POWER, spec.speed);
    return this.shot(0, c, 'homing_missile', spec, m.x, m.y, v.vx, v.vy, { homeTo, via });
  }

  private useWeapon(c: Character, weaponId: string, spec: WeaponSpec, power: number, target?: Target & Partial<Spot>): boolean {
    const angle = aimWorldAngle(c);
    const m = this.muzzle(c, angle);
    switch (spec.kind) {
      case 'melee': {
        this.sounds.push('swing');
        this.weaponEvents.push({ kind: 'swing', charId: c.id, weaponId });
        const cx = c.x + c.facing * (c.look.size + 10), cy = c.y - c.look.size;
        for (const o of this.alive()) {
          if (o.id === c.id) continue;
          if (Math.hypot(o.x - cx, o.y - o.look.size - cy) < o.look.size + 22) {
            const kb = launchVelocity(angle + (c.facing === 1 ? 0 : 0), 1, spec.knockback);
            this.weaponEvents.push({ kind: 'impact', x: o.x - c.facing * o.look.size * 0.5, y: o.y - o.look.size, weaponId, melee: true });
            this.damage(c, o, spec.damage, spec);
            applyKnockback(o, kb.vx, Math.min(kb.vy, -spec.knockback * 0.45), passiveValue(o, 'knockback_resist'));
          }
        }
        knockBarrels(this, c, cx, cy, c.look.size + 6, spec.knockback * BARREL.meleeKnock, c.aimAngle, weaponId);
        this.particlesBurst(cx, cy, 6, '#ffffff', 120, 'spark');
        return true;
      }
      case 'pellets': {
        this.sounds.push('gun');
        this.weaponEvents.push({ kind: 'shot', charId: c.id, weaponId });
        const n = spec.count ?? 5;
        for (let i = 0; i < n; i++) {
          const a = angle + deg((spec.spreadDeg ?? 10) * ((n === 1 ? 0 : i / (n - 1)) - 0.5) + (this.rng() - 0.5) * 2);
          const v = launchVelocity(a, 1, spec.speed * (0.9 + this.rng() * 0.2));
          this.spawn(c, weaponId, spec, m.x, m.y, v.vx, v.vy);
        }
        this.shake = Math.max(this.shake, 4);
        return true;
      }
      case 'bullet': {
        this.sounds.push('gun');
        this.weaponEvents.push({ kind: 'shot', charId: c.id, weaponId });
        const v = launchVelocity(angle, 1, spec.speed);
        this.spawn(c, weaponId, spec, m.x, m.y, v.vx, v.vy);
        this.shake = Math.max(this.shake, 3);
        return true;
      }
      case 'swap':
        fireSwapRay(this, c);
        return true;
      case 'grenade': case 'magnet': case 'mortar': case 'rocket': case 'homing': {
        this.sounds.push('shoot');
        this.weaponEvents.push({ kind: spec.kind === 'rocket' ? 'shot' : 'throw', charId: c.id, weaponId });
        if (target?.angle !== undefined) { // a clicked spot
          c.facing = target.dir!;
          c.aimAngle = target.dir === 1 ? target.angle : Math.PI - target.angle;
          this.projectiles.push({ ...this.missile(c, target.angle, { x: target.x, y: target.y }, target.via), id: this.pid++ });
          return true;
        }
        const v = launchVelocity(angle, power, spec.speed);
        const p = this.spawn(c, weaponId, spec, m.x, m.y, v.vx, v.vy);
        if (spec.kind === 'homing') p.homingTargetId = this.nearestEnemy(c, target)?.id;
        return true;
      }
      case 'airstrike': {
        if (!target) return false;
        this.weaponEvents.push({ kind: 'throw', charId: c.id, weaponId });
        if (c.ai) this.mark = { x: target.x, y: target.y, t: 0 };
        this.airstrike(c, weaponId, spec, target, spec.count ?? 5, spec.damage, RAID_DELAY);
        return true;
      }
      case 'meteors':
        if (!target) return false;
        this.weaponEvents.push({ kind: 'throw', charId: c.id, weaponId });
        startShower(this, c, target, target.dir ?? (target.x >= c.x ? 1 : -1));
        return true;
      case 'jetpack':
        c.jetFuel += spec.amount ?? 3;
        c.jetItem = true;
        this.float(c.x, c.y - 40, 'JETPACK!', '#ffd24a');
        this.sounds.push('shoot');
        return true;
      case 'heal':
        // Medkit: half of the missing health
        this.weaponEvents.push({ kind: 'use', charId: c.id, weaponId });
        this.heal(c, (spec.amount ?? 0.5) <= 1 ? Math.max(1, Math.round((c.stats.maxHp - c.hp) * (spec.amount ?? 0.5))) : spec.amount!);
        c.statuses = c.statuses.filter((s) => s.id !== 'poison' && s.id !== 'burning' && s.id !== 'oiled');
        return true;
      case 'shield':
        this.weaponEvents.push({ kind: 'use', charId: c.id, weaponId });
        this.addStatus(c, { id: 'shield', turns: 2, value: spec.amount ?? 80 });
        this.float(c.x, c.y - 40, 'SHIELD', '#6fb8ff');
        this.sounds.push('shield');
        return true;
      case 'barrel': // placed in fire(), before a weapon is used
        return false;
      case 'grapple':
        return this.useGrapple();
      case 'hammer': {
        this.sounds.push('swing');
        this.weaponEvents.push({ kind: 'swing', charId: c.id, weaponId });
        const cx = c.x + c.facing * (c.look.size + 10), cy = c.y - c.look.size;
        let any = false;
        for (const o of this.alive()) {
          if (o.id === c.id) continue;
          if (Math.hypot(o.x - cx, o.y - o.look.size - cy) >= o.look.size + 24) continue;
          any = true;
          this.weaponEvents.push({ kind: 'impact', x: o.x - c.facing * o.look.size * 0.5, y: o.y - o.look.size, weaponId, melee: true });
          this.damage(c, o, hammerDamage(o.hp), spec, { fixed: true });
          if (o.alive) this.bury(o);
        }
        if (knockBarrels(this, c, cx, cy, c.look.size + 9, BARREL.hammerKnock, c.aimAngle, weaponId)) any = true;
        this.particlesBurst(cx, c.y - 4, 10, this.theme.dirt[0], 160, 'debris');
        this.shake = Math.max(this.shake, any ? 9 : 4);
        return true;
      }
      case 'dynamite': {
        this.sounds.push('click');
        this.weaponEvents.push({ kind: 'throw', charId: c.id, weaponId });
        this.spawn(c, weaponId, spec, c.x + c.facing * 4, c.y - 6, 0, 0, { fuse: spec.fuseSec ?? 3, maxAge: (spec.fuseSec ?? 3) + 2, resting: true });
        this.float(c.x, c.y - 46, 'RUN!', '#ffb04a', true);
        // the turn is spent, but the fuse time is yours to get away
        this.turnFired = true;
        this.phase = 'retreat';
        this.timer = (spec.fuseSec ?? 3) + 0.3;
        this.phaseT = 0;
        return true;
      }
      case 'molotov': {
        this.sounds.push('shoot');
        this.weaponEvents.push({ kind: 'throw', charId: c.id, weaponId });
        const v = launchVelocity(angle, power, spec.speed);
        this.spawn(c, weaponId, spec, m.x, m.y, v.vx, v.vy);
        return true;
      }
      case 'drill': {
        // start nosing slightly into the ground; W/S steer from there
        c.drill = { t: spec.amount ?? 5, angle: c.facing === 1 ? 0.35 : Math.PI - 0.35, carveT: 0 };
        c.rope = undefined; c.cling = undefined; this.leaveClimb(c);
        this.float(c.x, c.y - 44, 'DRILL!', '#ffd24a');
        this.sounds.push('shoot');
        return true;
      }
      case 'bunker': {
        this.weaponEvents.push({ kind: 'use', charId: c.id, weaponId });
        const cy = c.y - c.look.size;
        const r = spec.radius || 46, inner = c.look.size + 14;
        this.terrain.applyShape(c.x, cy, r, (dx, dy) => { const d2 = dx * dx + dy * dy; return d2 <= r * r && d2 >= inner * inner && dy < c.look.size; }, 1);
        this.pushTerrain({ type: 'add', x: c.x, y: cy, r, inner });
        this.sounds.push('shield');
        return true;
      }
    }
  }

  airstrike(owner: Character, weaponId: string, spec: WeaponSpec, at: Target, count: number, damage: number, delay: number): void {
    this.raids.push({
      ownerId: owner.id, weaponId, x: at.x, y: at.y, dir: at.dir ?? (at.x >= owner.x ? 1 : -1), t: 0, delay, count, dropped: 0,
      damage, radius: spec.radius || 30, windFactor: spec.windFactor * windShare(owner), exact: !owner.ai,
    });
    this.banner = { text: 'Incoming airstrike!', t: 1.6, color: '#ffd24a' };
  }

  private nearestEnemy(c: Character, near?: { x: number; y: number }): Character | undefined {
    const px = near?.x ?? c.x, py = near?.y ?? c.y;
    return this.enemiesOf(c).sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py))[0];
  }

  // ------------------------------------------------------------------ combat
  isFrozen(c: Character): boolean { return c.statuses.some((s) => s.id === 'frozen'); }

  /** Burning oil: 10 damage a turn (BARREL.burnDamage). */
  burnFromOil(c: Character, credit: boolean): void {
    if (burnResist(c) >= 1) return;
    this.addStatus(c, { id: 'burning', turns: 1, value: BARREL.burnDamage }, true);
    c.oilBurn = credit ? 'player' : 'other';
  }

  /** Standing in a meteor's embers. */
  burnFromEmber(c: Character): void {
    if (burnResist(c) < 1) this.addStatus(c, { id: 'burning', turns: 1, value: METEOR.burnDamage });
  }

  addStatus(c: Character, s: StatusEffect, fromOil = false): void {
    if (s.id === 'burning' && isWet(c)) return;
    if (s.id === 'wet') { c.statuses = c.statuses.filter((o) => o.id !== 'burning'); c.burnT = undefined; c.oilBurn = undefined; }
    if (s.id === 'burning' && !fromOil && c.statuses.some((o) => o.id === 'oiled')) s = { ...s, value: Math.round(s.value * (1 + BARREL.oiledFire)) };
    if (s.id === 'poison' || s.id === 'burning') {
      const res = s.id === 'poison' ? poisonResist(c) : burnResist(c);
      if (res >= 1) { this.float(c.x, c.y - 44, 'IMMUNE', '#aaffaa'); return; }
      if (res > 0) s = { ...s, value: Math.max(1, Math.round(s.value * (1 - res))) };
    }
    if (s.id === 'frozen' && passiveValue(c, 'freeze_resist') > 0) { this.float(c.x, c.y - 44, 'RESIST', '#aaf0ff'); return; }
    const cur = c.statuses.find((x) => x.id === s.id);
    if (cur) { cur.turns = Math.max(cur.turns, s.turns); cur.value = Math.max(cur.value, s.value); if (s.ghost) cur.ghost = s.ghost; }
    else c.statuses.push({ ...s });
    if (s.id === 'frozen') this.sounds.push('freeze');
  }

  heal(c: Character, amount: number): void {
    if (!c.alive) return;
    const amt = Math.round(amount * (1 + passiveValue(c, 'heal_bonus')));
    const before = c.hp;
    c.hp = Math.min(c.stats.maxHp, c.hp + amt);
    if (c.hp > before) this.float(c.x, c.y - 30, `+${c.hp - before}`, '#4dff7a');
    this.sounds.push('heal');
    this.particlesBurst(c.x, c.y - 14, 10, '#7dff9a', 60, 'bubble');
  }

  /** Central damage pipeline: crit, armor, armored state, shield, lifesteal, thorns, KO. */
  damage(attacker: Character | null, target: Character, raw: number, spec?: WeaponSpec, opts: { noCrit?: boolean; noReflect?: boolean; color?: string; fixed?: boolean; element?: 'poison' | 'fire' } = {}): number {
    if (!target.alive || !(raw > 0)) return 0;
    const dodge = passiveValue(target, 'dodge');
    if (dodge > 0 && this.rng() < dodge) { this.float(target.x, target.y - target.look.size * 2 - 12, 'DODGED!', '#d0b0ff', true); return 0; }
    // GR-1ND: poison and fire never hurt it, but they eat away at its plating
    if (target.plating && opts.element) { this.stripPlating(target); this.lastHurtAt = this.clock; return 0; }
    let dmg = raw * (attacker && !opts.fixed ? attacker.stats.damageMult : 1);
    let crit = false;
    if (attacker && !opts.noCrit && !opts.fixed && this.rng() < attacker.stats.critChance + (spec?.kind === 'bullet' ? 0.03 : 0)) { dmg *= 1.5; crit = true; }
    if (!opts.fixed) { const armor = target.stats.armor * (1 - clamp(spec?.armorPierce ?? 0, 0, 1)); dmg *= 1 - armor / (armor + 40); }
    const armored = target.statuses.find((s) => s.id === 'armored');
    if (armored) dmg *= 1 - armored.value;
    const warded = this.boss && target.id === this.boss.charId && this.chars.some((c) => c.totem && c.alive);
    if (warded) dmg *= WARD_FACTOR;
    dmg = Math.max(1, Math.round(dmg));
    if (warded) this.float(target.x, target.y - target.look.size * 2 - 34, 'WARDED', '#b8f0ff');
    const shield = target.statuses.find((s) => s.id === 'shield');
    if (shield && shield.value > 0) {
      const absorbed = Math.min(shield.value, dmg);
      shield.value -= absorbed; dmg -= absorbed;
      this.float(target.x + 14, target.y - 50, `(${absorbed})`, '#6fb8ff');
      if (shield.value <= 0) target.statuses = target.statuses.filter((s) => s !== shield);
    }
    if (dmg <= 0) return 0;
    target.hp -= dmg;
    if (target.plating) this.stripPlating(target);
    target.hurtT = 0.4;
    this.lastHurtAt = this.clock;
    this.float(target.x, target.y - target.look.size * 2 - 12, `${crit ? 'CRIT ' : ''}-${dmg}`, opts.color ?? (crit ? '#ffd24a' : '#ff5a5a'), crit);
    this.sounds.push('hurt');
    if (attacker?.team === 'player' && target.team !== 'player') { this.stats.damageDealt += dmg; if (dmg >= 100) this.stats.bigHits++; if (!opts.element) this.countShot(attacker, target, dmg); }
    if (target.team === 'player') this.stats.damageTaken += dmg;
    if (attacker && attacker !== target && attacker.alive) {
      const ls = passiveValue(attacker, 'lifesteal');
      if (ls > 0) { const h = Math.round(dmg * ls); if (h > 0) { attacker.hp = Math.min(attacker.stats.maxHp, attacker.hp + h); this.float(attacker.x, attacker.y - 34, `+${h}`, '#ff7ab0'); } }
      const th = passiveValue(target, 'thorns');
      if (th > 0 && !opts.noReflect) this.damage(null, attacker, dmg * th, undefined, { noCrit: true, noReflect: true, color: '#c8ff7a' });
    }
    if (target.hp <= 0 && !rebirth(this, target)) this.kill(target, 'hp');
    this.checkBossPhase(target);
    return dmg;
  }

  /** A shot's hits are added up (pellets, bomblets). From the rope, from mid-air or from very far away it is a trick shot. */
  private countShot(by: Character, target: Character, dmg: number): void {
    const s = this.lastShot;
    s.damage += dmg;
    this.stats.bestShot = Math.max(this.stats.bestShot, s.damage);
    if (s.counted || !(s.airborne || Math.hypot(target.x - by.x, target.y - by.y) >= TRICK_DISTANCE)) return;
    s.counted = true;
    this.stats.trickShots++;
  }

  /** GR-1ND's plating: every hit (poison and fire ticks too) knocks off 5% of the starting armor. */
  private stripPlating(c: Character): void {
    if (!c.plating || c.stats.armor <= 0) return;
    c.stats.armor = Math.max(0, Math.round((c.stats.armor - c.plating * 0.05) * 10) / 10);
    this.float(c.x + 20, c.y - c.look.size * 2 - 30, `PLATING ${Math.round((c.stats.armor / c.plating) * 100)}%`, '#c0c8d0');
  }

  /** Bogling leaps out of the water onto the nearest dry ground. */
  private swimEscape(c: Character, msg = 'ESCAPED THE this.waterStart!', teleport = false): boolean {
    for (let d = 0; d < this.width; d += 12) {
      for (const x of [c.x - d, c.x + d]) {
        if (x < 30 || x > this.width - 30) continue;
        const gy = findGroundY(this.terrain, x, 0);
        if (gy !== null && gy < this.waterLevel - 20) {
          this.particlesBurst(c.x, this.waterLevel, 14, '#bfe8ff', 200, 'bubble');
          if (teleport) { this.particlesBurst(c.x, this.waterLevel - 10, 16, '#7a4aff', 140, 'smoke'); this.particlesBurst(x, gy - 15, 16, '#b08aff', 140, 'smoke'); }
          if (!teleport) c.swimUsed = true;
          c.drill = undefined; this.leaveClimb(c);
          c.rope = undefined;
          c.x = x; c.y = gy; c.vx = 0; c.vy = 0; c.grounded = true; c.cling = undefined; c.spin = undefined;
          this.float(c.x, c.y - 50, msg, '#bfe8ff', true);
          this.sounds.push('splash');
          return true;
        }
      }
    }
    return false;
  }

  private kill(c: Character, why: 'hp' | 'water' | 'out'): void {
    if (!c.alive) return;
    if (this.setup.practice) { this.backToStart(c); return; }
    c.alive = false;
    c.hp = 0;
    if (c.team !== 'player') { this.stats.kills++; if (this.byBarrel || (why !== 'hp' && c.barrelBlown)) this.stats.barrelKills++; }
    if (this.boss && c.id === this.boss.charId) this.stats.bossKilled = true;
    if (why === 'water') { this.sounds.push('splash'); this.particlesBurst(c.x, this.waterLevel, 20, '#bfe8ff', 220, 'bubble'); this.float(c.x, this.waterLevel - 30, 'SPLASH KO!', '#bfe8ff', true); }
    else if (why === 'out') this.float(clamp(c.x, 40, this.width - 40), Math.min(c.y - 30, this.height - 60), 'OUT!', '#ffffff', true);
    else if (c.totem) { this.particlesBurst(c.x, c.y - 30, 22, '#8a5a32', 220, 'debris'); this.particlesBurst(c.x, c.y - 40, 12, '#b8f0ff', 140, 'spark'); this.float(c.x, c.y - 70, 'TOTEM BROKEN!', '#b8f0ff', true); } // totems leave no grave
    else { this.particlesBurst(c.x, c.y - 10, 18, '#ffffff', 160, 'smoke'); this.graves.push({ x: c.x, y: c.y, name: c.name }); this.float(c.x, c.y - 60, 'KO!', '#ffffff', true); }
    if (this.boss && c.id === this.boss.charId) this.banner = { text: `${c.name} is defeated!`, t: 2.5, color: '#ffd24a' };
  }

  private checkBossPhase(c: Character): void {
    if (!this.boss || c.id !== this.boss.charId || !c.alive) return;
    const frac = c.hp / c.stats.maxHp;
    const th = this.boss.def.phases[this.boss.phase];
    if (th !== undefined && frac <= th) {
      this.boss.phase++;
      this.banner = { text: `${c.name} enters PHASE ${this.boss.phase + 1}!`, t: 2.4, color: '#ff7a3a' };
      this.sounds.push('phase');
      this.shake = 10;
    }
  }

  /** Hammer blow: pack earth around the lower half of the target so they sit in a pit. */
  private bury(o: Character): void {
    const r = o.look.size, cy = o.y - r;
    const R = r * 1.9, inner = r + 2;
    this.terrain.applyShape(o.x, cy, R, (dx, dy) => { const d2 = dx * dx + dy * dy; return d2 <= R * R && d2 >= inner * inner && dy > -r * 0.15; }, 1);
    this.pushTerrain({ type: 'add', x: o.x, y: cy, r: R, inner, half: 'bottom' });
    o.vx = 0; o.vy = 0;
    this.float(o.x, o.y - r * 2 - 30, 'BURIED!', '#d8b88a', true);
  }

  /** Molotov: burning patches on the ground around the impact. */
  private ignite(owner: Character | undefined, x: number, y: number, f: NonNullable<WeaponSpec['fire']>): void {
    for (let i = 0; i < f.patches; i++) {
      const fx = x + (i / Math.max(1, f.patches - 1) - 0.5) * 2 * f.spread + (this.rng() - 0.5) * 12;
      const gy = findGroundY(this.terrain, fx, Math.max(0, y - 60));
      if (gy === null || gy > this.waterLevel || Math.abs(gy - y) > 120) continue;
      this.fires.push({ x: fx, y: gy, r: 20, t: f.secs, ownerId: owner?.id ?? '', dps: f.dps, secs: f.secs });
    }
    this.particlesBurst(x, y, 18, '#ff8a2a', 220, 'spark');
  }

  /** Flames burn out over time; anyone standing in them catches fire (8 HP a second for 5 seconds). */
  private updateFires(dt: number): void {
    for (const f of this.fires) {
      f.t -= dt;
      if (this.rng() < dt * 10) this.particlesBurst(f.x + (this.rng() - 0.5) * f.r, f.y - 4, 1, this.rng() < 0.5 ? '#ffb02a' : '#ff5a1a', 50, 'spark');
      for (const c of this.alive()) {
        if (Math.abs(c.x - f.x) < f.r + c.look.size * 0.6 && c.y > f.y - c.look.size * 2 && c.y < f.y + 12 && burnResist(c) < 1 && !isWet(c)) {
          if (!c.burnT) c.burnAcc = 0;
          c.burnT = f.secs;
          c.burnBy = f.ownerId;
        }
      }
    }
    this.fires = this.fires.filter((f) => f.t > 0);
    for (const c of this.alive()) {
      if (!c.burnT) continue;
      c.burnT = Math.max(0, c.burnT - dt);
      c.burnAcc = (c.burnAcc ?? 0) + dt;
      if (c.burnAcc >= 1) {
        c.burnAcc -= 1;
        const by = this.char(c.burnBy ?? '') ?? null;
        const oiled = c.statuses.some((s) => s.id === 'oiled') ? 1 + BARREL.oiledFire : 1;
        const per = Math.max(1, Math.round(8 * oiled * (1 - burnResist(c))));
        this.damage(by, c, per, undefined, { fixed: true, noReflect: true, color: '#ff9a3a', element: 'fire' });
      }
      if (c.burnT <= 0) c.burnT = undefined;
    }
  }

  /** Drill: tunnel along the heading, carving as it goes; W/S steer. */
  private stepDrill(c: Character, dt: number, steer: number): void {
    const d = c.drill!;
    const r = c.look.size;
    // steering: W turns the nose up, S down (relative to facing)
    const fwd = Math.cos(d.angle) >= 0 ? 1 : -1;
    d.angle += steer * fwd * 1.7 * dt;
    // keep it pointing forward-ish
    const base = fwd === 1 ? 0 : Math.PI;
    const off = Math.atan2(Math.sin(d.angle - base), Math.cos(d.angle - base));
    d.angle = base + clamp(off, -1.35, 1.35);
    const sp = 48; // drilling is half the old speed
    // gravity still applies: with nothing under the drill (open air) it falls instead of floating
    const nose = { x: c.x + Math.cos(d.angle) * (r + 6), y: c.y - r + Math.sin(d.angle) * (r + 6) };
    let support = this.terrain.isSolid(nose.x, nose.y) || this.terrain.isSolid(nose.x, nose.y + 6);
    for (let k = 1; k <= 8 && !support; k += 2) for (const ox of [-r * 0.5, 0, r * 0.5]) if (this.terrain.isSolid(c.x + ox, c.y + k)) { support = true; break; }
    if (support) d.vy = 0;
    else d.vy = Math.min((d.vy ?? 0) + PHYS.CHAR_GRAVITY * dt, 600);
    // metal and old stone stop the drill: it can only be steered away
    const bite = [0, 0.7, -0.7].some((a) => this.terrain.isHard(c.x + Math.cos(d.angle + a) * (r + 5), c.y - r + Math.sin(d.angle + a) * (r + 5)));
    const go = bite ? 0 : sp * dt;
    c.x = clamp(c.x + Math.cos(d.angle) * go, 10, this.width - 10);
    c.y = clamp(c.y + Math.sin(d.angle) * go + (d.vy ?? 0) * dt, r * 2 + 4, this.map?.waterLevel === null ? this.height + 80 : this.height);
    c.vx = 0; c.vy = 0; c.grounded = false; c.facing = fwd as 1 | -1;
    d.carveT -= dt;
    if (d.carveT <= 0) {
      d.carveT = 0.05;
      const x = c.x + Math.cos(d.angle) * r * 0.7, y = c.y - r + Math.sin(d.angle) * r * 0.7;
      this.terrain.carveCircle(x, y, r + 6);
      this.pushTerrain({ type: 'carve', x, y, r: r + 6 });
      this.terrain.carveCircle(c.x, c.y - r, r + 4);
      this.pushTerrain({ type: 'carve', x: c.x, y: c.y - r, r: r + 4 });
      if (this.rng() < 0.6) this.particlesBurst(x, y, 3, this.theme.dirt[0], 120, 'debris');
    }
    d.t -= dt;
    if (d.t <= 0) { c.drill = undefined; c.fallStartY = c.y; }
  }

  explode(owner: Character | undefined, x: number, y: number, p: { damage: number; radius: number; spec: WeaponSpec; isSub: boolean; /** what it was fired from, for the look of its bomblets */ weaponId?: string; /** hole in the ground when it is not as big as the blast */ crater?: number; sound?: SoundEvent; shake?: number }): void {
    const { spec } = p;
    if (spec.gasOnly && spec.cloud) { this.gasBurst(owner, x, y, spec, p.isSub); return; }
    const r = Math.max(4, p.radius);
    if (p.radius > 0) {
      const hole = p.crater ?? r;
      this.terrain.carveCircle(x, y, hole);
      this.pushTerrain({ type: 'carve', x, y, r: hole });
    }
    this.sounds.push(p.sound ?? (r > 30 ? 'boom' : 'small_boom'));
    this.shake = Math.max(this.shake, p.shake ?? Math.min(14, r / 4));
    this.particlesBurst(x, y, Math.round(r / 2.5), this.theme.dirt[0], r * 5, 'debris');
    for (const cr of this.crates) if (Math.hypot(cr.x - x, cr.y - 12 - y) < r + 14) { this.particlesBurst(cr.x, cr.y - 10, 14, '#a8743a', 200, 'debris'); this.float(cr.x, cr.y - 30, 'Crate destroyed', '#d8c0a0'); cr.dead = true; }
    this.crates = this.crates.filter((cr) => !cr.dead);
    this.particlesBurst(x, y, Math.round(r / 4), '#ffd27a', r * 4, 'spark');
    this.particlesBurst(x, y, Math.round(r / 5), '#e8e0d8', r * 1.5, 'smoke');
    // barrels and mines caught in the blast go off a moment later
    for (const h of this.hazards) if (!h.fuse && Math.hypot(h.x - x, h.y - 14 - y) < r + 14) h.fuse = 0.18;
    blastBarrels(this, owner, x, y, r, spec);
    const hit = new Set<string>();
    for (const c of this.alive()) {
      const cy = c.y - c.look.size;
      const d = Math.hypot(c.x - x, cy - y);
      const reach = r + c.look.size;
      if (d > reach) continue;
      hit.add(c.id);
      c.barrelBlown = this.byBarrel || undefined;
      const fall = 1 - (spec.falloff ?? 0.55) * clamp((d - c.look.size * 0.5) / r, 0, 1);
      this.damage(owner ?? null, c, p.damage * fall, spec);
      if (!c.alive) continue;
      const dir = normalize(c.x - x, cy - y - 6, { x: 0, y: -1 });
      const kb = spec.knockback * fall;
      applyKnockback(c, dir.x * kb, Math.min(dir.y * kb, -kb * 0.35), passiveValue(c, 'knockback_resist'));
      if (spec.status) this.addStatus(c, spec.status);
      if (owner) ghostFire(this, owner, c, p.radius);
    }
    if (spec.fire && !p.isSub) this.ignite(owner, x, y, spec.fire);
    // cloud lifetimes are in rounds (one turn of each side)
    if (spec.cloud && !p.isSub) this.clouds.push({ x, y: y - 10, r: spec.cloud.radius, turns: spec.cloud.turns, damage: CLOUD_DAMAGE, ownerId: owner?.id ?? '' });
    if (spec.cloud && p.isSub) this.clouds.push({ x, y: y - 10, r: spec.cloud.radius * 0.5, turns: spec.cloud.turns, damage: CLOUD_DAMAGE, ownerId: owner?.id ?? '' });
    if (spec.chain && owner) {
      let any = false;
      for (const c of this.enemiesOf(owner)) {
        if (hit.has(c.id)) continue;
        const cy = c.y - c.look.size;
        if (Math.hypot(c.x - x, cy - y) < spec.chain.range) {
          this.bolts.push({ x0: x, y0: y, x1: c.x, y1: cy, t: 0.5 });
          this.damage(owner, c, spec.chain.damage, spec, { color: '#fff36a' });
          any = true;
        }
      }
      if (any) this.sounds.push('zap');
    }
    if (spec.cluster && !p.isSub && owner) {
      for (let i = 0; i < spec.cluster.count; i++) {
        const a = deg(50 + (80 * i) / Math.max(1, spec.cluster.count - 1)) + (this.rng() - 0.5) * 0.2;
        const sp = 220 + this.rng() * 120;
        this.spawn(owner, '', { ...spec, kind: 'mortar' }, x + Math.cos(a) * 6, y - 8, Math.cos(a) * sp, -Math.sin(a) * sp,
          { isSub: true, damage: spec.cluster.damage, radius: spec.cluster.radius, maxAge: 8, art: p.weaponId });
      }
    }
  }

  // ------------------------------------------------------------------ turn flow
  private nextCharacter(): Character | undefined {
    if (DUMMY_LEVELS[String(this.setup.practice)] && !this.sparring) { this.lastTeam = 'player'; return this.hero(); }
    if (this.setup.coop) {
      // co-op round: every living hero in order (host, friend), then one enemy (the boss and its minions take turns)
      if (!this.roundQueue.length) {
        const ids = this.chars.filter((c) => c.team === 'player' && c.alive).map((c) => c.id);
        const foes = this.chars.filter((c) => c.team === 'enemy' && !c.totem);
        for (let k = 0; k < foes.length; k++) {
          const i = (this.teamIdx.enemy + k) % foes.length;
          if (foes[i].alive) { this.teamIdx.enemy = i + 1; ids.push(foes[i].id); break; }
        }
        this.roundQueue = ids;
      }
      while (this.roundQueue.length) {
        const c = this.char(this.roundQueue.shift()!);
        if (c?.alive && this.alive('enemy').length && this.alive('player').length) { this.lastTeam = c.team; return c; }
      }
      return undefined;
    }
    const order: Character['team'][] = this.lastTeam === 'player' ? ['enemy', 'player'] : ['player', 'enemy'];
    for (const team of order) {
      const list = this.chars.filter((c) => c.team === team && !c.totem);
      if (!list.some((c) => c.alive)) continue;
      for (let k = 0; k < list.length; k++) {
        const i = (this.teamIdx[team] + k) % list.length;
        if (list[i].alive) { this.teamIdx[team] = i + 1; this.lastTeam = team; return list[i]; }
      }
    }
    return undefined;
  }

  private beginTurn(): void {
    // Nyx: if a hero is close once its turn is over, it slips away into the shadows
    const prev = this.current();
    if (prev?.alive && this.boss?.def.blinkAway && prev.id === this.boss.charId && this.enemiesOf(prev).some((h) => !h.totem && Math.hypot(h.x - prev.x, h.y - prev.y) < 260)) {
      this.teleport(prev);
      this.float(prev.x, prev.y - 60, 'SLIPS AWAY', '#b08aff', true);
    }
    const c = this.nextCharacter();
    if (!c) { this.finish(); return; }
    if (this.boss && c.id === this.boss.charId) {
      this.bossTurns++;
      if (this.boss.def.wardTotems && this.bossTurns % 2 === 0) this.spawnWardTotem();
    }
    this.turnNo++;
    this.turnsBy[c.id] = (this.turnsBy[c.id] ?? 0) + 1;
    this.currentId = c.id;
    this.turnFired = false;
    this.shotsThisTurn = 0;
    this.hooksThisTurn = 0;
    this.placedThisTurn = 0;
    this.specialsThisTurn = 0;
    this.rooted = false;
    this.charging = false;
    const span = this.map?.wind;
    const windScale = this.setup.mode === 'boss' ? 0.9 : { easy: 0.5, medium: 0.75, hard: 1 }[this.setup.difficulty];
    const gust = this.rng() * 2 - 1;
    // hand-made maps set their own weakest and strongest wind
    this.wind = Math.round((span ? Math.sign(gust) * (span[0] + (span[1] - span[0]) * Math.abs(gust)) : gust * windScale) * 10) / 10;
    if (this.galeTurns > 0) { this.galeTurns--; this.wind = (this.wind >= 0 ? 1 : -1) * Math.round((2 + this.rng() * 0.6) * 10) / 10; }
    if (this.steadyWind !== null) this.wind = this.steadyWind;
    c.jetFuel = c.abilities.includes('flight') ? 2.5 : 0;
    c.jetItem = false;
    if (!this.setup.practice && this.rng() < 0.14 && this.crates.length < 2) this.spawnCrate();
    c.power = 0;
    if (this.setup.practice === 'specials') this.refillTest();
    if (!this.canUse(c, c.weaponId)) c.weaponId = c.quickBar.find((id) => this.canUse(c, id)) ?? 'bazooka';
    this.sounds.push('turn');

    // toxic clouds: 50 damage to whoever starts a turn inside (once, however many overlap); they age once per round
    const inCloud = this.clouds.find((cl) => Math.hypot(c.x - cl.x, c.y - 12 - cl.y) < cl.r + c.look.size);
    if (inCloud && c.alive) {
      const res = poisonResist(c);
      if (res >= 1) this.float(c.x, c.y - 44, 'IMMUNE', '#aaffaa');
      else this.damage(null, c, Math.max(1, Math.round(inCloud.damage * (1 - res))), undefined, { noCrit: true, fixed: true, color: '#9bff3a', element: 'poison' });
    }
    if (c.team === 'player') {
      for (const cl of this.clouds) cl.turns--;
      // a spent cloud is gone at once: one last thin puff drifts off and it stops being drawn
      for (const cl of this.clouds) if (cl.turns <= 0) this.particlesBurst(cl.x, cl.y, 10, '#c8f0a0', cl.r * 0.8, 'smoke');
      this.clouds = this.clouds.filter((cl) => cl.turns > 0);
    }

    ageEmbers(this);
    // burning oil ages once a round, on the first living player's turn
    if (c === this.alive('player')[0]) ageOil(this);

    // statuses
    let skip = false;
    for (const s of c.statuses) {
      if ((s.id === 'poison' || s.id === 'burning') && c.alive) {
        this.byBarrel = s.id === 'burning' && c.oilBurn === 'player';
        {
          const dealt = this.damage(null, c, s.value, undefined, { noCrit: true, fixed: !!s.ghost, color: s.ghost ? '#6dff8f' : s.id === 'poison' ? '#9bff3a' : '#ff9a3a', element: s.id === 'poison' ? 'poison' : 'fire' });
          const by = s.ghost && this.char(s.ghost);
          if (by) countAbility(by, 'ghost_fire', dealt);
        }
        this.byBarrel = false;
        if (s.id === 'burning' && s.turns <= 1) c.oilBurn = undefined;
      }
      if (s.id === 'frozen') { skip = true; this.float(c.x, c.y - 50, 'FROZEN', '#aaf0ff', true); }
      s.turns--;
    }
    c.statuses = c.statuses.filter((s) => s.turns > 0 && !(s.id === 'shield' && s.value <= 0));

    naturesMend(this, c);

    // telegraphs owned by this character fire now
    const tgs = this.telegraphs.filter((t) => t.ownerId === c.id);
    if (tgs.length && c.alive) {
      this.telegraphs = this.telegraphs.filter((t) => t.ownerId !== c.id);
      for (const t of tgs) this.airstrike(c, 'airstrike', { ...getItem('airstrike')!.weapon!, radius: 34 }, { x: t.x, y: c.y }, t.count, t.damage, 0);
      this.phase = 'flight'; this.turnFired = true; this.phaseT = 0;
      this.banner = { text: 'The barrage lands!', t: 1.5, color: '#ff7a3a' };
      return;
    }

    if (!c.alive || skip) { this.phase = 'settle'; this.settleT = 0; this.phaseT = 0; return; }
    this.phase = 'aim';
    this.timer = PHYS.TURN_TIME;
    if (c.ai) this.ai.begin(c);
    else this.banner = { text: this.setup.coop && c.id !== this.localHeroId ? `${c.name}'s turn` : 'Your turn!', t: 1.2, color: '#ffffff' };
  }

  /** Chest weapon test level: the stacks and the crate come back once they are gone. */
  private refillTest(): void {
    const c = this.hero()!, at = SPECIAL_LEVEL.crate;
    for (const id of SPECIAL_IDS) if (c.ammo[id] <= 0) c.ammo[id] = TEST_STACK;
    if (!this.crates.length) this.crates.push({ id: this.pid++, x: at.x, y: at.y - 200, vy: 70, landed: false, chute: true, loot: { scrap: 1 } });
  }

  endTurn(): void {
    this.charging = false;
    const c = this.current();
    if (c?.rope) this.letGo(c);
    this.phase = 'settle';
    this.settleT = 0;
    this.phaseT = 0;
  }

  private finish(): void {
    if (this.phase === 'over') return;
    const heroAlive = this.alive('player').length > 0;
    const enemyAlive = this.alive('enemy').length > 0;
    this.result = heroAlive && !enemyAlive ? 'win' : 'lose';
    this.phase = 'over';
    this.sounds.push(this.result === 'win' ? 'win' : 'lose');
  }

  private checkOver(): boolean {
    if (this.setup.practice) return false;
    const heroAlive = this.alive('player').length > 0;
    const bossDead = this.boss ? !this.char(this.boss.charId)?.alive : false;
    if (!heroAlive || !this.alive('enemy').length || bossDead) {
      if (bossDead) for (const c of this.alive('enemy')) { c.alive = false; this.particlesBurst(c.x, c.y - 10, 10, '#ffffff', 100, 'smoke'); }
      this.finish();
      return true;
    }
    return false;
  }

  world(): ProjectileWorld {
    return {
      terrain: this.terrain,
      waterLevel: this.waterLevel,
      charAt: (x, y, p) => {
        for (const c of this.chars) {
          if (!c.alive) continue;
          if (c.id === p.ownerId && p.age < 0.25) continue;
          const r = c.look.size;
          if (Math.hypot(c.x - x, c.y - r - y) < r) return c.id;
        }
        for (const h of this.hazards) if (h.kind === 'barrel' && Math.hypot(h.x - x, h.y - 14 - y) < 14) return 'barrel';
        if (barrelAt(this, x, y)) return 'barrel';
        return null;
      },
      charPos: (id) => { const c = this.char(id); return c && c.alive ? { x: c.x, y: c.y } : null; },
    };
  }

  // ------------------------------------------------------------------ tick
  update(dt: number): void {
    this.phaseT += dt;
    this.clock += dt;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    this.shake = Math.max(0, this.shake - dt * 30);
    const cur = this.current();

    // characters
    for (const c of this.chars) {
      if (!c.alive) continue;
      c.hurtT = Math.max(0, c.hurtT - dt);
      const thrust = c === cur && this.canMove() ? this.thrust : 0;
      // Corvid glide: slow, steerable descent
      if (c === cur && this.glide && !this.rooted && !c.grounded && !c.rope && c.abilities.includes('glide') && c.vy > 0) {
        c.vy = Math.min(c.vy, 70);
        c.flip = undefined; c.leap = undefined;
        if (this.glide !== 2) { c.vx = clamp(c.vx + this.glide * 260 * dt, -170, 170); c.facing = this.glide; }
        c.fallStartY = c.y;
      }
      this.stepCrouch(c, dt);
      let ev: ReturnType<typeof stepCharacter>;
      if (this.map?.inkFloor) stepSlide(this, c, c === cur ? this.slideDir : 0, dt);
      const flying = c.grounded ? 0 : c.vx;
      if (c.climb) {
        // Felid climbing: stuck to the surface, no gravity. Falls off if the ground is blown away.
        if (!climbStep(c, this.terrain, 1, 0)) this.leaveClimb(c);
        ev = {};
        if (c.climb) { c.grounded = true; c.vx = 0; c.vy = 0; if (c.y - c.look.size * 0.5 > this.waterLevel) ev.ko = 'water'; }
        else ev = stepCharacter(c, this.terrain, dt, this.waterLevel, thrust);
      } else if (c.drill) {
        this.stepDrill(c, dt, c === cur ? this.drillSteer : 0);
        ev = {};
        if (c.y - c.look.size * 0.5 > this.waterLevel) { ev.ko = 'water'; c.drill = undefined; }
      } else if (c.rope) {
        // while the hook flies the character still falls, stands or walks
        if (c.rope.state === 'flying') ev = stepCharacter(c, this.terrain, dt, this.waterLevel, thrust);
        else ev = {};
        this.swing(c, dt, c === cur && !this.rooted ? this.ropeInput : { swing: 0, climb: 0 });
        if (ev.ko) { /* already out */ } else if (c.y - c.look.size * 0.5 > this.waterLevel) ev.ko = 'water';
        else if (c.x < -PHYS.OUT_OF_BOUNDS_MARGIN || c.x > this.width + PHYS.OUT_OF_BOUNDS_MARGIN) ev.ko = 'out';
      } else ev = stepCharacter(c, this.terrain, dt, this.waterLevel, thrust);
      if (flying && c.grounded) landOnInk(this, c, flying);
      // no water below: falling off the map is what kills
      if (this.map?.waterLevel === null && !ev.ko && c.y > this.height + 50) ev.ko = 'out';
      // the first moments after a rope release don't count as a fall
      if (c.releasedAt !== undefined) {
        if (c.grounded) c.releasedAt = undefined;
        else if (this.clock - c.releasedAt < ROPE.noFallDamageTime) c.fallStartY = c.y;
      }
      if (c.grounded && !ev.ko) c.barrelBlown = undefined;
      if (this.flags.length && c === cur) this.checkFlags(c);
      // backflip spin animation
      if (c.flip && (c.rope?.state === 'attached' || c.climb || c.drill)) c.flip = undefined;
      stepSpin(c, this.terrain, this.waterLevel, dt);
      // no fall damage by design. Bogling: escape the water once per battle
      if (ev.ko === 'water' && c.abilities.includes('swim_escape') && !c.swimUsed && this.swimEscape(c)) ev.ko = undefined;
      if (ev.ko === 'water' && c.abilities.includes('no_drown') && this.swimEscape(c, 'TELEPORTED BACK UP!', true)) ev.ko = undefined;
      if (ev.ko) {
        c.rope = undefined;
        const wasCurrent = c === cur;
        this.kill(c, ev.ko);
        if (wasCurrent && (this.phase === 'aim' || this.phase === 'retreat')) this.endTurn();
      }
    }
    this.slideDir = 0;
    this.thrust = 0;
    this.glide = 0;
    this.drillSteer = 0;
    if (!this.climbMoved && cur?.climb) cur.climb.d = 0;
    this.climbMoved = false;
    this.updateFires(dt);
    this.updateCrates(dt);
    this.updateHazards(dt);
    updateBarrels(this, dt);
    updatePuddles(this);
    updateMagnets(this, dt);
    updateEmbers(this, dt);
    updateRaids(this, dt, (r, x, y, vx, vy) => {
      const o = this.char(r.ownerId), spec = getItem('airstrike')!.weapon!;
      if (o) this.spawn(o, r.weaponId, { ...spec, kind: 'mortar' }, x, y, vx, vy, { isSub: true, damage: r.damage, radius: r.radius });
    });
    if (this.shower) { const o = this.char(this.shower.ownerId)!; updateShower(this, dt, getItem(METEOR_ID)!.weapon!, (id, spec, x, y, vx, vy) => this.spawn(o, id, spec, x, y, vx, vy, { isSub: true })); }

    // projectiles
    const w = this.world();
    for (const p of this.projectiles) {
      if (p.dead) continue;
      p.env.wind = this.wind;
      const px0 = p.x, py0 = p.y, before = { bounces: p.bounces ?? 0, fuse: p.fuse, stuck: !!p.stuck };
      const hit = stepProjectile(p, w, FIRED.has(p.spec.kind) ? dt * PHYS.SHOT_PACE : dt);
      p.travelled = (p.travelled ?? 0) + Math.hypot(p.x - px0, p.y - py0);
      bombSounds(this, p, before);
      if (!hit) continue;
      p.dead = true;
      if (hit.type === 'explode' && SHOWS_IMPACT.has(p.spec.kind)) this.weaponEvents.push({ kind: 'impact', x: hit.x, y: hit.y, weaponId: p.weaponId || p.art || '', blast: p.spec.gasOnly ? 60 : p.radius > 20 ? p.radius : undefined });
      if (hit.type === 'explode') this.explode(this.char(p.ownerId), hit.x, hit.y, { damage: p.damage * this.rangeMult(p, hit.x, hit.y), radius: p.radius, spec: p.spec, isSub: p.isSub, weaponId: p.weaponId, ...specialBlast(p.weaponId), ...(p.weaponId === METEOR_ID ? { crater: METEOR.crater, sound: 'meteor_boom' as const } : {}) });
      else if (hit.type === 'water' && (p.spec.fire || p.spec.status?.id === 'burning')) fireOnWater(this, hit.x);
      if (p.weaponId === METEOR_ID) meteorLanded(this, p, hit.type === 'explode' ? hit : null);
      if (hit.type === 'water' && this.map?.waterLevel !== null) { this.sounds.push('splash'); this.particlesBurst(hit.x, hit.y, 8, '#cfefff', 150, 'bubble'); }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    if (this.mark && (this.mark.t += dt) > 0.3 && !this.raids.some((r) => !r.dropped) && this.shower?.landed !== 0 && !this.projectiles.some((p) => p.homeTo)) this.mark = null;

    this.updateFx(dt);

    switch (this.phase) {
      case 'start':
        if (this.phaseT > 1.2 && this.allSettled()) this.beginTurn();
        break;
      case 'aim':
        this.timer -= dt;
        if (cur && cur.ai) this.ai.update(dt);
        if (this.timer <= 0) { this.banner = { text: "Time's up!", t: 1, color: '#ffb0b0' }; this.endTurn(); }
        if (cur && !cur.alive) this.endTurn();
        break;
      case 'flight':
        if (!this.projectiles.length && !this.shower && !this.raids.some(raidDropping) && this.phaseT > 0.3) {
          if (this.checkOver()) break;
          if (this.rooted) { this.endTurn(); break; }
          this.phase = 'retreat';
          this.timer = cur && !cur.ai && cur.alive ? PHYS.RETREAT_TIME : 0.4;
          this.phaseT = 0;
        }
        break;
      case 'retreat':
        this.timer -= dt;
        if (this.timer <= 0) this.endTurn();
        break;
      case 'settle':
        // wait until everything has landed and nobody is still taking damage (capped so it can't stall)
        if (this.allSettled() && (!this.damageInProgress() || this.phaseT > 12)) this.settleT += dt; else this.settleT = 0;
        if (this.settleT > 0.5) {
          if (!this.checkOver()) this.beginTurn();
        }
        break;
      case 'over':
        break;
    }
  }

  allSettled(): boolean {
    return !this.projectiles.length && !this.shower && !this.raids.some(raidDropping) && this.alive().every((c) => c.grounded && !c.crouch && !c.rope && !c.drill && !c.slide) && this.crates.every((c) => c.landed) && this.hazards.every((h) => !h.fuse && !h.vy) && this.barrels.every((o) => o.rest && !o.fuse);
  }

  /** Damage is still landing (someone is burning or was just hit): the next turn waits for it. */
  damageInProgress(): boolean {
    return this.clock - this.lastHurtAt < 0.9 || this.alive().some((c) => !!c.burnT);
  }

  // ------------------------------------------------------------------ supply crates
  private rollLoot(): Record<string, number> {
    const loot: Record<string, number> = {};
    const picks = 1 + (this.rng() < 0.35 ? 1 : 0);
    for (let i = 0; i < picks; i++) {
      let r = this.rng();
      let id = 'scrap';
      for (const [m, w] of CRATE_TABLE) { if (r < w) { id = m; break; } r -= w; }
      const rare = id === 'core' || id === 'storm' || id === 'ember';
      loot[id] = (loot[id] ?? 0) + (rare ? 1 : 1 + Math.floor(this.rng() * 2));
    }
    return loot;
  }

  spawnCrate(): void {
    const zone = this.map?.crateZones[Math.floor(this.rng() * this.map.crateZones.length)] ?? [120, this.width - 120];
    const sp = pickSpawns(this.terrain, this.waterStart, zone[0], zone[1], 1, Math.floor(this.rng() * 1e9))[0];
    if (!sp || sp.y <= 0) return;
    this.crates.push({ id: this.pid++, x: sp.x, y: -80, vy: 70, landed: false, chute: true, loot: this.rollLoot() });
    this.banner = { text: 'A supply crate is dropping!', t: 1.6, color: '#e8c070' };
  }

  private updateCrates(dt: number): void {
    for (const cr of this.crates) {
      if (cr.landed && !this.terrain.isSolid(cr.x, cr.y + 1) && !this.terrain.isSolid(cr.x - 8, cr.y + 1) && !this.terrain.isSolid(cr.x + 8, cr.y + 1)) cr.landed = false;
      if (!cr.landed) {
        // drifts down on a parachute; free-falls if its ground is blown away later
        cr.vy = cr.chute ? 70 : Math.min(cr.vy + 600 * dt, 500);
        const ny = cr.y + Math.max(20, cr.vy) * dt;
        let y = cr.y;
        while (y < ny && !this.terrain.isSolid(cr.x, y + 1)) y += 1;
        cr.y = y;
        if (this.terrain.isSolid(cr.x, cr.y + 1)) { cr.landed = true; cr.chute = false; cr.vy = 0; }
      }
    }
    // pick up
    for (const cr of this.crates) {
      for (const c of this.alive()) {
        if (Math.hypot(c.x - cr.x, c.y - c.look.size - (cr.y - 11)) > c.look.size + 16) continue;
        cr.dead = true;
        if (c.team === 'player') {
          for (const [k, n] of Object.entries(cr.loot)) this.loot[k] = (this.loot[k] ?? 0) + n;
          this.stats.crates++;
          const txt = Object.entries(cr.loot).map(([k, n]) => `+${n} ${getItem(k)?.name ?? k}`).join('  ');
          this.float(cr.x, cr.y - 40, txt, '#ffe08a', true);
          this.sounds.push('heal');
        } else this.float(cr.x, cr.y - 40, `${c.name} smashed the crate`, '#d8c0a0');
        break;
      }
    }
    this.crates = this.crates.filter((cr) => !cr.dead && cr.y < this.waterLevel);
  }

  // ------------------------------------------------------------------ barrels and mines
  private updateHazards(dt: number): void {
    for (const h of [...this.hazards]) {
      const floor = () => [-7, 0, 7].some((dx) => this.terrain.isSolid(h.x + dx, h.y + 1));
      if (!floor()) {
        h.vy = Math.min(h.vy + 700 * dt, 500);
        const end = h.y + h.vy * dt;
        while (h.y < end && !floor()) h.y += 1;
      } else h.vy = 0;
      if (h.kind === 'mine' && !h.fuse && this.alive().some((c) => Math.abs(c.x - h.x) < c.look.size + 8 && Math.abs(c.y - h.y) < 26)) { h.fuse = 0.7; this.sounds.push('click'); }
      if (h.y > Math.min(this.waterLevel + 10, this.height + 60)) { this.hazards = this.hazards.filter((o) => o !== h); continue; }
      if (!h.fuse) continue;
      h.fuse -= dt;
      if (h.fuse > 0) continue;
      this.hazards = this.hazards.filter((o) => o !== h);
      const blast = HAZARD_BLAST[h.kind];
      this.explode(undefined, h.x, h.y - 10, { ...blast, spec: { ...getItem('dynamite')!.weapon!, knockback: blast.knockback }, isSub: true });
    }
  }

  // ------------------------------------------------------------------ fx
  float(x: number, y: number, text: string, color: string, big = false): void {
    this.floaters.push({ x, y, text, color, t: 0, big });
  }

  particlesBurst(x: number, y: number, n: number, color: string, speed: number, kind: Particle['kind']): void {
    this.netOut?.fx.push([Math.round(x), Math.round(y), n, color, speed, kind]);
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = speed * (0.3 + this.rng() * 0.7);
      const up = kind === 'smoke' || kind === 'bubble';
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (kind === 'debris' ? speed * 0.4 : 0),
        life: 0, max: kind === 'smoke' ? 1.2 : kind === 'debris' ? 1.6 : 0.6 + this.rng() * 0.5,
        color: kind === 'debris' && this.rng() < 0.4 ? this.theme.dirt[1] : color,
        size: kind === 'smoke' ? 8 + this.rng() * 10 : kind === 'debris' ? 2 + this.rng() * 4 : 2 + this.rng() * 2,
        g: up ? -40 : kind === 'debris' ? 700 : 200, kind,
      });
    }
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
  }

  private updateFx(dt: number): void {
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.g * dt;
      p.vx *= 1 - (p.kind === 'smoke' ? 2 : 0.5) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'debris' && this.terrain.isSolid(p.x, p.y)) { p.vy *= -0.3; p.vx *= 0.5; p.y -= 2; }
    }
    this.particles = this.particles.filter((p) => p.life < p.max && p.y < this.waterLevel + 20);
    for (const f of this.floaters) { f.t += dt; f.y -= 28 * dt; }
    this.floaters = this.floaters.filter((f) => f.t < 1.6);
    for (const b of this.bolts) b.t -= dt;
    this.bolts = this.bolts.filter((b) => b.t > 0);
  }

  /** Sniper and Railgun (straight line) and the Homing Missile (distance flown) hit harder from further away: up to +rangeBonus at 1200 px (nothing under 200 px). */
  rangeMult(p: Projectile, x: number, y: number): number {
    const bonus = p.spec.rangeBonus ?? 0;
    if (!bonus || p.ox === undefined || p.oy === undefined) return 1;
    const dist = p.spec.rangeByPath ? (p.travelled ?? 0) : Math.hypot(x - p.ox, y - p.oy);
    const f = clamp((dist - 200) / 1000, 0, 1);
    if (f >= 0.25) this.float(x, y - 60, `LONG SHOT +${Math.round(f * bonus * 100)}%`, '#ffe08a');
    return 1 + f * bonus;
  }

  /** Old Moss (every 2nd boss turn): a one-hit ward totem rises somewhere on the map; the boss takes 35% damage while it stands. */
  spawnWardTotem(): void {
    if (!this.boss || this.chars.some((c) => c.totem && c.alive)) return;
    const spots = pickSpawns(this.terrain, this.waterLevel, 100, this.width - 100, 8, Math.floor(this.rng() * 1e9)).filter((p) => p.y > 0 && p.y < this.waterLevel - 20);
    const sp = spots[Math.floor(this.rng() * spots.length)];
    if (!sp) return;
    const t = createTotem(this.boss.def, ++this.totemCount, 1);
    t.x = sp.x; t.y = sp.y - 1; t.grounded = false; t.fallStartY = t.y;
    this.chars.push(t);
    this.particlesBurst(t.x, t.y - 10, 18, '#b8f0ff', 140, 'spark');
    this.banner = { text: 'A ward totem rises! Break it: until then the boss takes only 35% damage.', t: 3, color: '#b8f0ff' };
    this.sounds.push('phase');
  }

  /** Poison grenade: no explosion, a hiss of gas that leaves a big cloud and poisons whoever is in it. */
  private gasBurst(owner: Character | undefined, x: number, y: number, spec: WeaponSpec, isSub: boolean): void {
    const r = spec.cloud!.radius * (isSub ? 0.5 : 1);
    this.clouds.push({ x, y: y - 10, r, turns: spec.cloud!.turns, damage: CLOUD_DAMAGE, ownerId: owner?.id ?? '' });
    this.particlesBurst(x, y - 10, 26, '#9bff3a', r * 1.4, 'smoke');
    this.sounds.push('splash');
    for (const c of this.alive()) {
      if (Math.hypot(c.x - x, c.y - c.look.size - y) > r + c.look.size) continue;
      if (spec.status && poisonResist(c) < 1) this.addStatus(c, spec.status);
    }
  }

  private pushTerrain(ev: TerrainEvent): void {
    this.terrainEvents.push(ev);
    this.terrainLog.push(ev);
    groundChanged(this, ev);
    this.netOut?.terrain.push(ev);
  }

  /** Co-op resync: replay a terrain edit (same shapes as carve/bunker/bury). */
  applyTerrainEvent(ev: TerrainEvent): void {
    if (ev.type === 'carve') this.terrain.carveCircle(ev.x, ev.y, ev.r);
    else {
      const R = ev.r, inner = ev.inner ?? 0;
      const size = ev.half === 'bottom' ? inner - 2 : inner - 14;
      this.terrain.applyShape(ev.x, ev.y, R, (dx, dy) => {
        const d2 = dx * dx + dy * dy;
        return d2 <= R * R && d2 >= inner * inner && (ev.half === 'bottom' ? dy > -size * 0.15 : dy < size);
      }, 1);
    }
    this.terrainEvents.push(ev);
  }

  private freshTerrain(): TerrainMask {
    if (this.setup.practice === 'barrels') return barrelLevel(W, H);
    if (this.setup.practice === 'backflip') return backflipLevel(W, H);
    if (this.setup.practice === 'meteors') return meteorLevel(W, H);
    if (this.setup.practice === 'specials') return specialLevel(W, H);
    if (this.setup.practice) return ropeLevel(W, H);
    return mapTerrain(this.map!);
  }

  // ------------------------------------------------------------------ co-op lockstep
  private static NOT_STATE = new Set(['setup', 'theme', 'terrain', 'rng', 'ai', 'particles', 'weaponEvents', 'abilityEvents', 'sounds', 'netOut', 'localHeroId', 'aiDebug', 'terrainEvents', 'terrainLog', 'width', 'height', 'boss', 'map', 'waterStart']);

  /** Everything the fight depends on, as plain JSON (co-op: the host sends it when the two games drift apart). */
  saveState(): Record<string, unknown> {
    const self = this as unknown as Record<string, unknown>;
    const f: Record<string, unknown> = {};
    for (const k of Object.keys(self)) if (!Battle.NOT_STATE.has(k) && typeof self[k] !== 'function') f[k] = self[k];
    const boss = this.boss ? { ...this.boss, def: undefined, defId: this.setup.bossId } : null;
    return JSON.parse(JSON.stringify({ f, boss, ai: this.ai.save(), terrain: this.terrainLog })) as Record<string, unknown>;
  }

  /** Load a saveState(). Returns true when the ground had to be rebuilt (the screen must repaint it). */
  loadState(s: Record<string, unknown>): boolean {
    const self = this as unknown as Record<string, unknown>;
    for (const [k, v] of Object.entries(s.f as Record<string, unknown>)) self[k] = v;
    const boss = s.boss as (BossState & { defId?: string }) | null;
    if (boss && this.boss) { const { defId: _d, ...rest } = boss; Object.assign(this.boss, rest, { def: this.boss.def }); }
    this.ai.load(s.ai as Record<string, unknown>);
    const log = s.terrain as TerrainEvent[];
    if (JSON.stringify(log) === JSON.stringify(this.terrainLog)) return false;
    this.terrain.data.set(this.freshTerrain().data);
    this.terrain.revision++;
    this.terrainLog = [];
    for (const ev of log) { this.applyTerrainEvent(ev); this.terrainLog.push(ev); }
    this.terrainEvents.length = 0;
    return true;
  }

  /** Short fingerprint of the fight, compared between the two co-op games. */
  stateHash(): number {
    const r = (v: number) => Math.round(v * 100);
    const parts: number[] = [this.rngA, this.turnNo, r(this.clock), this.projectiles.length, this.terrainLog.length];
    for (const c of this.chars) parts.push(r(c.x), r(c.y), r(c.hp), c.alive ? 1 : 0, r(c.aimAngle), c.rebirthUsed ? 1 : 0);
    for (const p of this.projectiles) parts.push(r(p.x), r(p.y));
    for (const p of this.crates) parts.push(r(p.x), r(p.y));
    parts.push(this.specialsThisTurn, this.rooted ? 1 : 0);
    for (const h of this.hazards) parts.push(r(h.x), r(h.y), r(h.fuse));
    for (const o of this.barrels) parts.push(r(o.x), r(o.y), r(o.fuse), r(o.down));
    for (const o of this.oils) parts.push(o.pts.length, o.turns, o.lit ? 1 : 0);
    for (const e of this.embers) parts.push(r(e.x), r(e.y), e.turns);
    for (const q of this.raids) parts.push(r(q.x), q.dir, r(q.t), q.dropped);
    if (this.shower) parts.push(r(this.shower.x), this.shower.dir, r(this.shower.t), this.shower.landed);
    let h = 0x811c9dc5;
    for (const v of parts) { h ^= v | 0; h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }


  // ------------------------------------------------------------------ boss hooks (used by AI)
  summonMinions(n: number): void {
    if (!this.boss) return;
    const b = this.char(this.boss.charId)!;
    for (let i = 0; i < n; i++) {
      const m = createMinion(this.boss.def, b.stats.damageMult, ++this.boss.minionCount);
      const x = clamp(b.x + (i % 2 ? 1 : -1) * (80 + i * 50), 60, this.width - 60);
      const gy = findGroundY(this.terrain, x, 0);
      m.x = x; m.y = (gy ?? b.y) - 1; m.grounded = false; m.fallStartY = m.y;
      this.chars.push(m);
      this.particlesBurst(x, 40, 12, '#ffffff', 100, 'smoke');
    }
  }

  teleport(c: Character): void {
    const hero = this.hero();
    const sp = pickSpawns(this.terrain, this.waterStart, 100, this.width - 100, 6, Math.floor(this.rng() * 1e6));
    const far = sp.filter((p) => p.y > 0).sort((a, b) => Math.abs(b.x - (hero?.x ?? 0)) - Math.abs(a.x - (hero?.x ?? 0)))[0];
    if (!far) return;
    this.particlesBurst(c.x, c.y - 15, 16, '#7a4aff', 120, 'smoke');
    c.x = far.x; c.y = far.y - 1; c.grounded = false; c.fallStartY = c.y; c.vx = 0; c.vy = 0;
    this.particlesBurst(c.x, c.y - 15, 16, '#b08aff', 120, 'smoke');
  }

  /** The water rises for the rest of the fight. */
  flood(amount: number): void {
    const rise = Math.min(amount, FLOOD_MAX - (this.waterStart - this.waterLevel));
    if (rise <= 0) return;
    this.waterLevel -= rise;
    this.particlesBurst(this.width / 2, this.waterLevel, 30, '#bfe8ff', 300, 'bubble');
    this.sounds.push('splash');
  }

  /** Storm winds for the next round. */
  gale(turns: number): void { this.galeTurns = turns; this.float(this.width / 2, 200, 'A GALE RISES', '#bfe8ff', true); }

  armorUp(c: Character, value: number): void { this.addStatus(c, { id: 'armored', turns: 2, value }); this.float(c.x, c.y - 60, 'ARMOR UP', '#c0c8d0', true); }

  poisonRain(owner: Character, damage: number): void {
    for (const t of this.enemiesOf(owner)) {
      this.spawn(owner, 'poison_grenade', { ...getItem('poison_grenade')!.weapon!, kind: 'mortar', gasOnly: false, cloud: { radius: 70, turns: 2, damage } }, t.x + (this.rng() - 0.5) * 60, -50, 0, 200, { isSub: false, damage: damage * 1.5, radius: 26 });
    }
  }

  telegraph(owner: Character, x: number, count: number, damage: number): void {
    this.telegraphs.push({ x, radius: count * 15 + 30, count, damage, ownerId: owner.id });
  }
}
