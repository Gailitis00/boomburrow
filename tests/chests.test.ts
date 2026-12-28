import { describe, expect, it } from 'vitest';
import { CHEST_IDS, CHESTS, type ChestId } from '../src/data/chestSettings';
import { getItem } from '../src/data/items';
import { BOSS_NODES } from '../src/data/bosses';
import { Battle } from '../src/game/battle';
import { newProfile, purgeExpired, sanitize } from '../src/rpg/profile';
import { chestsUnlocked, keyCount, openChest, rollKey, rollRewards, takeSpecials } from '../src/rpg/chests';
import { settleBattle } from '../src/rpg/rewards';
import { chestSvg, pedestalSvg } from '../src/render/chest3d';

const H = 3600_000, NOW = Date.UTC(2026, 11, 27, 12);
const at = (level: number) => { const p = newProfile(); p.level = level; return p; };
/** The same random numbers every run. */
const seeded = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const only = (id: ChestId, kind: string) => { const l = CHESTS.chests[id].list, w = l.reduce((n, x) => n + x.weight, 0), i = l.findIndex((x) => x.kind === kind); return (l.slice(0, i).reduce((n, x) => n + x.weight, 0) + l[i].weight / 2) / w; };
/** Random numbers that give one reward: this line of the list. */
const roll = (id: ChestId, kind: string) => { const q = [0.999, only(id, kind)]; return () => q.shift() ?? 0; };

describe('keys', () => {
  it('drop from bots in 7% of wins, from level 4', () => {
    expect(rollKey(at(3), { bots: 'easy' }, () => 0)).toBeNull();
    const rnd = seeded(), p = at(4);
    let n = 0;
    for (let i = 0; i < 20000; i++) if (rollKey(p, { bots: 'easy' }, rnd)) n++;
    expect(n / 20000).toBeGreaterThan(0.063); expect(n / 20000).toBeLessThan(0.077);
  });
  it('drop from bosses 6 to 15 and co-op bosses', () => {
    const p = at(10);
    expect(rollKey(p, { bossNo: 5, repeat: false }, () => 0)).toBeNull();
    for (const bossNo of [6, 15]) expect(rollKey(p, { bossNo, repeat: false }, () => 0)).toBe('boss');
    expect(rollKey(p, { bossNo: 6, repeat: true }, () => 0)).toBeNull();
    expect(rollKey(p, { coop: true }, () => 0)).toBe('coop');
  });
  it('go into the profile with a win, not with a loss', () => {
    const node = BOSS_NODES[5];
    const fight = (result: 'win' | 'lose', p = at(12)) => {
      const b = new Battle({ mode: 'boss', seed: 3, difficulty: 'medium', bossId: node.bossId, nodeId: node.id }, p);
      b.result = result; b.clock = 200; b.turnNo = 10; b.turnsBy = { [b.localHero()!.id]: 5 };
      return { p, out: settleBattle(p, b, NOW, () => 0) };
    };
    const won = fight('win');
    expect(won.out.key).toBe('boss'); expect(won.p.keys.boss).toBe(1);
    expect(fight('win', won.p).out.key).toBeNull(); // again on the same day
    expect(fight('lose').out.key).toBeNull();
  });
});

