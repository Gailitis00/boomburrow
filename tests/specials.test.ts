import { describe, expect, it } from 'vitest';
import { Battle, SPECIAL_TEST } from '../src/game/battle';
import { MAGNET_ID, SPECIAL_IDS, SWAP_ID, swapRay, TITAN_ID } from '../src/game/specials';
import { addBarrel } from '../src/game/oilBarrels';
import { MAGNET, TITAN } from '../src/data/specialSettings';
import { CHESTS } from '../src/data/chestSettings';
import { getItem, SPECIALS } from '../src/data/items';
import { PHYS } from '../src/physics/constants';
import { HARD } from '../src/terrain/mask';
import { SPECIAL_LEVEL } from '../src/terrain/specialLevel';
import { newProfile, sanitize } from '../src/rpg/profile';
import { equip } from '../src/rpg/shop';
import { rollRewards, takeSpecials } from '../src/rpg/chests';
import { itemsFor } from '../src/ui/shop';
import type { Character } from '../src/data/types';

const FIELD = 890;
const run = (b: Battle, secs: number, each?: () => void) => { for (let t = 0; t < secs; t += PHYS.DT) { b.update(PHYS.DT); each?.(); } };
const put = (c: Character, x: number, y = FIELD) => { Object.assign(c, { x, y, vx: 0, vy: 0, grounded: true, fallStartY: y }); };
/** The test level at the start of the hero's turn: the hero, the dummies and nothing else. Nobody has armor or crits. */
function level(seed = 1): { b: Battle; hero: Character; foes: Character[] } {
  const b = new Battle({ ...SPECIAL_TEST, seed }, newProfile());
  for (let i = 0; i < 2400 && !b.canAim(); i++) b.update(PHYS.DT);
  expect(b.canAim()).toBe(true);
  b.barrels = []; b.hazards = []; b.crates = [];
  for (const c of b.chars) c.stats = { ...c.stats, critChance: 0, armor: 0, damageMult: 1, maxHp: 1000 }, c.hp = 1000;
  return { b, hero: b.hero()!, foes: b.chars.filter((c) => c.team === 'enemy') };
}
function use(b: Battle, id: string, angle = 0.8, power = 0.6, facing: 1 | -1 = 1): boolean {
  if (!b.selectWeapon(id)) return false;
  b.setAim(angle, facing);
  return b.fire(power);
}
/** Runs until the bomb in the air is gone; returns the sounds. */
function wait(b: Battle, each?: () => void): string[] {
  const heard: string[] = [];
  for (let i = 0; i < 1800 && b.projectiles.length; i++) { b.update(PHYS.DT); heard.push(...b.sounds); b.sounds.length = 0; each?.(); }
  expect(b.projectiles).toHaveLength(0);
  return heard;
}
/** A magnet already holding on to the ground at x. */
function magnetAt(b: Battle, x: number, y = FIELD - 2): void {
  expect(use(b, MAGNET_ID)).toBe(true);
  Object.assign(b.projectiles[0], { x, y, vx: 0, vy: 0, resting: true, stuck: true, bounces: 2 });
}

