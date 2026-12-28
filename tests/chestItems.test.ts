import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetServerClock, serverNow, startServerClock } from '../src/core/serverClock';
import { CHEST_IDS, CHESTS } from '../src/data/chestSettings';
import { CHEST_ITEMS, CHEST_ITEM_IDS } from '../src/data/chestItemSettings';
import { BOSSES } from '../src/data/bosses';
import { COOP_NODES } from '../src/data/coop';
import { getItem, ITEMS } from '../src/data/items';
import type { Character, Profile } from '../src/data/types';
import { Battle, burnResist, type BattleSetup } from '../src/game/battle';
import { createHero } from '../src/game/factory';
import { PHYS } from '../src/physics/constants';
import { canForge } from '../src/rpg/forge';
import { newProfile, purgeExpired, sanitize } from '../src/rpg/profile';
import { computeStats } from '../src/rpg/progression';
import { buyState, equip, grantTimed, unequip } from '../src/rpg/shop';
import { countdown } from '../src/ui/widgets';

const H = 3600_000, M = 60_000;
const wearing = (...ids: string[]): Profile => { const p = newProfile(); for (const id of ids) { grantTimed(p, id, 12); expect(equip(p, id).ok).toBe(true); } return p; };
const fight = (p: Profile, more: Partial<BattleSetup> = {}) => new Battle({ mode: 'arena', seed: 5, difficulty: 'easy', bots: 1, ...more }, p);
const foe = (b: Battle): Character => b.chars.find((c) => c.team === 'enemy')!;
/** Play on until it is `id`'s turn to aim. */
const turnOf = (b: Battle, id: string, after = b.turnNo): void => {
  for (let t = 0; t < 300; t += PHYS.DT) {
    b.update(PHYS.DT);
    if (b.phase !== 'aim') continue;
    if (b.turnNo > after && b.currentId === id) return;
    b.endTurn();
  }
  throw new Error('never got its turn');
};

describe('the four chest items', () => {
  it('each drops from its own chest and from nothing else', () => {
    const from = Object.fromEntries(CHEST_IDS.map((id) => [id, CHESTS.chests[id].list.flatMap((l) => (l.kind === 'exclusive' ? [l.id] : []))]));
    expect(from).toMatchObject({ rare: ['wooden_staff'], epic: ['spirit_lantern'], boss: ['phoenix_mask'], coop: ['burning_skull'] });
    const won = [...Object.values(BOSSES).map((b) => b.maskId), ...COOP_NODES.map((n) => n.exclusive)];
    const p = newProfile(); p.level = 30; p.coins = p.gems = 1e6;
    expect(ITEMS.filter((i) => i.chestOnly).map((i) => i.id).sort()).toEqual([...CHEST_ITEM_IDS].sort());
    for (const id of CHEST_ITEM_IDS) { expect(buyState(p, getItem(id)!)).toBe('hidden'); expect(won).not.toContain(id); }
  });
  it('give their ability, and the masks the small stats of every bought mask', () => {
    const plain = computeStats(newProfile());
    for (const id of ['phoenix_mask', 'burning_skull']) expect(getItem(id)!.stats).toEqual({ hp: 20, damage: 0.04, armor: 2 });
    expect(computeStats(wearing('wooden_staff')).damageMult).toBeCloseTo(plain.damageMult * 0.95);
    expect(computeStats(wearing('spirit_lantern')).critChance).toBeCloseTo(plain.critChance + 0.1);
    expect(getItem('phoenix_mask')!.passiveEffect!.text).toContain('30%');
  });
  it('one mask and one artifact at a time', () => {
    const p = wearing('phoenix_mask', 'burning_skull', 'wooden_staff', 'spirit_lantern');
    expect(p.loadout).toMatchObject({ mask: 'burning_skull', artifact: 'spirit_lantern' });
    const c = createHero(p), ids = c.passives.map((x) => x.id);
    expect(ids).toContain('ghost_fire'); expect(ids).toContain('guiding_light'); expect(ids).not.toContain('rebirth'); expect(ids).not.toContain('natures_mend');
  });
  it('cannot be forged', () => { expect(canForge(wearing('phoenix_mask'), 'phoenix_mask')).toBeFalsy(); });
});

