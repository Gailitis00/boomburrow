import type { BossDef, BossNode, Reward } from './types';

export const BOSSES: Record<string, BossDef> = {
  scientist: {
    id: 'scientist', maskId: 'mask_fizzwick', damageMult: 0.85, name: 'Dr. Fizzwick', title: 'The Mad Scientist', species: 'burrower', body: '#e8e2d0', belly: '#ffffff',
    baseHp: 380, armor: 2, weapons: ['poison_grenade', 'bazooka', 'cluster_mortar'], phases: [0.66, 0.33],
    abilities: [
      { kind: 'summon', fromPhase: 1, cooldown: 3, value: 1, text: 'releases a lab drone!' },
      { kind: 'poison_rain', fromPhase: 2, cooldown: 3, value: 14, text: 'opens the toxic vents!' },
    ],
    minion: { name: 'Lab Drone', hp: 90, weapons: ['hunting_rifle'], species: 'burrower', body: '#b8c4cc' },
    theme: 'lab', layout: 'hills',
  },
  shaman: {
    id: 'shaman', maskId: 'mask_moss', damageMult: 1.0, name: 'Old Moss', title: 'The Mire Shaman', species: 'bogling', body: '#7a9a5a', belly: '#c9d8a0', wardTotems: true, swimOnce: true,
    baseHp: 520, armor: 4, weapons: ['shock_orb', 'freeze_orb', 'bazooka'], phases: [0.6, 0.3],
    abilities: [
      { kind: 'heal', fromPhase: 0, cooldown: 3, value: 70, text: 'chants a healing hymn.' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 2, text: 'calls bog sprites!' },
    ],
    minion: { name: 'Bog Sprite', hp: 70, weapons: ['grenade'], species: 'bogling', body: '#5fae7a' },
    theme: 'swamp', layout: 'islands',
  },
  mech: {
    id: 'mech', maskId: 'mask_grind', damageMult: 1.2, name: 'GR-1ND', title: 'The Foundry Mech', species: 'stoneborn', body: '#9aa3ad', belly: '#d0d6dc', plating: 300,
    baseHp: 700, armor: 10, weapons: ['bazooka', 'hunting_rifle', 'cluster_mortar'], phases: [0.66, 0.33],
    abilities: [
      { kind: 'armor', fromPhase: 1, cooldown: 4, value: 0.5, text: 'locks its armor plates! (-50% damage taken)' },
      { kind: 'telegraph_barrage', fromPhase: 1, cooldown: 3, value: 6, text: 'marks a target zone... missiles inbound next turn!' },
    ],
    minion: { name: 'Rivet Bot', hp: 100, weapons: ['shotgun'], species: 'stoneborn', body: '#c97b5a' },
    theme: 'forge', layout: 'canyon',
  },
  shadow: {
    id: 'shadow', maskId: 'mask_nyx', damageMult: 1.4, name: 'Nyx', title: 'The Umbral Warden', species: 'felid', body: '#3a2a5a', belly: '#6a4a9a', noDrown: true, blinkAway: true, dodge: 0.05,
    baseHp: 900, armor: 12, weapons: ['homing_missile', 'sniper', 'grenade', 'airstrike'], phases: [0.7, 0.4],
    abilities: [
      { kind: 'teleport', fromPhase: 0, cooldown: 2, value: 0, text: 'melts into the shadows...' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 2, text: 'conjures shades!' },
      { kind: 'telegraph_barrage', fromPhase: 2, cooldown: 3, value: 5, text: 'curses the ground! Move!' },
    ],
    minion: { name: 'Shade', hp: 80, weapons: ['grenade'], species: 'felid', body: '#2a1f40' },
    theme: 'dusk', layout: 'islands',
  },
  frost: {
    id: 'frost', maskId: 'mask_skarn', damageMult: 1.5, name: 'Skarn', title: 'The Frost Wyrm', species: 'wyrmling', body: '#7ab8d8', belly: '#e0f4ff', noDrown: true,
    baseHp: 1100, armor: 14, weapons: ['frost_mortar', 'freeze_orb', 'bazooka'], phases: [0.66, 0.33],
    abilities: [
      { kind: 'gale', fromPhase: 0, cooldown: 3, value: 3, text: 'whips up a blizzard wind!' },
      { kind: 'heal', fromPhase: 1, cooldown: 4, value: 90, text: 'freezes its wounds shut.' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 2, text: 'calls ice whelps!' },
      { kind: 'telegraph_barrage', fromPhase: 2, cooldown: 3, value: 6, text: 'breathes a blizzard over the zone!' },
    ],
    minion: { name: 'Ice Whelp', hp: 110, weapons: ['freeze_orb'], species: 'wyrmling', body: '#a8d8f0' },
    theme: 'dusk', layout: 'canyon',
  },
  golem: {
    id: 'golem', maskId: 'mask_basalt', damageMult: 1.6, name: 'Basalt', title: 'The Living Mountain', species: 'stoneborn', body: '#4a4440', belly: '#ff7a2a', noDrown: true,
    baseHp: 1350, armor: 18, weapons: ['cluster_mortar', 'bazooka', 'shotgun'], phases: [0.66, 0.33],
    abilities: [
      { kind: 'armor', fromPhase: 0, cooldown: 4, value: 0.5, text: 'hardens into solid rock! (-50% damage taken)' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 2, text: 'breaks off rock shards!' },
      { kind: 'telegraph_barrage', fromPhase: 2, cooldown: 3, value: 7, text: 'shakes loose a rockfall!' },
    ],
    minion: { name: 'Rock Shard', hp: 140, weapons: ['grenade'], species: 'stoneborn', body: '#6a625a' },
    theme: 'forge', layout: 'hills',
  },
  raven: {
    id: 'raven', maskId: 'mask_morrow', damageMult: 1.7, name: 'Morrow', title: 'The Storm Raven', species: 'corvid', body: '#2a3040', belly: '#5a6a8a', noDrown: true,
    baseHp: 1550, armor: 18, weapons: ['storm_orb', 'sniper', 'homing_missile'], phases: [0.7, 0.4],
    abilities: [
      { kind: 'gale', fromPhase: 0, cooldown: 3, value: 3, text: 'beats up a storm wind!' },
      { kind: 'teleport', fromPhase: 0, cooldown: 2, value: 0, text: 'rides the wind elsewhere...' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 2, text: 'calls the murder!' },
      { kind: 'telegraph_barrage', fromPhase: 2, cooldown: 3, value: 7, text: 'summons a lightning storm!' },
    ],
    minion: { name: 'Crow', hp: 120, weapons: ['hunting_rifle'], species: 'corvid', body: '#1a1e28' },
    theme: 'dusk', layout: 'islands',
  },
  bogking: {
    id: 'bogking', maskId: 'mask_grub', damageMult: 1.8, name: 'Grublord', title: 'The Bog King', species: 'bogling', body: '#5a7a3a', belly: '#c8b860', noDrown: true,
    baseHp: 1800, armor: 20, weapons: ['toxic_cluster', 'plague_mortar', 'poison_grenade'], phases: [0.66, 0.33],
    abilities: [
      { kind: 'flood', fromPhase: 1, cooldown: 3, value: 40, text: 'floods the bog! The water rises.' },
      { kind: 'poison_rain', fromPhase: 0, cooldown: 3, value: 18, text: 'belches a swamp fog!' },
      { kind: 'heal', fromPhase: 1, cooldown: 3, value: 120, text: 'wallows in the mud.' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 3, text: 'spawns tadpole guards!' },
    ],
    minion: { name: 'Tadpole Guard', hp: 120, weapons: ['poison_grenade'], species: 'bogling', body: '#7a9a4a' },
    theme: 'swamp', layout: 'islands',
  },
  reaper: {
    id: 'reaper', maskId: 'mask_hollow', damageMult: 1.9, name: 'Hollow Whisker', title: 'The Night Stalker', species: 'felid', body: '#1e1a22', belly: '#4a3a52', noDrown: true,
    baseHp: 2050, armor: 20, weapons: ['railgun', 'sawed_off', 'homing_missile'], phases: [0.7, 0.4],
    abilities: [
      { kind: 'teleport', fromPhase: 0, cooldown: 2, value: 0, text: 'vanishes into the night...' },
      { kind: 'armor', fromPhase: 1, cooldown: 4, value: 0.5, text: 'wraps itself in shadow! (-50% damage taken)' },
      { kind: 'telegraph_barrage', fromPhase: 1, cooldown: 3, value: 7, text: 'marks its prey...' },
    ],
    minion: { name: 'Alley Shade', hp: 130, weapons: ['shotgun'], species: 'felid', body: '#2a2430' },
    theme: 'dusk', layout: 'canyon',
  },
  driller: {
    id: 'driller', maskId: 'mask_gorrak', damageMult: 2.0, name: 'Gorrak', title: 'The Deep Driller', species: 'delver', body: '#6a4a3a', belly: '#c89a6a', noDrown: true,
    baseHp: 2350, armor: 24, weapons: ['plasma_bazooka', 'cluster_mortar', 'shotgun'], phases: [0.66, 0.33],
    abilities: [
      { kind: 'flood', fromPhase: 2, cooldown: 3, value: 40, text: 'breaks an underground spring! The water rises.' },
      { kind: 'armor', fromPhase: 0, cooldown: 4, value: 0.5, text: 'plates up with drill steel! (-50% damage taken)' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 2, text: 'sends in the dig crew!' },
      { kind: 'telegraph_barrage', fromPhase: 1, cooldown: 3, value: 8, text: 'sets mining charges!' },
    ],
    minion: { name: 'Dig Crew', hp: 150, weapons: ['grenade'], species: 'delver', body: '#8a6a4a' },
    theme: 'forge', layout: 'canyon',
  },
  inferno: {
    id: 'inferno', maskId: 'mask_pyraxis', damageMult: 2.15, name: 'Pyraxis', title: 'The Ember Tyrant', species: 'wyrmling', body: '#8a1a14', belly: '#ffb03a', noDrown: true,
    baseHp: 2700, armor: 24, weapons: ['dragon_shotgun', 'plasma_bazooka', 'homing_missile'], phases: [0.7, 0.45, 0.2],
    abilities: [
      { kind: 'gale', fromPhase: 1, cooldown: 3, value: 3, text: 'stirs a firestorm wind!' },
      { kind: 'heal', fromPhase: 1, cooldown: 4, value: 160, text: 'drinks from the magma.' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 2, text: 'hatches fire drakes!' },
      { kind: 'telegraph_barrage', fromPhase: 2, cooldown: 2, value: 8, text: 'rains fire from the sky!' },
    ],
    minion: { name: 'Fire Drake', hp: 160, weapons: ['bazooka'], species: 'wyrmling', body: '#c8401a' },
    theme: 'forge', layout: 'islands',
  },
  warlock: {
    id: 'warlock', maskId: 'mask_malgrin', damageMult: 2.35, name: 'Malgrin', title: 'The Hex Warlock', species: 'corvid', body: '#5a3a7a', belly: '#c8a0e8', noDrown: true,
    baseHp: 3100, armor: 28, weapons: ['storm_orb', 'plague_mortar', 'freeze_orb'], phases: [0.7, 0.45, 0.2],
    abilities: [
      { kind: 'heal', fromPhase: 0, cooldown: 3, value: 180, text: 'drinks a stolen life.' },
      { kind: 'teleport', fromPhase: 1, cooldown: 2, value: 0, text: 'blinks through a hex circle...' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 3, text: 'raises hexed thralls!' },
      { kind: 'poison_rain', fromPhase: 2, cooldown: 3, value: 22, text: 'curses the sky!' },
    ],
    minion: { name: 'Hexed Thrall', hp: 190, weapons: ['shock_orb'], species: 'corvid', body: '#7a5a9a' },
    theme: 'swamp', layout: 'canyon',
  },
  titan: {
    id: 'titan', maskId: 'mask_aurex', damageMult: 2.5, name: 'AUREX', title: 'The Gilded Titan', species: 'stoneborn', body: '#c8a040', belly: '#ffe8a0', noDrown: true,
    baseHp: 3550, armor: 32, weapons: ['railgun', 'plasma_bazooka', 'frost_mortar'], phases: [0.75, 0.5, 0.25],
    abilities: [
      { kind: 'armor', fromPhase: 0, cooldown: 4, value: 0.5, text: 'seals its golden plates! (-50% damage taken)' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 2, text: 'deploys gilded sentries!' },
      { kind: 'telegraph_barrage', fromPhase: 1, cooldown: 2, value: 9, text: 'locks orbital cannons on the zone!' },
    ],
    minion: { name: 'Gilded Sentry', hp: 210, weapons: ['hunting_rifle'], species: 'stoneborn', body: '#d8b050' },
    theme: 'forge', layout: 'hills',
  },
  plague: {
    id: 'plague', maskId: 'mask_morbus', damageMult: 2.65, name: 'Dr. Morbus', title: 'The Plague Doctor', species: 'burrower', body: '#3a3a34', belly: '#8a8a70', noDrown: true,
    baseHp: 4000, armor: 34, weapons: ['plague_mortar', 'toxic_cluster', 'railgun'], phases: [0.75, 0.5, 0.25],
    abilities: [
      { kind: 'flood', fromPhase: 0, cooldown: 3, value: 40, text: 'opens the sewer gates! The water rises.' },
      { kind: 'gale', fromPhase: 2, cooldown: 3, value: 3, text: 'blows a foul wind!' },
      { kind: 'poison_rain', fromPhase: 0, cooldown: 3, value: 26, text: 'unleashes the miasma!' },
      { kind: 'heal', fromPhase: 1, cooldown: 3, value: 200, text: 'injects a dark tonic.' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 3, text: 'releases plague rats!' },
      { kind: 'telegraph_barrage', fromPhase: 2, cooldown: 2, value: 9, text: 'marks the zone for quarantine!' },
    ],
    minion: { name: 'Plague Rat', hp: 200, weapons: ['poison_grenade'], species: 'burrower', body: '#5a5a4a' },
    theme: 'lab', layout: 'islands',
  },
  abyss: {
    id: 'abyss', maskId: 'mask_abyss', damageMult: 2.85, name: 'Vorr', title: 'The Abyss Sovereign', species: 'delver', body: '#0e0a1a', belly: '#3a8a9a', noDrown: true,
    baseHp: 4600, armor: 38, weapons: ['railgun', 'plague_mortar', 'storm_orb', 'homing_missile'], phases: [0.75, 0.5, 0.25],
    abilities: [
      { kind: 'flood', fromPhase: 0, cooldown: 3, value: 40, text: 'pulls the sea up over the land!' },
      { kind: 'teleport', fromPhase: 0, cooldown: 2, value: 0, text: 'folds through the dark...' },
      { kind: 'armor', fromPhase: 1, cooldown: 4, value: 0.5, text: 'drinks the light! (-50% damage taken)' },
      { kind: 'summon', fromPhase: 1, cooldown: 4, value: 3, text: 'opens a rift of horrors!' },
      { kind: 'poison_rain', fromPhase: 2, cooldown: 3, value: 22, text: 'lets the abyss seep in!' },
      { kind: 'telegraph_barrage', fromPhase: 3, cooldown: 2, value: 9, text: 'collapses the sky! Move!' },
    ],
    minion: { name: 'Rift Horror', hp: 180, weapons: ['shock_orb'], species: 'delver', body: '#1a1430' },
    theme: 'dusk', layout: 'islands',
  },
};