describe('special weapons: items, stacks and chests', () => {
  it('are never sold, and every chest can hold them', () => {
    expect(SPECIALS.map((i) => i.id)).toEqual(SPECIAL_IDS);
    for (const id of SPECIAL_IDS) {
      expect(itemsFor('special').some((i) => i.id === id)).toBe(false);
      for (const c of Object.values(CHESTS.chests)) expect(c.list.some((l) => l.kind === 'weapon' && l.ids.includes(id)), `${c.name} ${id}`).toBe(true);
    }
    const p = newProfile(), won = new Set<string>();
    let n = 0;
    const rnd = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
    for (let i = 0; i < 600; i++) for (const r of rollRewards(p, 'common', rnd)) if (r.kind === 'weapon') won.add(r.id);
    expect([...won]).toEqual(expect.arrayContaining(SPECIAL_IDS));
  });

  it('stack, go down by one when fired, and stay on the quick bar greyed out at 0', () => {
    const p = newProfile();
    p.level = 1;
    expect(equip(p, MAGNET_ID).ok).toBe(false); // none yet
    p.specials[MAGNET_ID] = 4;
    p.loadout.quickBar = p.loadout.quickBar.slice(0, 3);
    expect(equip(p, MAGNET_ID).ok).toBe(true);
    const b = new Battle({ mode: 'arena', seed: 5, difficulty: 'easy', bots: 1 }, p), c = b.hero()!;
    expect([c.ammo[MAGNET_ID], c.ammo[SWAP_ID], c.ammo[TITAN_ID]]).toEqual([4, 0, 0]);
    for (let i = 0; i < 2400 && !b.canAim(); i++) b.update(PHYS.DT);
    expect(b.selectWeapon(SWAP_ID)).toBe(false);
    expect(use(b, MAGNET_ID)).toBe(true);
    const taken = {};
    expect(b.weaponUses[c.id][MAGNET_ID]).toBe(1); // this is what the stats logger writes down
    expect(takeSpecials(p, b.weaponUses[c.id], taken)).toBe(true);
    expect([p.specials[MAGNET_ID], c.ammo[MAGNET_ID]]).toEqual([3, 3]);
    takeSpecials(p, { [MAGNET_ID]: 4 }, taken);
    expect(p.specials[MAGNET_ID]).toBeUndefined();
    expect(sanitize(JSON.parse(JSON.stringify(p))).loadout.quickBar).toContain(MAGNET_ID);
    const next = new Battle({ mode: 'arena', seed: 6, difficulty: 'easy', bots: 1 }, p).hero()!;
    expect(next.quickBar).toContain(MAGNET_ID);
    expect(next.ammo[MAGNET_ID]).toBe(0);
    expect(next.weaponId).not.toBe(MAGNET_ID);
  });

  it('can be used once a turn, all three together', () => {
    const { b, hero } = level();
    expect(use(b, SWAP_ID, 1.4)).toBe(true);
    expect(b.canAim()).toBe(true);
    expect(SPECIAL_IDS).not.toContain(hero.weaponId); // it hands over to a normal weapon
    for (const id of SPECIAL_IDS) expect(b.selectWeapon(id), id).toBe(false);
    hero.weaponId = TITAN_ID;
    expect(b.fire(1)).toBe(false);
    expect(b.selectWeapon('grenade')).toBe(true);
    b.skipTurn();
    for (let i = 0; i < 1200 && !(b.canAim() && b.turnNo > 1); i++) b.update(PHYS.DT);
    expect(b.selectWeapon(TITAN_ID)).toBe(true);
  });
});

