import type { Profile } from '../data/types';
import { MAX_BUY_USES, STARTER_ITEMS, getItem, maxUses } from '../data/items';
import { MAX_LEVEL } from './progression';
import { isRaceId } from '../data/races';
import { ACHIEVEMENTS } from '../data/achievements';
import { DEFAULT_KEYS, sanitizeKeys } from '../data/keybinds';
import { freshTokens } from './tokens';
import { CHEST_IDS } from '../data/chestSettings';
import { AFFIXES, affixSlots, MAX_TIER } from './forge';
import { serverNow } from '../core/serverClock';

export const SAVE_KEY = 'boomburrow.save';
export const SAVE_VERSION = 7;

export function newProfile(): Profile {
  const inventory: Profile['inventory'] = {};
  for (const id of STARTER_ITEMS) inventory[id] = { itemId: id };
  return {
    version: SAVE_VERSION,
    name: 'Rookie',
    level: 1, xp: 0, statPoints: 0,
    allocated: { hp: 0, armor: 0, damage: 0, mobility: 0 },
    race: 'burrower',
    races: ['burrower'],
    achievements: {},
    coins: 400, gems: 3,
    materials: { scrap: 0, toxin: 0, crystal: 0, core: 0, powder: 0, wire: 0, hide: 0, oil: 0, ember: 0, storm: 0 },
    inventory,
    loadout: { mask: null, artifact: null, quickBar: ['bazooka', 'grapple', 'grenade', 'shotgun', 'hunting_rifle', 'wrench'] },
    progress: {},
    settings: { sound: true, debug: false, keys: { ...DEFAULT_KEYS } },
    stats: { wins: 0, losses: 0, shots: 0, kills: 0, bossKills: 0, damage: 0, crates: 0, ropes: 0, crafted: 0, flawless: 0, bigHits: 0, barrelKills: 0 },
    tokens: freshTokens(Date.now()),
    streak: { wins: 0 },
    keys: { common: 0, rare: 0, epic: 0, boss: 0, coop: 0 },
    specials: {},
  };
}

type AnyObj = Record<string, any>;

/**
 * Migration guard: each step upgrades from version N to N+1. Unknown/corrupt input
 * falls back to a fresh profile instead of crashing the game.
 */
const MIGRATIONS: Record<number, (s: AnyObj) => AnyObj> = {
  // v1 stored inventory as { id: count } and a single "artifact" slot
  1: (s) => {
    const inv: AnyObj = {};
    for (const [id, c] of Object.entries(s.inventory ?? {})) inv[id] = { itemId: id, count: Number(c) || 0, stars: 0 };
    return { ...s, version: 2, inventory: inv, loadout: { mask: s.loadout?.mask ?? null, artifacts: [s.loadout?.artifact ?? null, null, null], quickBar: s.loadout?.quickBar ?? [] } };
  },
  // v2 had no materials/settings/stats
  2: (s) => ({ ...s, version: 3, materials: s.materials ?? { scrap: 0, toxin: 0, crystal: 0, core: 0 }, settings: s.settings ?? { sound: true, debug: false }, stats: s.stats ?? { wins: 0, losses: 0, shots: 0 } }),
  // v3 had ammo counts, 3 artifact slots, tiered boss progress; v4: ownership, 1 held artifact, grapple by default
  3: (s) => {
    const inv: AnyObj = {};
    for (const [id, o] of Object.entries((s.inventory ?? {}) as AnyObj)) if (o && (o.count === -1 || o.count > 0)) inv[id] = { itemId: id };
    inv.grapple = { itemId: 'grapple' };
    const progress: AnyObj = {};
    for (const [k, v] of Object.entries((s.progress ?? {}) as AnyObj)) progress[k] = Array.isArray(v) ? v.length : Number(v) || 0;
    const qb: string[] = Array.isArray(s.loadout?.quickBar) ? s.loadout.quickBar : [];
    return { ...s, version: 4, inventory: inv, progress,
      loadout: { mask: s.loadout?.mask ?? null, artifact: s.loadout?.artifacts?.find((a: unknown) => a) ?? null, quickBar: qb.includes('grapple') ? qb : ['grapple', ...qb] } };
  },
  // v4 had classes; v5: races, achievements, keybinds (class dropped)
  4: (s) => ({ ...s, version: 5, race: 'burrower', races: ['burrower'], achievements: {}, classId: undefined }),
  // v6: limited weapons track how many uses were bought; keep what older saves already had (capped at 4)
  5: (s) => {
    const inv: AnyObj = {};
    for (const [id, o] of Object.entries((s.inventory ?? {}) as AnyObj)) {
      const w = getItem(id)?.weapon;
      inv[id] = w && w.uses !== -1 ? { ...o, uses: Math.min(MAX_BUY_USES, Math.max(1, w.uses)) } : o;
    }
    return { ...s, version: 6, inventory: inv };
  },
  // v7: arena tokens (filled up by sanitize)
  6: (s) => ({ ...s, version: 7 }),
};

