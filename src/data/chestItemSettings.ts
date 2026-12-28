/**
 * The four masks and artifacts that only chests give (which chest: data/chestSettings.ts, how long: CHESTS.exclusiveHours).
 * Every number of their abilities is here; the fight, the item texts and the tests read this object.
 */
export const CHEST_ITEMS = {
  /** Wooden Staff, Nature's Mend */
  staff: { /** HP at the start of each of your turns */ heal: 8, /** your attacks are this much weaker */ damageCut: 0.05 },
  /** Lantern, Guiding Light */
  lantern: { /** wind moves your shots this much less */ windCut: 0.5, critChance: 0.1 },
  /** Phoenix Mask, Rebirth: once a match */
  phoenix: { /** share of max HP you come back with */ hp: 0.3, damage: 25, /** px from your middle, a bit more than a Grenade reaches */ radius: 110 },
  /** Burning Skeleton Mask, Ghost Fire */
  skull: { damage: 8, turns: 2 },
};

/** Ids of the four, in the order of their chests: Rare, Epic, Boss, Co-op. */
export const CHEST_ITEM_IDS = ['wooden_staff', 'spirit_lantern', 'phoenix_mask', 'burning_skull'] as const;
export type ChestItemId = (typeof CHEST_ITEM_IDS)[number];

/** Ability names, by passive id. */
export const ABILITY_NAMES: Record<string, string> = { natures_mend: 'Nature\u2019s Mend', guiding_light: 'Guiding Light', rebirth: 'Rebirth', ghost_fire: 'Ghost Fire' };
