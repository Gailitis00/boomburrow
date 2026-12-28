/**
 * Turns game objects into economy log records, so the game itself only needs one line per event.
 * Read-only: nothing here changes the battle or the profile.
 */
import type { Battle } from '../game/battle';
import type { Profile } from '../data/types';
import type { Payout } from '../rpg/rewards';
import { getItem } from '../data/items';
import { BOSSES, BOSS_NODES } from '../data/bosses';
import { coopNode, COOP_NODES } from '../data/coop';
import { RECIPES } from '../data/recipes';
import { getRace } from '../data/races';
import { itemEvent, matchEnd, type MatchMode } from './econ';
import { ABILITY_NAMES } from '../data/chestItemSettings';

const RARE = new Set(['core', 'storm', 'ember']);
export const materialType = (id: string): 'common' | 'rare' => (RARE.has(id) ? 'rare' : 'common');
const nameOf = (id: string) => getItem(id)?.name ?? id;

export function matchMode(b: Battle): MatchMode {
  if (b.setup.coop) return 'co-op';
  if (b.setup.mode === 'boss') return 'boss';
  return `bots ${b.setup.difficulty}` as MatchMode;
}

/** How many Workbench steps an item is from its base item (0 = bought as it is). */
export function upgradeDepth(id: string): number {
  let n = 0, cur = id;
  for (let r = RECIPES.find((x) => x.output === cur); r && n < 20; r = RECIPES.find((x) => x.output === cur)) { n++; cur = r.inputs[0]; }
  return n;
}

/** Upgrade levels of what the player fights with: Workbench steps of each quick-bar weapon plus forge tiers of mask and artifact. */
export function equippedUpgradeLevels(p: Profile): number {
  let n = 0;
  for (const id of p.loadout.quickBar) n += upgradeDepth(id);
  for (const id of [p.loadout.mask, p.loadout.artifact]) if (id) n += (p.inventory[id]?.tier ?? 0) + upgradeDepth(id);
  return n;
}

export interface MatchBefore { level: number; streak: number; weapons: string[]; mask: string; artifact: string; upgradeLevels: number }
/** What the player had going into the result: call just before settleBattle. */
export function beforeSettle(p: Profile): MatchBefore {
  return {
    level: p.level, streak: p.streak.wins,
    weapons: p.loadout.quickBar.map(nameOf), mask: p.loadout.mask ? nameOf(p.loadout.mask) : '', artifact: p.loadout.artifact ? nameOf(p.loadout.artifact) : '',
    upgradeLevels: equippedUpgradeLevels(p),
  };
}

/** Log a finished fight from the battle and its payout. */
export function logMatch(p: Profile, b: Battle, pay: Payout, before: MatchBefore): void {
  if (b.setup.practice) return;
  // materials kept: what the crates gave, the rest came from the boss
  const sources: { material: string; name: string; type: 'common' | 'rare'; count: number; source: string }[] = [];
  for (const [m, n] of Object.entries(pay.materials)) {
    const crate = Math.min(n, pay.win ? b.loot[m] ?? 0 : 0);
    if (crate) sources.push({ material: m, name: nameOf(m), type: materialType(m), count: crate, source: 'supply crate' });
    if (n - crate > 0) sources.push({ material: m, name: nameOf(m), type: materialType(m), count: n - crate, source: 'boss' });
  }
  const hero = b.char(b.localHeroId);
  for (const [id, u] of Object.entries(hero?.abilityUse ?? {})) {
    const worn = [hero!.look.mask, hero!.artifact].find((w) => w && getItem(w)?.passiveEffect?.id === id);
    itemEvent({ item: nameOf(worn ?? id), event: 'ability', ability: ABILITY_NAMES[id] ?? id, times: u.times, amount: Math.round(u.amount), mode: matchMode(b) });
  }
  const bossId = b.setup.bossId;
  const coop = !!b.setup.coop;
  const bossNo = bossId ? (coop ? COOP_NODES.indexOf(coopNode(bossId)!) : BOSS_NODES.findIndex((n) => n.id === b.setup.nodeId || n.bossId === bossId)) + 1 : 0;
  matchEnd({
    mode: matchMode(b), map: b.map?.name ?? (bossId ? BOSSES[bossId]?.name ?? '' : 'generated'), race: getRace(p.race).name, win: pay.win,
    result: pay.win ? 'win' : pay.forfeit ? 'forfeit' : 'loss', rewardReason: pay.reason,
    coinsTotal: pay.coins, coinsBase: pay.baseCoins, coinsPerformance: pay.performanceCoins, coinsStreakBonus: pay.streakCoins, coinsOtherBonus: 0,
    xp: pay.xp, rubies: pay.gems, materials: { ...pay.materials }, ...(pay.key ? { key: pay.key } : {}),
    damageDealt: Math.round(b.stats.damageDealt), damageTaken: Math.round(b.stats.damageTaken), shots: b.stats.shots, knockouts: b.stats.kills,
    turns: b.turnNo, winStreakBefore: before.streak,
    weaponUses: Object.fromEntries(Object.entries(b.weaponUses[b.localHeroId] ?? {}).map(([id, n]) => [nameOf(id), n])),
    materialSources: sources,
    boss: bossId ? {
      boss: BOSSES[bossId]?.name ?? bossId, bossNo, coop, level: before.level,
      weapons: before.weapons, mask: before.mask, artifact: before.artifact, upgradeLevels: before.upgradeLevels,
    } : undefined,
  });
}
