import { afterEach, describe, expect, it } from 'vitest';
import { Battle, METEOR_TEST } from '../src/game/battle';
import { addBarrel, spill } from '../src/game/oilBarrels';
import { lastImpact, METEOR_ID, meteorSpot } from '../src/game/meteorShower';
import { METEOR, METEOR_DEFAULTS, resetMeteor } from '../src/physics/meteorSettings';
import { PHYS } from '../src/physics/constants';
import { METEOR_LEVEL } from '../src/terrain/meteorLevel';
import { findGroundY } from '../src/terrain/collision';
import { getItem } from '../src/data/items';
import { newProfile } from '../src/rpg/profile';
import { buy, buyState } from '../src/rpg/shop';
import { weaponUses } from '../src/rpg/progression';
import { itemsFor } from '../src/ui/shop';

afterEach(resetMeteor);
const run = (b: Battle, secs: number, each?: () => void) => { for (let t = 0; t < secs; t += PHYS.DT) { b.update(PHYS.DT); each?.(); } };
const HILL = 940;
/** The test level at the start of the hero's turn; without `keep`, barrels, oil and dummies are out of the way. */
function level(keep = false, seed = 1): Battle {
  const b = new Battle({ ...METEOR_TEST, seed }, newProfile());
  if (!keep) { b.barrels = []; b.oils = []; b.chars = b.chars.filter((c) => c.team === 'player'); }
  for (let i = 0; i < 2000 && !b.canAim(); i++) b.update(PHYS.DT);
  expect(b.canAim()).toBe(true);
  for (const c of b.chars) c.stats = { ...c.stats, critChance: 0, armor: 0, damageMult: 1 };
  return b;
}
const call = (b: Battle, x: number, dir: 1 | -1 = 1, y = findGroundY(b.terrain, x, 0)! - 5) => { b.selectWeapon(METEOR_ID); return b.fire(1, { x, y, dir }); };
/** Call it and write down every impact. */
function shower(b: Battle, x: number, dir: 1 | -1 = 1): { x: number; y: number; t: number; shake: number }[] {
  const hits: { x: number; y: number; t: number; shake: number }[] = [], t0 = b.clock;
  expect(call(b, x, dir)).toBe(true);
  run(b, 8, () => { for (const e of b.weaponEvents) if (e.kind === 'impact' && e.weaponId === METEOR_ID) hits.push({ x: e.x, y: e.y, t: b.clock - t0, shake: b.shake }); b.weaponEvents.length = 0; });
  return hits;
}

describe('meteor shower: the item', () => {
  it('is a long range weapon for level 15, used once, at the price from the economy calculator', () => {
    const it = getItem(METEOR_ID)!, p = Object.assign(newProfile(), { coins: 49800, gems: 0, level: 14 });
    expect([it.subCategory, it.requiredLevel, it.cost.coins, it.weapon!.maxUses]).toEqual(['long_range', 15, 49800, 1]);
    expect(itemsFor('long_range').map((i) => i.id)).toContain(METEOR_ID);
    expect(buyState(p, it)).not.toBe('ok');
    p.level = 15;
    expect(buy(p, METEOR_ID).ok).toBe(true);
    expect([p.coins, weaponUses(p, METEOR_ID)]).toEqual([0, 1]);
  });
});

describe('meteor shower: falling', () => {
  it('lands 6 meteors over 2 seconds, after a warning, spread over the marked area', () => {
    for (const dir of [1, -1] as const) {
      const hits = shower(level(), HILL, dir);
      expect(hits).toHaveLength(METEOR_DEFAULTS.count);
      expect(hits[0].t).toBeGreaterThan(METEOR.warning);
      expect(hits[5].t - hits[0].t).toBeGreaterThan(1.7); expect(hits[5].t - hits[0].t).toBeLessThan(2.3);
      for (const h of hits) expect(Math.abs(h.x - HILL)).toBeLessThan(METEOR.spread / 2 + 30);
      expect(Math.max(...hits.map((h) => h.x)) - Math.min(...hits.map((h) => h.x))).toBeGreaterThan(METEOR.spread * 0.55);
      for (let i = 1; i < 6; i++) expect(hits[i].shake).toBeGreaterThan(hits[i - 1].shake);
    }
  });
  it('comes from the chosen side', () => {
    for (const dir of [1, -1] as const) {
      const b = level(); call(b, HILL, dir);
      for (let i = 0; i < 1000 && !b.projectiles.length; i++) b.update(PHYS.DT);
      expect(Math.sign(b.projectiles[0].vx)).toBe(dir); expect(Math.sign(HILL - b.projectiles[0].x)).toBe(dir);
    }
  });
  it('flattens the whole hill top', () => {
    const b = level(), before = [-120, -60, 0, 60, 120].map((dx) => findGroundY(b.terrain, HILL + dx, 0)!);
    shower(b, HILL);
    [-120, -60, 0, 60, 120].forEach((dx, i) => expect(findGroundY(b.terrain, HILL + dx, 0)! - before[i], String(dx)).toBeGreaterThan(8));
  });
  it('is pushed a little by the wind', () => {
    const mid = (wind: number) => { const b = level(); b.wind = b.steadyWind = wind; const h = shower(b, HILL); return h.reduce((s, q) => s + q.x, 0) / h.length; };
    const drift = mid(1) - mid(0);
    expect(drift).toBeGreaterThan(20); expect(drift).toBeLessThan(90);
    expect(mid(-1)).toBeLessThan(mid(0) - 20);
  });
  it('waits for the last meteor before the turn goes on, and flags it for slow motion', () => {
    const b = level(); call(b, HILL);
    let slow = 0;
    run(b, 6, () => { if (b.shower) expect(b.phase).toBe('flight'); if (lastImpact(b)) slow += PHYS.DT; });
    expect(b.shower).toBeNull();
    expect(slow).toBeGreaterThan(0.2); expect(slow).toBeLessThan(0.5);
  });
  it('counts its use for the stats logger, and is spent', () => {
    const b = level(), c = b.current()!; c.ammo[METEOR_ID] = 1;
    call(b, HILL);
    expect(b.weaponUses[c.id]).toEqual({ [METEOR_ID]: 1 }); expect(c.ammo[METEOR_ID]).toBe(0);
  });
  it('falls the same way from the same saved fight (co-op)', () => {
    const a = level(), c = level(false, 77); c.chars.forEach((q, i) => (q.id = a.chars[i].id));
    call(a, HILL, -1); run(a, 2.6);
    c.loadState(JSON.parse(JSON.stringify(a.saveState())));
    run(a, 5); run(c, 5);
    expect(c.stateHash()).toBe(a.stateHash());
  });
});