export function migrate(raw: unknown): Profile {
  if (!raw || typeof raw !== 'object') return newProfile();
  let s = raw as AnyObj;
  let v = Number(s.version) || 1;
  if (v > SAVE_VERSION) return sanitize(s); // from the future: keep what we can
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) return newProfile();
    s = step(s);
    v = s.version;
  }
  return sanitize(s);
}

/** Fill missing fields with defaults and drop unknown items. Expired ones stay until purgeExpired, which also puts back what they replaced; until then they count as not owned. */
export function sanitize(s: AnyObj): Profile {
  const d = newProfile();
  const num = (v: unknown, def: number) => (typeof v === 'number' && Number.isFinite(v) ? v : def);
  const inv: Profile['inventory'] = {};
  for (const [id, o] of Object.entries((s.inventory ?? {}) as AnyObj)) {
    const it = getItem(id);
    if (!it || it.category === 'material') continue;
    const exp = typeof o?.expiresAt === 'number' ? o.expiresAt : undefined;
    if (it.chestOnly && exp === undefined) continue; // only ever lent
    inv[id] = exp !== undefined ? { itemId: id, expiresAt: exp } : { itemId: id };
    if (typeof o?.uses === 'number' && it.weapon && it.weapon.uses !== -1) inv[id].uses = Math.max(1, Math.min(maxUses(it), Math.floor(o.uses)));
    if (typeof o?.replacedBy === 'string' && getItem(o.replacedBy)) inv[id].replacedBy = o.replacedBy;
    if ((it.category === 'mask' || it.category === 'artifact') && exp === undefined) {
      const tier = Math.max(0, Math.min(MAX_TIER, Math.floor(num(o?.tier, 0))));
      if (tier) inv[id].tier = tier;
      if (num(o?.forgeFails, 0) > 0) inv[id].forgeFails = Math.floor(num(o.forgeFails, 0));
      const aff = Array.isArray(o?.affixes) ? (o.affixes as AnyObj[]).filter((a) => a && a.id in AFFIXES && typeof a.value === 'number').slice(0, affixSlots(tier)).map((a) => ({ id: a.id, value: a.value })) : [];
      if (aff.length) inv[id].affixes = aff;
    }
  }
  for (const id of ['bazooka', 'wrench', 'grapple']) if (!inv[id]) inv[id] = { itemId: id };
  const specials: Profile['specials'] = {};
  for (const [id, n] of Object.entries((s.specials ?? {}) as AnyObj)) if (getItem(id)?.weapon && num(n, 0) >= 1) specials[id] = Math.floor(num(n, 0));
  const owned = (id: unknown): string | null => (typeof id === 'string' && inv[id] && !inv[id].replacedBy ? id : null);
  const maskOk = (id: string | null) => (id && getItem(id)?.category === 'mask' ? id : null);
  const artOk = (id: string | null) => (id && getItem(id)?.category === 'artifact' ? id : null);
  const before: NonNullable<Profile['loadout']['before']> = {};
  for (const slot of ['mask', 'artifact'] as const) {
    const old = s.loadout?.before?.[slot], list = Array.isArray(old) ? old.filter((id: unknown) => typeof id === 'string' && getItem(id)?.category === slot).slice(-8) : [];
    if (list.length) before[slot] = list;
  }
  const progress: Profile['progress'] = {};
  for (const [k, v] of Object.entries((s.progress ?? {}) as AnyObj)) if (Number(v) > 0) progress[k] = Number(v);
  return {
    version: SAVE_VERSION,
    name: typeof s.name === 'string' ? s.name.slice(0, 20) : d.name,
    level: Math.max(1, Math.min(MAX_LEVEL, num(s.level, 1))),
    xp: Math.max(0, num(s.xp, 0)),
    // mobility can no longer be upgraded: points spent on it are refunded
    statPoints: Math.max(0, num(s.statPoints, 0)) + Math.max(0, num(s.allocated?.mobility, 0)),
    allocated: { hp: num(s.allocated?.hp, 0), armor: num(s.allocated?.armor, 0), damage: num(s.allocated?.damage, 0), mobility: 0 },
    race: isRaceId(s.race) && Array.isArray(s.races) && s.races.includes(s.race) ? s.race : 'burrower',
    races: Array.from(new Set(['burrower', ...(Array.isArray(s.races) ? s.races.filter(isRaceId) : [])])) as Profile['races'],
    achievements: Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, Math.max(0, Math.min(3, Math.floor(num(s.achievements?.[a.id], 0))))]).filter(([, v]) => (v as number) > 0)),
    coins: Math.max(0, num(s.coins, d.coins)),
    gems: Math.max(0, num(s.gems, d.gems)),
    materials: { ...d.materials, ...(s.materials ?? {}) },
    inventory: inv,
    loadout: {
      mask: maskOk(owned(s.loadout?.mask)),
      artifact: artOk(owned(s.loadout?.artifact)),
      quickBar: (Array.isArray(s.loadout?.quickBar) ? s.loadout.quickBar : d.loadout.quickBar).filter((id: unknown) => typeof id === 'string' && ((!!inv[id] && !inv[id].replacedBy) || !!specials[id] || !!getItem(id)?.special) && getItem(id as string)?.category === 'weapon').slice(0, 7), // QUICKBAR_MAX (rpg/shop.ts)
      ...(Object.keys(before).length ? { before } : {}),
    },
    progress,
    settings: { sound: s.settings?.sound !== false, debug: !!s.settings?.debug, keys: sanitizeKeys(s.settings?.keys), ...(s.settings?.allBosses ? { allBosses: true } : {}), ...(Array.isArray(s.settings?.hints) ? { hints: s.settings.hints.filter((id: unknown) => typeof id === 'string') } : {}) },
    stats: Object.fromEntries(Object.keys(d.stats).map((k) => [k, Math.max(0, num(s.stats?.[k], 0))])) as unknown as Profile['stats'],
    tokens: s.tokens && typeof s.tokens === 'object'
      ? { battle: Math.max(0, Math.min(99, Math.floor(num(s.tokens.battle, 10)))), battleAt: num(s.tokens.battleAt, Date.now()), day: typeof s.tokens.day === 'string' ? s.tokens.day : '', coop: Math.max(0, Math.min(9, Math.floor(num(s.tokens.coop, 1)))) }
      : d.tokens,
    streak: { wins: Math.max(0, Math.floor(num(s.streak?.wins, 0))) },
    bossDay: { day: typeof s.bossDay?.day === 'string' ? s.bossDay.day : '', won: Array.isArray(s.bossDay?.won) ? s.bossDay.won.filter((id: unknown) => typeof id === 'string') : [] },
    lossGuard: { shortRun: Math.max(0, Math.floor(num(s.lossGuard?.shortRun, 0))), day: typeof s.lossGuard?.day === 'string' ? s.lossGuard.day : '', paid: Math.max(0, Math.floor(num(s.lossGuard?.paid, 0))) },
    keys: Object.fromEntries(CHEST_IDS.map((id) => [id, Math.max(0, Math.floor(num(s.keys?.[id], 0)))])) as Profile['keys'],
    specials,
    ...(s.chestIslandSeen ? { chestIslandSeen: true } : {}),
    ...(s.pendingLevelUp && typeof s.pendingLevelUp === 'object' ? { pendingLevelUp: {
      from: num(s.pendingLevelUp.from, 1), to: num(s.pendingLevelUp.to, 1), statPoints: num(s.pendingLevelUp.statPoints, 0),
      hp: num(s.pendingLevelUp.hp, 0), coins: num(s.pendingLevelUp.coins, 0), gems: num(s.pendingLevelUp.gems, 0) } } : {}),
  };
}