describe('magnet bomb', () => {
  it('goes further with more power, and with the wind', () => {
    const lands = (power: number, wind: number) => {
      const { b } = level(); b.wind = b.steadyWind = wind;
      use(b, MAGNET_ID, 0.8, power);
      let x = 0; wait(b, () => { if (b.projectiles[0]) x = b.projectiles[0].x; });
      return x;
    };
    const plain = lands(0.6, 0);
    expect(lands(0.8, 0)).toBeGreaterThan(plain + 100);
    expect(lands(0.6, 1)).toBeGreaterThan(plain + 15);
    expect(lands(0.6, -1)).toBeLessThan(plain - 15);
  });

  it('bounces once, sticks, pulls for one second and explodes', () => {
    const { b } = level();
    use(b, MAGNET_ID, 0.8, 0.6);
    let bounces = 0, stuckAt = 0, moved = 0, last = { x: 0, y: 0 };
    const heard = wait(b, () => {
      const p = b.projectiles[0];
      if (!p) return;
      bounces = p.bounces ?? 0;
      if (p.stuck) { if (!stuckAt) stuckAt = b.clock; else moved += Math.hypot(p.x - last.x, p.y - last.y); }
      last = { x: p.x, y: p.y };
    });
    expect(bounces).toBe(2); // the bounce, and the touch that sticks
    expect(moved).toBeLessThan(1);
    expect(b.clock - stuckAt).toBeCloseTo(MAGNET.pullTime, 1);
    expect(heard).toEqual(expect.arrayContaining(['magnet_hum', 'magnet_boom']));
    expect(b.terrain.isSolid(last.x, last.y + MAGNET.crater - 6)).toBe(false);
    expect(b.terrain.isSolid(last.x, last.y + MAGNET.crater + 6)).toBe(true);
  });

  it('pulls enemies together, the near ones faster, and hurts the ones pulled close more', () => {
    const { b, foes } = level();
    put(foes[0], 900); put(foes[1], 1120); put(foes[2], 1240);
    const away = (c: Character) => Math.abs(c.x - 1000);
    magnetAt(b, 1000);
    const start = foes.map(away);
    run(b, 0.25);
    const first = foes.map((c, i) => start[i] - away(c));
    expect(first[0]).toBeGreaterThan(first[1]); // 100 px away against 120
    expect(first[1]).toBeGreaterThan(10);
    expect(first[2]).toBe(0); // out of reach
    run(b, 0.7);
    expect(away(foes[0])).toBeLessThan(30);
    expect(away(foes[1])).toBeLessThan(30);
    wait(b);
    const lost = foes.map((c) => 1000 - c.hp);
    expect(lost[0]).toBeGreaterThan(22); expect(lost[0]).toBeLessThanOrEqual(MAGNET.damage);
    expect(lost[2]).toBe(0);
    const far = level();
    put(far.foes[0], 1060); magnetAt(far.b, 1000); far.b.projectiles[0].fuse = 0.01; run(far.b, 0.1);
    expect(1000 - far.foes[0].hp).toBeLessThan(lost[0]);
    expect(1000 - far.foes[0].hp).toBeGreaterThan(0);
  });

  it('drags someone over the cliff edge into the air, and up out of a hole', () => {
    const { b, foes } = level();
    put(foes[2], 1320); magnetAt(b, 1430, FIELD - 30);
    b.projectiles[0].fuse = 1;
    b.terrain.addCircle(1430, FIELD - 10, 14);
    let out = 0; run(b, 0.6, () => { out = Math.max(out, foes[2].x); });
    expect(out).toBeGreaterThan(1350);
    const pit = level();
    pit.b.terrain.carveCircle(1000, FIELD + 20, 60);
    put(pit.foes[0], 1000, FIELD + 79); magnetAt(pit.b, 1085);
    run(pit.b, 0.9);
    expect(pit.foes[0].y).toBeLessThan(FIELD + 40);
  });

  it('pulls crates, oil barrels, map barrels and mines, and the barrels go off with it', () => {
    const { b, foes } = level();
    for (const f of foes) put(f, 2300, 800);
    b.crates.push({ id: 900, x: 860, y: FIELD - 1, vy: 0, landed: true, chute: false, loot: { scrap: 1 } });
    b.hazards.push({ id: 901, kind: 'mine', x: 1130, y: FIELD - 1, vy: 0, fuse: 0 }, { id: 902, kind: 'barrel', x: 1160, y: FIELD - 1, vy: 0, fuse: 0 });
    const oil = addBarrel(b, 903, '', 880, FIELD - 15);
    magnetAt(b, 1000);
    run(b, 0.9);
    expect(b.crates[0].x).toBeGreaterThan(940);
    for (const h of b.hazards) expect(h.x, h.kind).toBeLessThan(1060);
    expect(oil.x).toBeGreaterThan(940);
    for (const o of [...b.crates, ...b.hazards]) expect(b.terrain.isSolid(o.x, o.y - 3)).toBe(false);
    run(b, 2.5);
    expect([b.crates.length, b.hazards.length, b.barrels.length]).toEqual([0, 0, 0]);
  });

  it('pulls whoever threw it too', () => {
    const { b, hero } = level();
    put(hero, 900); magnetAt(b, 1000); run(b, 0.9);
    expect(hero.x).toBeGreaterThan(960);
  });

  it('is lost in the water', () => {
    const { b, hero } = level();
    put(hero, 1300);
    use(b, MAGNET_ID, 0.4, 0.4);
    expect(wait(b)).not.toContain('magnet_boom');
  });
});