describe('12 hours', () => {
  const NOW = Date.now();
  it('then the slot goes back to what was there before, or to empty', () => {
    const p = newProfile(); p.inventory.gas_mask = { itemId: 'gas_mask' }; equip(p, 'gas_mask');
    grantTimed(p, 'phoenix_mask', 12, NOW); grantTimed(p, 'burning_skull', 24, NOW); grantTimed(p, 'wooden_staff', 12, NOW);
    equip(p, 'burning_skull'); equip(p, 'phoenix_mask'); equip(p, 'wooden_staff');
    const kept = sanitize(JSON.parse(JSON.stringify(p)));
    expect(kept.loadout).toEqual(p.loadout);
    expect(purgeExpired(kept, NOW + 13 * H)).toBe(true);
    expect(kept.loadout).toMatchObject({ mask: 'burning_skull', artifact: null });
    purgeExpired(kept, NOW + 25 * H);
    expect(kept.loadout.mask).toBe('gas_mask'); expect(kept.loadout.before).toBeUndefined(); expect(kept.inventory.phoenix_mask).toBeUndefined();
  });
  it('nothing comes back when the player took the item off, or no longer has the old one', () => {
    const p = newProfile(); p.inventory.gas_mask = { itemId: 'gas_mask' }; equip(p, 'gas_mask'); grantTimed(p, 'phoenix_mask', 12, NOW); equip(p, 'phoenix_mask');
    const q = structuredClone(p); delete q.inventory.gas_mask;
    unequip(p, 'phoenix_mask'); purgeExpired(p, NOW + 13 * H); expect(p.loadout.mask).toBeNull();
    purgeExpired(q, NOW + 13 * H); expect(q.loadout.mask).toBeNull();
  });
  it('a save cannot hold one for good', () => { const p = newProfile(); p.inventory.phoenix_mask = { itemId: 'phoenix_mask' }; expect(sanitize(JSON.parse(JSON.stringify(p))).inventory.phoenix_mask).toBeUndefined(); });
  it('counts down in words', () => {
    expect(countdown(NOW + 11 * H + 24 * M, NOW)).toBe('11 h 24 min left'); expect(countdown(NOW + 24 * M, NOW)).toBe('24 min left'); expect(countdown(NOW + 45_000, NOW)).toBe('45 s left');
  });
});