const rw = (coins: number, xp: number, materials: Record<string, number>, gems = 0): Reward => ({ coins, xp, gems, materials });

/**
 * One difficulty per boss; each boss in the chain is tougher than the last.
 * Positions are on the treasure map (0..1). From Nyx (boss 4) onwards bosses can't drown: they teleport back up onto dry land.
 */
export const BOSS_NODES: BossNode[] = [
  // sea 1
  { id: 'n_scientist', bossId: 'scientist', x: 0.12, y: 0.74, requiredLevel: 2, reward: rw(300, 140, {}, 1) },
  { id: 'n_shaman', bossId: 'shaman', x: 0.3, y: 0.3, requires: 'n_scientist', requiredLevel: 2, reward: rw(450, 200, {}, 2) },
  { id: 'n_mech', bossId: 'mech', x: 0.5, y: 0.66, requires: 'n_shaman', requiredLevel: 4, reward: rw(650, 280, {}, 3) },
  { id: 'n_shadow', bossId: 'shadow', x: 0.7, y: 0.26, requires: 'n_mech', requiredLevel: 6, reward: rw(900, 400, {}, 5) },
  { id: 'n_frost', bossId: 'frost', x: 0.88, y: 0.7, requires: 'n_shadow', requiredLevel: 7, reward: rw(1100, 480, {}, 6) },
  // sea 2
  { id: 'n_golem', bossId: 'golem', x: 0.12, y: 0.3, requires: 'n_frost', requiredLevel: 8, reward: rw(1300, 560, {}, 7) },
  { id: 'n_raven', bossId: 'raven', x: 0.3, y: 0.72, requires: 'n_golem', requiredLevel: 10, reward: rw(1550, 650, {}, 8) },
  { id: 'n_bogking', bossId: 'bogking', x: 0.52, y: 0.36, requires: 'n_raven', requiredLevel: 11, reward: rw(1800, 750, {}, 9) },
  { id: 'n_reaper', bossId: 'reaper', x: 0.7, y: 0.76, requires: 'n_bogking', requiredLevel: 13, reward: rw(2100, 860, {}, 10) },
  { id: 'n_driller', bossId: 'driller', x: 0.88, y: 0.32, requires: 'n_reaper', requiredLevel: 14, reward: rw(2400, 980, {}, 12) },
  // sea 3
  { id: 'n_inferno', bossId: 'inferno', x: 0.12, y: 0.68, requires: 'n_driller', requiredLevel: 16, reward: rw(2800, 1120, {}, 14) },
  { id: 'n_warlock', bossId: 'warlock', x: 0.3, y: 0.28, requires: 'n_inferno', requiredLevel: 18, reward: rw(3200, 1250, {}, 16) },
  { id: 'n_titan', bossId: 'titan', x: 0.5, y: 0.7, requires: 'n_warlock', requiredLevel: 20, reward: rw(3600, 1400, {}, 18) },
  { id: 'n_plague', bossId: 'plague', x: 0.7, y: 0.3, requires: 'n_titan', requiredLevel: 22, reward: rw(4100, 1600, {}, 20) },
  { id: 'n_abyss', bossId: 'abyss', x: 0.88, y: 0.72, requires: 'n_plague', requiredLevel: 24, reward: rw(5000, 2000, {}, 25) },
];

/** Bosses are shown five to a page ("sea") on the treasure map. */
export const BOSSES_PER_PAGE = 5;

/** Arena skirmish rewards by bot difficulty (materials only come from supply crates). */
export const ARENA_REWARDS: Record<'easy' | 'medium' | 'hard', Reward> = {
  easy: rw(70, 40, {}),
  medium: rw(110, 65, {}),
  hard: rw(160, 95, {}),
};

/** Win reward for an arena fight: more bots pay more. */
export function arenaReward(diff: 'easy' | 'medium' | 'hard', bots: number): Reward {
  const r = ARENA_REWARDS[diff];
  const n = Math.max(1, bots);
  return { ...r, coins: Math.round(r.coins * (1 + (n - 1) * 0.6)), xp: Math.round(r.xp * (1 + (n - 1) * 0.5)), gems: diff === 'hard' && n >= 3 ? 1 : 0 };
}