describe('swap ray', () => {
  it('trades places with an enemy on the cliff edge, without damage, and the turn goes on', () => {
    const { b, hero, foes } = level();
    put(hero, 1200); put(foes[2], 1322); put(foes[0], 700); put(foes[1], 760);
    b.wind = 2; b.steadyWind = 2;
    expect(use(b, SWAP_ID, 0)).toBe(true);
    expect(b.sounds).toContain('swap_zwip');
    expect(Math.abs(hero.x - 1322)).toBeLessThan(11); expect(Math.abs(foes[2].x - 1200)).toBeLessThan(11);
    run(b, 0.3);
    expect([hero.hp, foes[2].hp]).toEqual([1000, 1000]);
    expect(hero.grounded && foes[2].grounded).toBe(true);
    expect(b.phase).toBe('aim'); expect(b.canMove() && b.canAim()).toBe(true);
    const x = hero.x; for (let i = 0; i < 40; i++) { b.move(-1, PHYS.DT); b.update(PHYS.DT); }
    expect(hero.x).toBeLessThan(x - 5);
    expect(use(b, 'grenade', 0.8, 0.5, -1)).toBe(true);
  });

  it('trades places with a crate and with a barrel', () => {
    const { b, hero, foes } = level();
    for (const f of foes) put(f, 2300, 800);
    b.crates.push({ id: 900, x: 1100, y: FIELD - 1, vy: 0, landed: true, chute: false, loot: { scrap: 1 } });
    put(hero, 900);
    expect(use(b, SWAP_ID, 0)).toBe(true);
    run(b, 0.3);
    expect(Math.abs(hero.x - 1100)).toBeLessThan(11); expect(Math.abs(b.crates[0].x - 900)).toBeLessThan(11);
    expect(b.loot).toEqual({});
    b.crates = []; b.specialsThisTurn = 0;
    const oil = addBarrel(b, 903, '', 1250, FIELD - 15);
    run(b, 1);
    expect(use(b, SWAP_ID, 0)).toBe(true);
    run(b, 0.3);
    expect(hero.x).toBeGreaterThan(1230); expect(oil.x).toBeLessThan(1120);
  });

  it('stops at the first thing in its way: the near enemy, or the ground', () => {
    const { b, hero, foes } = level();
    put(hero, 900); put(foes[0], 1000); put(foes[1], 1100); put(foes[2], 2300, 800);
    hero.aimAngle = 0;
    expect(swapRay(b, hero).char).toBe(foes[0]);
    b.terrain.addCircle(950, FIELD - 10, 26);
    expect(swapRay(b, hero).char).toBeUndefined();
    const at = [hero.x, foes[0].x], left = hero.ammo[SWAP_ID];
    expect(use(b, SWAP_ID, 0)).toBe(true);
    expect([hero.x, foes[0].x]).toEqual(at);
    expect(hero.ammo[SWAP_ID]).toBe(left - 1); // wasted, but used up
    expect(b.canAim()).toBe(true);
    expect(b.sounds).toContain('swap_miss');
  });

  it('does not work on something under water or inside metal', () => {
    const { b, hero, foes } = level();
    put(hero, 1370); put(foes[2], 2300, 800); put(foes[0], 1420, b.waterLevel + 20);
    b.selectWeapon(SWAP_ID); b.setAim(-1.4347, 1);
    expect(swapRay(b, hero).char).toBeUndefined();
    foes[0].y -= 60; expect(swapRay(b, hero).char).toBe(foes[0]); // just above it, it does
    put(foes[1], 1200); put(hero, 1000);
    const w = b.terrain.width;
    for (let y = FIELD - 40; y < FIELD; y++) b.terrain.data.fill(HARD, y * w + 1190, y * w + 1230);
    b.setAim(0, 1);
    expect(b.fire(1)).toBe(true);
    expect(Math.abs(hero.x - 1000)).toBeLessThan(1);
  });
});