describe('meteor shower: what it hits', () => {
  it('can hit the same character more than once, and sets them on fire', () => {
    let most = 0, burned = false;
    for (let seed = 1; seed <= 6; seed++) {
      const b = level(true, seed); b.barrels = [];
      const d = b.chars[2]; d.stats.maxHp = d.hp = 5000; let last = d.hp, hits = 0;
      call(b, d.x); run(b, 6, () => { if (d.hp < last) { hits++; expect(last - d.hp).toBeLessThanOrEqual(METEOR.damage); } last = d.hp; burned ||= d.statuses.some((s) => s.id === 'burning'); });
      most = Math.max(most, hits);
    }
    expect(most).toBeGreaterThan(1); expect(burned).toBe(true);
  });
  it('leaves the metal block whole', () => {
    const b = level(), m = METEOR_LEVEL.metal;
    const hard = () => { let n = 0; for (let y = m.y; y < m.y + m.h; y += 3) for (let x = m.x; x < m.x + m.w; x += 3) if (b.terrain.isHard(x, y)) n++; return n; };
    const before = hard(); shower(b, m.x + m.w / 2);
    expect(hard()).toBe(before); expect(findGroundY(b.terrain, m.x + m.w / 2, 0)).toBe(m.y);
  });
  it('sets off oil barrels and lights oil', () => {
    const b = level(); addBarrel(b, b.nextId(), '', HILL, 770); spill(b, 1420, 940, 60, false, false); run(b, 1.5);
    shower(b, HILL); expect(b.barrels).toHaveLength(0);
    const c = level(); spill(c, 1420, 940, 60, false, false);
    shower(c, 1420); expect(c.oils.every((o) => o.lit)).toBe(true);
  });
});

describe('meteor shower: embers', () => {
  it('burn for one more turn, then go out', () => {
    const b = level(); shower(b, HILL);
    for (let i = 0; i < 3000 && !b.canAim(); i++) b.update(PHYS.DT);
    expect(b.embers.length).toBeGreaterThan(6);
    b.skipTurn(); for (let i = 0; i < 1000 && !b.canAim(); i++) b.update(PHYS.DT);
    expect(b.embers).toHaveLength(0);
  });
  it('set the Burning status on whoever steps into them, and light barrels', () => {
    const b = level(), c = b.current()!;
    b.embers.push({ x: c.x + 6, y: c.y - 2, vx: 0, vy: 0, ownerId: c.id, turns: 1 });
    run(b, 0.1); expect(c.statuses).toEqual([{ id: 'burning', turns: 1, value: METEOR.burnDamage }]);
    const o = addBarrel(b, b.nextId(), '', 120, 940); run(b, 1);
    b.embers.push({ x: 125, y: 955, vx: 0, vy: 0, ownerId: c.id, turns: 1 }); run(b, 0.1);
    expect(o.burning).toBe(true);
  });
});

describe('meteor shower: ceilings', () => {
  const CAVE = 2150;
  it('is refused inside the cave and costs nothing', () => {
    const b = level(), c = b.current()!; c.ammo[METEOR_ID] = 1;
    expect(meteorSpot(b, CAVE, 900).ok).toBe(false);
    expect(call(b, CAVE, 1, 900)).toBe(false);
    expect([c.ammo[METEOR_ID], b.phase, b.shower, b.weaponUses[c.id]]).toEqual([1, 'aim', null, undefined]);
  });
  it('is allowed on the open hill, inside a click on solid ground, and on top of the cave', () => {
    const b = level();
    for (const [x, y] of [[HILL, 700], [HILL, 1000], [1600, 950], [CAVE, 650]]) expect(meteorSpot(b, x, y).ok, `${x},${y}`).toBe(true);
  });
  it('is refused inside Ice Caves, but not on top of them', () => {
    const b = new Battle({ mode: 'arena', seed: 1, difficulty: 'easy', mapId: 'ice-caves' }, newProfile());
    const inside = b.map!.spawns.filter((p) => !meteorSpot(b, p.x, p.y - 10).ok);
    expect(inside.length).toBeGreaterThanOrEqual(5);
    for (const p of inside) expect(meteorSpot(b, p.x, 5).ok).toBe(true);
  });
});