/** Masks and artifacts whose time is up. */
export const expired = (p: Profile, now = serverNow()): string[] => Object.values(p.inventory).filter((o) => o.expiresAt !== undefined && o.expiresAt <= now).map((o) => o.itemId);

/** Remove expired masks and artifacts (boss trophies, chest items) in place. A chest item's slot goes back to what was there before. Returns true if anything changed. */
export function purgeExpired(p: Profile, now = serverNow()): boolean {
  const gone = expired(p, now);
  for (const id of gone) delete p.inventory[id];
  for (const slot of ['mask', 'artifact'] as const) {
    const id = p.loadout[slot];
    if (!id || !gone.includes(id)) continue;
    const list = p.loadout.before?.[slot] ?? [];
    let back: string | undefined;
    while ((back = list.pop()) && !(p.inventory[back] && !p.inventory[back].replacedBy)) { /* gone too: look further back */ }
    p.loadout[slot] = back ?? null;
    if (p.loadout.before && !list.length) { delete p.loadout.before[slot]; if (!Object.keys(p.loadout.before).length) delete p.loadout.before; }
  }
  return gone.length > 0;
}

export interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function loadProfile(store: Storage | undefined = globalThis.localStorage): Profile {
  try {
    const txt = store?.getItem(SAVE_KEY);
    return txt ? migrate(JSON.parse(txt)) : newProfile();
  } catch {
    return newProfile();
  }
}

export function saveProfile(p: Profile, store: Storage | undefined = globalThis.localStorage): void {
  try { store?.setItem(SAVE_KEY, JSON.stringify(p)); } catch { /* quota or private mode: ignore */ }
}

export const exportProfile = (p: Profile): string => JSON.stringify(p, null, 2);

export function importProfile(json: string): { ok: true; profile: Profile } | { ok: false; error: string } {
  try {
    const raw = JSON.parse(json);
    if (!raw || typeof raw !== 'object' || !('inventory' in raw)) return { ok: false, error: 'Not a Boomburrow save file.' };
    return { ok: true, profile: migrate(raw) };
  } catch (e) {
    return { ok: false, error: 'Invalid JSON: ' + (e as Error).message };
  }
}