describe('titan grenade', () => {
  it('leaves a hole 2.5 times as big as a grenade, with damage that drops off and a strong push', () => {
    expect(TITAN.radius / getItem('grenade')!.weapon!.radius).toBeCloseTo(2.5, 1);
    const { b, foes } = level();
    put(foes[0], 1000); put(foes[1], 1090); put(foes[2], 1300);
    use(b, TITAN_ID);
    Object.assign(b.projectiles[0], { x: 1000, y: FIELD - 8, vx: 0, vy: 0, resting: true, fuse: 0.05 });
    run(b, 0.1);
    expect(foes[0].vy).toBeLessThan(-250);
    const lost = foes.map((c) => 1000 - c.hp);
    expect(lost[0]).toBeGreaterThan(62); expect(lost[0]).toBeLessThanOrEqual(TITAN.damage);
    expect(lost[1]).toBeGreaterThan(15); expect(lost[1]).toBeLessThan(lost[0] - 15);
    expect(lost[2]).toBe(0);
    expect(b.terrain.isSolid(1000, FIELD + 130)).toBe(false);
    expect(b.shake).toBeGreaterThan(20);
  });

  it('gets less far than a grenade, clunks, ticks for 3 seconds and booms', () => {
    const far = (id: string) => { const { b } = level(); let x = 0; use(b, id, 0.8, 0.8); wait(b, () => { x = b.projectiles[0]?.x ?? x; }); return x; };
    expect(far(TITAN_ID)).toBeLessThan(far('grenade') - 100);
    const { b } = level(), t0 = b.clock;
    use(b, TITAN_ID, 0.8, 0.8);
    const heard = wait(b);
    expect(b.clock - t0).toBeCloseTo(TITAN.fuse, 1);
    for (const s of ['titan_clunk', 'titan_tick', 'titan_boom']) expect(heard).toContain(s);
    expect(heard.filter((s) => s === 'titan_tick').length).toBeGreaterThan(6);
  });

  for (const [name, power] of [['far away', 1], ['at your own feet', 0.12]] as const) it(`pins you down after throwing it ${name}, and the turn ends with the explosion`, () => {
    const { b, hero } = level();
    b.move(1, PHYS.DT); b.jump(); // knees already bent when it is thrown
    expect(use(b, TITAN_ID, 0.9, power)).toBe(true);
    const x = hero.x, y = hero.y, turn = b.turnNo;
    let moved = 0;
    for (let i = 0; i < 1000 && b.projectiles.length; i++) {
      b.move(-1, PHYS.DT); b.jump(); b.jump(true); b.thrust = 1; hero.jetFuel = 2; b.glide = 1; expect(b.useGrapple()).toBe(false); expect(b.canMove()).toBe(false);
      b.update(PHYS.DT);
      if (b.projectiles.length) moved = Math.max(moved, Math.hypot(hero.x - x, hero.y - y));
    }
    expect(moved).toBeLessThan(1.5);
    if (power < 0.5) expect(hero.hp).toBeLessThan(1000 - 25); else expect(hero.hp).toBe(1000);
    run(b, 0.4);
    expect(b.canMove()).toBe(false); expect(b.phase).toBe('settle');
    for (let i = 0; i < 1500 && b.turnNo === turn; i++) b.update(PHYS.DT);
    expect(b.canMove()).toBe(true);
  });

  it('holds you on the rope as well', () => {
    const { b, hero } = level();
    b.terrain.addCircle(hero.x + 40, hero.y - 260, 40);
    b.selectWeapon('grapple'); b.aimAt(1.42); expect(b.useGrapple()).toBe(true);
    run(b, 0.6); expect(hero.rope?.state).toBe('attached');
    expect(b.selectWeapon(TITAN_ID)).toBe(true); expect(b.fire(1)).toBe(true);
    const len = () => Math.hypot(hero.x - hero.rope!.anchors.at(-1)!.x, hero.y - hero.rope!.anchors.at(-1)!.y);
    const l0 = len();
    for (let i = 0; i < 200; i++) { b.ropeInput = { swing: 1, climb: 1 }; b.jump(); b.update(PHYS.DT); }
    expect(hero.rope?.state).toBe('attached'); expect(Math.abs(len() - l0)).toBeLessThan(12);
  });
});

describe('special weapons: everything else', () => {
  it('has a test level with three enemies by a cliff, barrels, a crate and water below, that fills itself up again', () => {
    const b = new Battle(SPECIAL_TEST, newProfile());
    for (let i = 0; i < 2400 && !b.canAim(); i++) b.update(PHYS.DT);
    const c = b.hero()!, foes = b.chars.filter((o) => o.team === 'enemy');
    expect(foes).toHaveLength(3);
    for (const [i, f] of foes.entries()) expect(Math.hypot(f.x - SPECIAL_LEVEL.dummies[i].x, f.y - SPECIAL_LEVEL.dummies[i].y)).toBeLessThan(6);
    expect([b.barrels.length, b.hazards.length]).toEqual([3, 1]);
    run(b, 4);
    expect(b.crates[0].landed).toBe(true);
    expect(b.terrain.isSolid(1450, b.waterLevel - 5)).toBe(false);
    c.ammo[SWAP_ID] = 1; use(b, SWAP_ID, 1.4); expect(c.ammo[SWAP_ID]).toBe(0);
    b.skipTurn(); for (let i = 0; i < 1200 && !b.canAim(); i++) b.update(PHYS.DT);
    expect(c.ammo[SWAP_ID]).toBe(4);
  });

  it('is saved and compared in co-op, in the middle of a pull', () => {
    const a = level(), z = level();
    magnetAt(a.b, 1000);
    a.b.crates.push({ id: 900, x: 860, y: FIELD - 1, vy: 0, landed: true, chute: false, loot: { scrap: 1 } });
    run(a.b, 0.4);
    expect(a.b.stateHash()).not.toBe(z.b.stateHash());
    z.b.loadState(JSON.parse(JSON.stringify(a.b.saveState())));
    for (const b of [a.b, z.b]) run(b, 3);
    expect(z.b.stateHash()).toBe(a.b.stateHash());
  });
});
