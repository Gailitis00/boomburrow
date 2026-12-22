import type { RaceDef, RaceId } from './types';

/**
 * Playable races. Each unlocks at a level and is then bought once. Every race has
 * 2-3 bonuses, and most have a movement ability that changes how you cross the map.
 */
export const RACES: RaceDef[] = [
  { id: 'burrower', name: 'Burrower', unlockLevel: 1, cost: {}, stats: { hp: 20 }, abilities: [],
    passives: [{ id: 'knockback_resist', value: 0.15, text: '-15% knockback taken' }],
    perks: ['+20 HP', 'Steady footing: -15% knockback', 'The all-rounder every soldier starts as'],
    look: { body: '#a8825a', belly: '#d9c7a4', species: 'burrower' }, lore: 'Hardy diggers of the ruin valleys.' },
  { id: 'felid', name: 'Felid', unlockLevel: 3, cost: { coins: 1200 }, stats: { critChance: 0.05, mobility: 0.1 }, abilities: ['wall_climb'],
    passives: [{ id: 'jump_bonus', value: 0.25, text: '+25% jump height' }],
    perks: ['Double-tap Jump to climb: walk on walls and ceilings', '+25% jump height', '+5% crit, +10% speed'],
    look: { body: '#6e6a70', belly: '#cfc8c0', species: 'felid' }, lore: 'Silent climbers of the old towers.' },
  { id: 'bogling', name: 'Bogling', unlockLevel: 5, cost: { coins: 1700 }, stats: { hp: 10 }, abilities: ['super_jump', 'swim_escape'],
    passives: [{ id: 'poison_resist', value: 0.5, text: '50% poison protection' }, { id: 'jump_bonus', value: 0.7, text: '+70% jump height' }],
    perks: ['Huge leaps: +70% jump height', 'Survives one fall into water per battle', '+50% poison protection'],
    look: { body: '#5f7f4a', belly: '#c8d49a', species: 'bogling' }, lore: 'Swamp-born, slippery, hard to drown.' },
  { id: 'delver', name: 'Delver', unlockLevel: 7, cost: { coins: 2300 }, stats: { hp: 40, armor: 2 }, abilities: ['dig'],
    passives: [],
    perks: ['Tunnels straight through terrain by walking', '+40 HP', '+2 armor'],
    look: { body: '#5a4a44', belly: '#b89a88', species: 'delver' }, lore: 'Nothing stands in a Delver\u2019s way for long.' },
  { id: 'stoneborn', name: 'Stoneborn', unlockLevel: 9, cost: { coins: 2800, gems: 5 }, stats: { armor: 7, hp: 30, mobility: -0.12 }, abilities: [],
    passives: [{ id: 'knockback_resist', value: 0.8, text: '-80% knockback taken' }, { id: 'freeze_resist', value: 1, text: 'Cannot be frozen' }],
    perks: ['+7 armor and +30 HP (but 12% slower)', 'Barely moved by blasts: -80% knockback', 'Cannot be frozen'],
    look: { body: '#7d7a72', belly: '#a8a296', species: 'stoneborn' }, lore: 'Living masonry from the deep quarries.' },
  { id: 'corvid', name: 'Corvid', unlockLevel: 12, cost: { coins: 3400, gems: 7 }, stats: { critChance: 0.1, damage: 0.05 }, abilities: ['glide'],
    passives: [{ id: 'aim_assist', value: 1, text: 'Longer trajectory preview' }],
    perks: ['Glides: hold Up in the air to fall slowly', '+10% crit, +5% damage', 'Longer aim preview'],
    look: { body: '#2e3038', belly: '#6a6e7a', species: 'corvid' }, lore: 'Sharp-eyed scouts of the high spires.' },
  { id: 'wyrmling', name: 'Wyrmling', unlockLevel: 15, cost: { coins: 4500, gems: 12 }, stats: { damage: 0.1, hp: 20 }, abilities: ['flight'],
    passives: [{ id: 'burn_resist', value: 0.5, text: '50% fire protection' }],
    perks: ['Flies: hold Up for 2.5 s of flight every turn', '+50% fire protection', '+10% damage, +20 HP'],
    look: { body: '#7a3a2e', belly: '#d8a066', species: 'wyrmling' }, lore: 'Young dragons, already dangerous.' },
];

const BY_ID = new Map(RACES.map((r) => [r.id, r]));
export const getRace = (id: string): RaceDef => BY_ID.get(id as RaceId) ?? RACES[0];
export const isRaceId = (id: unknown): id is RaceId => typeof id === 'string' && BY_ID.has(id as RaceId);
