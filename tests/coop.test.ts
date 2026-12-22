import { describe, expect, it } from 'vitest';
import { newProfile } from '../src/rpg/profile';
import { Battle, COOP_BOSS } from '../src/game/battle';
import { BOSSES } from '../src/data/bosses';
import { COOP_NODES, coopUnlocked } from '../src/data/coop';
import { settleBattle } from '../src/rpg/rewards';
import { fightBlock, spendBattleToken } from '../src/rpg/tokens';
import { applySnap, makeSnap } from '../src/net/snapshot';
import { makeCode, normCode, RemoteInput } from '../src/net/coop';
import { getItem } from '../src/data/items';
import { PHYS } from '../src/physics/constants';

const coopBattle = (seed = 5) => {
  const host = newProfile(); host.name = 'Host';
  const guest = newProfile(); guest.name = 'Friend';
  return { b: new Battle({ mode: 'boss', seed, difficulty: 'medium', bossId: 'scientist', coop: { guest } }, host), host, guest };
};

describe('online co-op', () => {
  it('puts both heroes on the player team, with a tougher boss', () => {
    const { b } = coopBattle();
    const heroes = b.chars.filter((c) => c.team === 'player');
    expect(heroes.map((c) => c.name)).toEqual(['Host', 'Friend']);
    expect(heroes[0].x).not.toBe(heroes[1].x);
    const boss = b.char(b.boss!.charId)!;
    const solo = new Battle({ mode: 'boss', seed: 5, difficulty: 'medium', bossId: 'scientist' }, newProfile());
    const soloBoss = solo.char(solo.boss!.charId)!;
    expect(boss.stats.maxHp).toBe(Math.round(soloBoss.stats.maxHp * COOP_BOSS.hp));
    expect(boss.hp).toBe(boss.stats.maxHp);
    expect(boss.stats.armor).toBe(soloBoss.stats.armor + COOP_BOSS.armor);
  });

  it('turns go host, friend, boss, then repeat', () => {
    const { b } = coopBattle();
    const order: string[] = [];
    let last = '';
    for (let t = 0; t < 400 && order.length < 6; t += PHYS.DT) {
      b.update(PHYS.DT);
      if (b.currentId && b.currentId !== last && b.phase === 'aim') {
        last = b.currentId; order.push(b.current()!.name);
        if (!b.current()!.ai) b.skipTurn();
      }
    }
    // the third slot of each round is one enemy: the boss, or one of its minions in turn
    expect(order.slice(0, 5)).toEqual(['Host', 'Friend', BOSSES.scientist.name, 'Host', 'Friend']);
  });

  it('a dead friend is skipped and the fight goes on', () => {
    const { b } = coopBattle();
    const friend = b.chars.filter((c) => c.team === 'player')[1];
    friend.hp = 0; friend.alive = false;
    b.chars[0].hp = b.chars[0].stats.maxHp = 9999; // survive the boss's turn
    b.chars[0].abilities.push('no_drown');
    const order: string[] = [];
    let last = '';
    for (let t = 0; t < 900 && order.length < 3; t += PHYS.DT) {
      b.update(PHYS.DT);
      if (b.currentId && b.currentId !== last && b.phase === 'aim') { last = b.currentId; order.push(b.current()!.name); if (!b.current()!.ai) b.skipTurn(); }
    }
    expect(order).toEqual(['Host', BOSSES.scientist.name, 'Host']);
  });

  it('co-op rewards: 2.5x, rare materials, 48h trophy, exclusive mask on first clear, co-op token used', () => {
    const { b, host } = coopBattle();
    b.result = 'win';
    const third = COOP_NODES[2];
    expect(third.exclusive).toBeTruthy();
    const r = settleBattle(host, b);
    const node = COOP_NODES[0];
    expect(node.reward.coins).toBe(750);
    expect(r.coins).toBeGreaterThanOrEqual(750);
    expect(Object.keys(r.materials).length).toBeGreaterThan(0);
    expect(host.progress['coop:scientist']).toBe(1);
    expect(host.progress.n_scientist).toBeUndefined(); // the solo chain is separate
    expect(host.inventory.mask_fizzwick.expiresAt! - Date.now()).toBeGreaterThan(47 * 3600_000);
    expect(host.tokens.coop).toBe(0);
    expect(fightBlock(host, 'coop')).toMatch(/co-op boss today/);
    // exclusive mask on the first clear of the third co-op boss
    const p = newProfile(); p.level = 30; p.progress['coop:shaman'] = 1;
    expect(coopUnlocked(p, third)).toBe(true);
    const b3 = new Battle({ mode: 'boss', seed: 1, difficulty: 'medium', bossId: third.bossId, coop: { guest: newProfile() } }, p);
    b3.result = 'win';
    const r3 = settleBattle(p, b3);
    expect(r3.exclusive).toBe(third.exclusive);
    expect(p.inventory[third.exclusive!]).toEqual({ itemId: third.exclusive });
    expect(getItem(third.exclusive!)!.category).toBe('mask');
  });

  it('a co-op fight costs a battle token', () => {
    const p = newProfile();
    expect(spendBattleToken(p, 'coop')).toBeNull();
    expect(p.tokens.battle).toBe(9);
  });

  it('the friend mirrors the host from snapshots, terrain included', () => {
    const { b: host, host: hp, guest } = coopBattle(8);
    host.netOut = { fx: [], terrain: [], sounds: [] };
    const friend = new Battle(host.setup, hp);
    friend.localHeroId = host.chars[1].id;
    for (let t = 0; t < 3; t += PHYS.DT) host.update(PHYS.DT);
    host.particlesBurst(500, 500, 5, '#fff', 100, 'smoke');
    const cx = 1300, cy = host.terrain.height - 200;
    host.terrain.carveCircle(cx, cy, 40);
    (host as unknown as { pushTerrain: (e: unknown) => void }).pushTerrain({ type: 'carve', x: cx, y: cy, r: 40 });
    applySnap(friend, makeSnap(host));
    expect(friend.chars.map((c) => [c.id, Math.round(c.x), c.hp])).toEqual(host.chars.map((c) => [c.id, Math.round(c.x), c.hp]));
    expect(friend.currentId).toBe(host.currentId);
    expect(friend.localHero()!.name).toBe(guest.name);
    expect(friend.terrain.isSolid(cx, cy)).toBe(false);
    expect(friend.particles.length).toBeGreaterThanOrEqual(5);
    expect(host.netOut.fx.length).toBe(0); // the log empties after each snapshot
  });

  it('room codes and remote controls', () => {
    const code = makeCode();
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    expect(normCode(' k7q-x2z ')).toBe('K7QX2');
    const r = new RemoteInput();
    r.feed({ t: 'input', held: ['left'], pressed: ['fire'], released: [] });
    expect(r.down('left')).toBe(true);
    expect(r.hit('fire')).toBe(true);
    r.endFrame();
    expect(r.hit('fire')).toBe(false);
    expect(r.down('left')).toBe(true);
  });
});