describe('opening a chest', () => {
  it('every list names real items', () => {
    for (const id of CHEST_IDS) for (const l of CHESTS.chests[id].list) {
      if (l.kind === 'weapon') for (const w of l.ids) { expect(getItem(w)?.weapon, w).toBeTruthy(); expect(getItem(w)!.weapon!.uses, w).not.toBe(-1); }
      if (l.kind === 'exclusive') expect(['mask', 'artifact']).toContain(getItem(l.id)?.category);
    }
  });
  it('gives 1 or 2 different lines of its own list', () => {
    const rnd = seeded(), p = at(8);
    for (const id of CHEST_IDS) {
      const list = CHESTS.chests[id].list, sizes = new Set<number>(), kinds = new Set<string>();
      for (let i = 0; i < 1500; i++) {
        const got = rollRewards(p, id, rnd);
        sizes.add(got.length); expect(new Set(got.map((r) => r.kind)).size).toBe(got.length);
        for (const r of got) {
          kinds.add(r.kind);
          expect(list.some((l) => l.kind === r.kind && ('ids' in l ? r.kind === 'weapon' && l.ids.includes(r.id) : 'min' in l ? 'amount' in r && r.amount >= l.min && r.amount <= l.max : true))).toBe(true);
        }
      }
      expect([...sizes].sort()).toEqual([1, 2]); expect(kinds.size).toBe(list.length);
    }
  });
  it('uses one key and pays at once; nothing without a key or below level 4', () => {
    const p = at(4), coins = p.coins;
    expect(openChest(p, 'common', () => 0, NOW)).toBeNull();
    p.keys.common = 2;
    const [r] = openChest(p, 'common', roll('common', 'coins'), NOW)!;
    expect(r.kind).toBe('coins'); expect(p.coins).toBe(coins + (r as { amount: number }).amount); expect(p.keys.common).toBe(1); expect(keyCount(p)).toBe(1);
    p.level = 3;
    expect(chestsUnlocked(p)).toBe(false); expect(openChest(p, 'common', () => 0, NOW)).toBeNull(); expect(p.keys.common).toBe(1);
  });
  it('jackpot pays coins and rubies', () => {
    const p = at(5), { coins, gems } = p; p.keys.epic = 1;
    const [r] = openChest(p, 'epic', roll('epic', 'jackpot'), NOW)!;
    expect(r).toMatchObject({ kind: 'jackpot' }); if (r.kind !== 'jackpot') return;
    expect([p.coins, p.gems]).toEqual([coins + r.coins, gems + r.gems]);
  });
  it('exclusive items stay 12 h, a second one adds 12 h, and then they are gone', () => {
    const p = at(5), id = 'wooden_staff'; p.keys.rare = 2;
    openChest(p, 'rare', roll('rare', 'exclusive'), NOW);
    expect(p.inventory[id].expiresAt).toBe(NOW + 12 * H);
    openChest(p, 'rare', roll('rare', 'exclusive'), NOW + H);
    expect(p.inventory[id].expiresAt).toBe(NOW + 24 * H);
    expect(purgeExpired(p, NOW + 23 * H)).toBe(false); expect(purgeExpired(p, NOW + 25 * H)).toBe(true); expect(p.inventory[id]).toBeUndefined();
  });
  it('never gives an exclusive the player keeps for good', () => {
    const p = at(5), rnd = seeded(3); p.inventory.wooden_staff = { count: 1 } as never;
    for (let i = 0; i < 500; i++) expect(rollRewards(p, 'rare', rnd).some((r) => r.kind === 'exclusive')).toBe(false);
  });
});

describe('single-use weapons', () => {
  it('stack, come along into battle and are used up by firing', () => {
    const p = at(4), id = 'homing_missile';
    p.specials[id] = 2; p.loadout.quickBar.push(id);
    const b = new Battle({ mode: 'arena', seed: 5, difficulty: 'easy', bots: 1 }, p);
    expect(b.localHero()!.ammo[id]).toBe(2);
    const taken = {};
    expect(takeSpecials(p, { [id]: 1 }, taken)).toBe(true); expect(p.specials[id]).toBe(1);
    expect(takeSpecials(p, { [id]: 1 }, taken)).toBe(false);
    takeSpecials(p, { [id]: 2 }, taken);
    expect(p.specials[id]).toBeUndefined(); expect(p.loadout.quickBar).not.toContain(id);
  });
});

describe('save and drawings', () => {
  it('keeps keys and single-use weapons, and fills them in for an old save', () => {
    const p = at(6); p.keys.epic = 3; p.specials.airstrike = 2; p.chestIslandSeen = true;
    const back = sanitize(JSON.parse(JSON.stringify(p)));
    expect(back.keys).toEqual(p.keys); expect(back.specials).toEqual(p.specials); expect(back.chestIslandSeen).toBe(true);
    const old = JSON.parse(JSON.stringify(at(9))); delete old.keys; delete old.specials; delete old.chestIslandSeen;
    expect(keyCount(sanitize(old))).toBe(0); expect(sanitize(old).specials).toEqual({}); expect(sanitize(old).chestIslandSeen).toBeFalsy();
    expect(keyCount(sanitize({ ...old, keys: { epic: -4, boss: 'x', nope: 5 } }))).toBe(0);
  });
  it('draws every chest at every angle of its lid', () => {
    for (const id of CHEST_IDS) for (const lid of [0, 0.01, 0.3, 0.6, 1, 1.1]) expect(chestSvg(id, lid)).not.toMatch(/NaN|undefined|Infinity/);
    for (let i = 1; i < 6; i++) expect(pedestalSvg(i)).not.toMatch(/NaN|undefined|Infinity/);
  });
});
