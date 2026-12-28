/**
 * Everything about chests and keys: where keys drop, what each chest can hold and how likely it is.
 * Change it here and nowhere else: the rolls, the reward lists on the parchment, the hints under the chests, the
 * Chest Island's lock and the tests all read this object. Chances are fractions (0.07 = 7%).
 *
 * The exclusives of the Rare, Epic, Boss and Co-op Chest are the real ones (data/chestItemSettings.ts).
 *
 * TODO: the reward lists, amounts, weights and the Common Chest's exclusive are stand-ins until the chest design sheet
 * (chests-and-keys.png) is here. So are which bots drop which key and how often bosses do.
 */
import type { Difficulty } from './types';

export type ChestId = 'common' | 'rare' | 'epic' | 'boss' | 'coop';
export const CHEST_IDS: ChestId[] = ['common', 'rare', 'epic', 'boss', 'coop'];

/** One line of a chest's list. `weight` = how likely it is against the other lines of the same chest. */
export type ChestLine = { weight: number } & (
  | { kind: 'coins'; min: number; max: number }
  | { kind: 'gems'; min: number; max: number }
  /** one of these weapons, single-use: it goes on the player's stack and is gone once fired */
  | { kind: 'weapon'; ids: string[] }
  /** a mask or artifact lent for CHESTS.exclusiveHours */
  | { kind: 'exclusive'; id: string }
  | { kind: 'jackpot'; coins: number; gems: number });

export interface ChestDef {
  name: string;
  /** under a chest without keys */
  hint: string;
  /** chance of a second reward (always another line of the list) */
  second: number;
  list: ChestLine[];
}

/** Weapons that come from chests and nowhere else. */
const CHEST_ONLY = ['magnet_bomb', 'swap_ray', 'titan_grenade'];

export const CHESTS = {
  /** the Chest Island opens and keys start to drop at this level */
  unlockLevel: 4,
  /** an exclusive mask or artifact stays this long; getting it again adds as much */
  exclusiveHours: 12,

  /** Keys are only ever won by playing. */
  keys: {
    bots: { chance: 0.07, key: { easy: 'common', medium: 'rare', hard: 'epic' } as Record<Exclude<Difficulty, 'boss'>, ChestId> },
    /** solo bosses from this number on */
    bosses: { from: 6, chance: 1, key: 'boss' as ChestId, /** only the first win of the day against each boss */ oncePerDay: true },
    coop: { chance: 1, key: 'coop' as ChestId },
  },

  chests: {
    common: {
      name: 'COMMON', hint: 'Get a key from bot matches', second: 0.3,
      list: [
        { kind: 'coins', min: 40, max: 90, weight: 50 }, { kind: 'gems', min: 1, max: 1, weight: 20 },
        { kind: 'weapon', ids: ['molotov', 'poison_grenade', 'dynamite', ...CHEST_ONLY], weight: 22 }, { kind: 'exclusive', id: 'mask_fizzwick', weight: 8 },
      ],
    },
    rare: {
      name: 'RARE', hint: 'Get a key from bot matches', second: 0.4,
      list: [
        { kind: 'coins', min: 100, max: 200, weight: 46 }, { kind: 'gems', min: 1, max: 2, weight: 22 },
        { kind: 'weapon', ids: ['cluster_mortar', 'freeze_orb', 'shock_orb', ...CHEST_ONLY], weight: 22 }, { kind: 'exclusive', id: 'wooden_staff', weight: 10 },
      ],
    },
    epic: {
      name: 'EPIC', hint: 'Get a key from bot matches', second: 0.5,
      list: [
        { kind: 'coins', min: 200, max: 400, weight: 42 }, { kind: 'gems', min: 2, max: 4, weight: 22 },
        { kind: 'weapon', ids: ['airstrike', 'homing_missile', ...CHEST_ONLY], weight: 22 }, { kind: 'exclusive', id: 'spirit_lantern', weight: 11 },
        { kind: 'jackpot', coins: 2000, gems: 10, weight: 3 },
      ],
    },
    boss: {
      name: 'BOSS', hint: 'Get a key from bosses 6+', second: 0.6,
      list: [
        { kind: 'coins', min: 250, max: 500, weight: 38 }, { kind: 'gems', min: 2, max: 5, weight: 24 },
        { kind: 'weapon', ids: ['airstrike', 'homing_missile', 'meteor_shower', ...CHEST_ONLY], weight: 25 }, { kind: 'exclusive', id: 'phoenix_mask', weight: 13 },
      ],
    },
    coop: {
      name: 'CO-OP', hint: 'Get a key from co-op bosses', second: 0.6,
      list: [
        { kind: 'coins', min: 300, max: 550, weight: 38 }, { kind: 'gems', min: 3, max: 5, weight: 24 },
        { kind: 'weapon', ids: ['airstrike', 'cluster_mortar', 'meteor_shower', ...CHEST_ONLY], weight: 25 }, { kind: 'exclusive', id: 'burning_skull', weight: 13 },
      ],
    },
  } as Record<ChestId, ChestDef>,
};