describe('server clock', () => {
  afterEach(() => { resetServerClock(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const saved = (start: Record<string, string> = {}) => { vi.stubGlobal('localStorage', { getItem: (k: string) => start[k] ?? null, setItem: (k: string, v: string) => { start[k] = v; } }); vi.stubGlobal('location', { href: 'https://game.example/boom/?econ#x' }); return start; };
  const server = (t: number) => vi.fn(async () => new Response(null, { headers: { date: new Date(t).toUTCString() } }));
  it('believes the server, not the device', async () => {
    saved(); const real = Date.now(), ask = server(real);
    vi.spyOn(Date, 'now').mockReturnValue(real - 5 * H);
    await startServerClock(ask as never);
    expect(Math.abs(serverNow() - real)).toBeLessThan(3000);
    expect(String((ask.mock.calls as unknown[][])[0][0])).toMatch(/^https:\/\/game\.example\/boom\/\?clock=\d+$/);
    vi.spyOn(Date, 'now').mockReturnValue(real + 50 * H);
    expect(Math.abs(serverNow() - real)).toBeLessThan(3000);
  });
  it('without a server, setting the clock back does not turn time back', async () => {
    const real = Date.now(), store = saved({ 'boomburrow.clock': String(real) });
    vi.spyOn(Date, 'now').mockReturnValue(real - 5 * H);
    await startServerClock((async () => { throw new Error('offline'); }) as never);
    expect(serverNow()).toBeGreaterThanOrEqual(real);
    expect(Number(store['boomburrow.clock'])).toBe(real);
  });
});

describe('Nature\u2019s Mend', () => {
  it('heals 8 at the start of each turn, never above the maximum', () => {
    const b = fight(wearing('wooden_staff')), me = b.localHero()!, max = me.stats.maxHp;
    foe(b).stats.damageMult = 0; me.hp = max - 50;
    turnOf(b, me.id); expect(me.hp).toBe(max - 42);
    expect(b.abilityEvents).toMatchObject([{ kind: 'mend', charId: me.id }]);
    me.hp = max - 3; turnOf(b, me.id); expect(me.hp).toBe(max);
    turnOf(b, me.id); expect(me.hp).toBe(max);
    expect(me.abilityUse).toEqual({ natures_mend: { times: 2, amount: 11 } });
  });
});

describe('Guiding Light', () => {
  it('halves the wind on every shot, planes included', () => {
    const shot = (p: Profile) => { const b = fight(p), me = b.localHero()!; turnOf(b, me.id); b.selectWeapon('bazooka'); b.fire(0.5); return b.projectiles[0].env.windFactor; };
    expect(shot(wearing('spirit_lantern'))).toBeCloseTo(shot(newProfile()) / 2);
    const raid = (p: Profile) => { const b = fight(p), me = b.localHero()!, spec = getItem('airstrike')!.weapon!; b.airstrike(me, 'airstrike', spec, { x: 500, y: 300 }, 5, 30, 0); return b.raids[0].windFactor; };
    expect(raid(wearing('spirit_lantern'))).toBeCloseTo(raid(newProfile()) / 2);
  });
});

describe('Rebirth', () => {
  it('saves the wearer once at 30% and burns everyone near', () => {
    const b = fight(wearing('phoenix_mask')), me = b.localHero()!, bot = foe(b);
    Object.assign(bot, { x: me.x + 90, y: me.y }); const hp = bot.hp;
    b.damage(bot, me, 9999);
    expect(me.alive).toBe(true); expect(me.hp).toBe(Math.round(me.stats.maxHp * 0.3)); expect(bot.hp).toBe(hp - CHEST_ITEMS.phoenix.damage);
    expect(b.abilityEvents).toMatchObject([{ kind: 'rebirth' }]); expect(me.abilityUse).toEqual({ rebirth: { times: 1, amount: 25 } });
    b.damage(bot, me, 9999); expect(me.alive).toBe(false);
  });
  it('does not reach far, and a small hit does not use it up', () => {
    const b = fight(wearing('phoenix_mask')), me = b.localHero()!, bot = foe(b);
    Object.assign(bot, { x: me.x + 200, y: me.y }); const hp = bot.hp;
    b.damage(bot, me, 10); expect(me.rebirthUsed).toBeUndefined();
    b.damage(null, me, 9999); expect(me.alive).toBe(true); expect(bot.hp).toBe(hp);
  });
  it('two friends with the mask set each other off once, not for ever', () => {
    const b = fight(wearing('phoenix_mask'), { mode: 'boss', bossId: 'scientist', coop: { guest: wearing('phoenix_mask') } }), [one, two] = b.chars.filter((c) => c.team === 'player');
    Object.assign(two, { x: one.x + 30, y: one.y, hp: 5 });
    b.damage(null, one, 9999);
    expect([one.rebirthUsed, two.rebirthUsed]).toEqual([true, true]);
    expect(two.hp).toBe(Math.round(two.stats.maxHp * 0.3)); expect(one.hp).toBe(Math.round(one.stats.maxHp * 0.3) - 25);
  });
});

describe('Ghost Fire', () => {
  const boom = (b: Battle, x: number, y: number, id = 'bazooka') => { const w = getItem(id)!.weapon!; b.explode(b.localHero(), x, y, { damage: 1, radius: w.radius, spec: w, isSub: false }); };
  it('burns enemies for exactly 8 at the start of their next two turns', () => {
    const b = fight(wearing('burning_skull')), me = b.localHero()!, bot = foe(b);
    bot.stats.armor = 40; bot.stats.damageMult = 0;
    boom(b, bot.x, bot.y - 10);
    expect(bot.statuses).toMatchObject([{ id: 'burning', turns: 2, value: 8, ghost: me.id }]);
    bot.ammo = { wrench: -1 };
    for (let i = 0; i < 3; i++) { const hp = bot.hp; turnOf(b, bot.id); expect(hp - bot.hp).toBe(i < 2 ? 8 : 0); }
    expect(me.abilityUse).toEqual({ ghost_fire: { times: 2, amount: 16 } });
  });
  it('spares the wearer and friends, and a pellet is no explosion', () => {
    const b = fight(wearing('burning_skull'), { mode: 'boss', bossId: 'scientist', coop: { guest: newProfile() } }), [me, friend] = b.chars.filter((c) => c.team === 'player');
    Object.assign(friend, { x: me.x + 5, y: me.y });
    boom(b, me.x, me.y - 10); expect([...me.statuses, ...friend.statuses]).toEqual([]);
    expect(burnResist(me)).toBe(1); b.burnFromOil(me, false); expect(me.statuses).toEqual([]);
    const boss = b.char(b.boss!.charId)!; boom(b, boss.x, boss.y - 10, 'shotgun'); expect(boss.statuses).toEqual([]);
    boom(b, boss.x, boss.y - 10); expect(boss.statuses).toMatchObject([{ id: 'burning', ghost: me.id }]);
  });
});

describe('fights', () => {
  it('can switch the abilities off', () => {
    const b = fight(wearing('phoenix_mask', 'spirit_lantern'), { chestAbilities: false }), me = b.localHero()!;
    expect(me.stats).toEqual(createHero(newProfile()).stats); expect(me.look.mask).toBe('phoenix_mask'); expect(me.artifact).toBe('spirit_lantern');
    b.damage(null, me, 9999); expect(me.alive).toBe(false);
  });
  it('both co-op games agree about an item in its last second', () => {
    const p = wearing('phoenix_mask'), until = p.inventory.phoenix_mask.expiresAt!;
    expect(createHero(p, { now: until - 1 }).look.mask).toBe('phoenix_mask'); expect(createHero(p, { now: until }).look.mask).toBeUndefined();
  });
  it('co-op: the state that travels holds Rebirth and the green fire', () => {
    const setup = { mode: 'boss' as const, bossId: 'scientist', coop: { guest: wearing('burning_skull') } };
    const a = fight(wearing('phoenix_mask', 'wooden_staff'), setup), z = fight(wearing('phoenix_mask', 'wooden_staff'), setup), me = a.localHero()!, boss = a.char(a.boss!.charId)!;
    a.damage(boss, me, 9999); a.addStatus(boss, { id: 'burning', turns: 2, value: 8, ghost: a.chars[1].id });
    expect(z.stateHash()).not.toBe(a.stateHash());
    z.loadState(a.saveState());
    for (let i = 0; i < 1500; i++) { a.update(PHYS.DT); z.update(PHYS.DT); }
    expect(z.stateHash()).toBe(a.stateHash()); expect(z.localHero()!.rebirthUsed).toBe(true); expect(z.saveState()).toEqual(a.saveState());
  });
});
