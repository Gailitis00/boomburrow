import type { Recipe } from './types';

/**
 * Workbench recipes. Every upgrade path is a single line, so each item appears in exactly one path.
 * Weapons: the previous weapon (it is replaced by the upgrade) + materials from supply crates + coins.
 * Masks and artifacts: two masks/artifacts you own (both are merged into the upgrade) + a lot of coins + a level. No materials.
 */
export const RECIPES: Recipe[] = [
  // weapons
  // Cluster Mortar -> Toxic Cluster -> (Plague Mortar | Frost Mortar): pick one route
  { id: 'r_toxic_cluster', output: 'toxic_cluster', inputs: ['cluster_mortar'], materials: { toxin: 3, powder: 2 }, coins: 750, requiredLevel: 4 },
  { id: 'r_plague_mortar', output: 'plague_mortar', inputs: ['toxic_cluster'], materials: { toxin: 5, oil: 2, core: 1 }, coins: 1750, requiredLevel: 7 },
  { id: 'r_frost_mortar', output: 'frost_mortar', inputs: ['toxic_cluster'], materials: { crystal: 4, powder: 2, storm: 1 }, coins: 1500, requiredLevel: 6 },
  { id: 'r_storm_orb', output: 'storm_orb', inputs: ['shock_orb'], materials: { storm: 2, wire: 3 }, coins: 1150, requiredLevel: 5 },
  { id: 'r_plasma_bazooka', output: 'plasma_bazooka', inputs: ['bazooka'], materials: { scrap: 6, wire: 2, ember: 1 }, coins: 1500, requiredLevel: 5 },
  { id: 'r_railgun', output: 'railgun', inputs: ['sniper'], materials: { scrap: 4, wire: 3, core: 1 }, coins: 2250, requiredLevel: 7 },
  { id: 'r_heavy_wrench', output: 'heavy_wrench', inputs: ['wrench'], materials: { scrap: 4, hide: 2 }, coins: 900, requiredLevel: 3 },
  { id: 'r_dragon_shotgun', output: 'dragon_shotgun', inputs: ['sawed_off'], materials: { ember: 2, oil: 2, hide: 1 }, coins: 1150, requiredLevel: 5 },
  // masks
  { id: 'r_plague_visage', output: 'plague_visage', inputs: ['gas_mask', 'medic_cap'], materials: {}, coins: 3500, requiredLevel: 6 },
  { id: 'r_warlord_helm', output: 'warlord_helm', inputs: ['horned_helm', 'tactician_visor'], materials: {}, coins: 6000, requiredLevel: 8 },
  // artifacts
  { id: 'r_titan_core', output: 'titan_core', inputs: ['heavy_core', 'wind_feather'], materials: {}, coins: 4500, requiredLevel: 6 },
  { id: 'r_blood_idol', output: 'blood_idol', inputs: ['vampire_fang', 'thorn_idol'], materials: {}, coins: 7000, requiredLevel: 8 },
];

export const recipeFor = (outputId: string): Recipe | undefined => RECIPES.find((r) => r.output === outputId);
