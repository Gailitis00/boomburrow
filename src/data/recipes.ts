import type { Item, Recipe } from './types';

/**
 * Workbench recipes. Every upgrade path is a single line, so each item appears in exactly one path.
 * Weapons: the previous weapon (it is replaced by the upgrade).
 * Masks and artifacts: two masks/artifacts you own (both are merged into the upgrade).
 * Everything is paid in coins or in gems, the player's choice (see gemPrice in rpg/shop.ts), and needs a level.
 */
export const RECIPES: Recipe[] = [
  // weapons
  // Cluster Mortar -> Toxic Cluster -> (Plague Mortar | Frost Mortar): pick one route
  { id: 'r_toxic_cluster', output: 'toxic_cluster', inputs: ['cluster_mortar'], coins: 750, requiredLevel: 4 },
  { id: 'r_plague_mortar', output: 'plague_mortar', inputs: ['toxic_cluster'], coins: 1750, requiredLevel: 7 },
  { id: 'r_frost_mortar', output: 'frost_mortar', inputs: ['toxic_cluster'], coins: 1500, requiredLevel: 6 },
  { id: 'r_storm_orb', output: 'storm_orb', inputs: ['shock_orb'], coins: 1150, requiredLevel: 5 },
  { id: 'r_plasma_bazooka', output: 'plasma_bazooka', inputs: ['bazooka'], coins: 1500, requiredLevel: 5 },
  { id: 'r_railgun', output: 'railgun', inputs: ['sniper'], coins: 2250, requiredLevel: 7 },
  { id: 'r_heavy_wrench', output: 'heavy_wrench', inputs: ['wrench'], coins: 900, requiredLevel: 3 },
  { id: 'r_dragon_shotgun', output: 'dragon_shotgun', inputs: ['sawed_off'], coins: 1150, requiredLevel: 5 },
  // masks
  { id: 'r_plague_visage', output: 'plague_visage', inputs: ['gas_mask', 'medic_cap'], coins: 3500, requiredLevel: 6 },
  { id: 'r_warlord_helm', output: 'warlord_helm', inputs: ['horned_helm', 'tactician_visor'], coins: 6000, requiredLevel: 8 },
  // artifacts
  { id: 'r_titan_core', output: 'titan_core', inputs: ['heavy_core', 'wind_feather'], coins: 4500, requiredLevel: 6 },
  { id: 'r_blood_idol', output: 'blood_idol', inputs: ['vampire_fang', 'thorn_idol'], coins: 7000, requiredLevel: 8 },
];

export const recipeFor = (outputId: string): Recipe | undefined => RECIPES.find((r) => r.output === outputId);

/** Crafted masks and artifacts get a red glow around their picture: the class that turns it on (`.crafted` in the screens' CSS). */
export const craftedClass = (it: Item): string => ((it.category === 'mask' || it.category === 'artifact') && recipeFor(it.id) ? 'crafted' : '');
