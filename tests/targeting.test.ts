import { describe, expect, it } from 'vitest';
import { Battle, METEOR_TEST } from '../src/game/battle';
import { hitGround, strikeWidth, targetKind, targetSpot, type Dir } from '../src/game/targeting';
import { planeAt, RAID_DELAY } from '../src/game/airRaid';
import { getItem } from '../src/data/items';
import { newProfile } from '../src/rpg/profile';
import { findGroundY } from '../src/terrain/collision';
import { PHYS } from '../src/physics/constants';

const HILL = 940, CAVE = 2150;
/** The meteor test level: a wide hill, and a cave with a ceiling on the right. No dummies, barrels or oil. */
function level(weapon: string, wind = 0): Battle {
  const b = new Battle({ ...METEOR_TEST, seed: 3 }, newProfile());
  b.barrels = []; b.oils = []; b.chars = b.chars.filter((c) => c.team === 'player');
  for (let i = 0; i < 2000 && !b.canAim(); i++) b.update(PHYS.DT);
  b.wind = b.steadyWind = wind;
  b.current()!.ammo[weapon] = 2;
  expect(b.selectWeapon(weapon)).toBe(true);
  return b;
}
const spec = (id: string) => getItem(id)!.weapon!;
function impacts(b: Battle, secs = 6): { x: number; y: number; t: number }[] {
  const out: { x: number; y: number; t: number }[] = [], n = b.terrainLog.length, seen = new Set<object>(b.terrainLog.slice(0, n));
  for (let t = 0; t < secs; t += PHYS.DT) { b.update(PHYS.DT); for (const e of b.terrainLog) if (!seen.has(e)) { seen.add(e); out.push({ x: e.x, y: e.y, t }); } }
  return out;
}

describe('weapons that are used by clicking a spot', () => {
  it('are the airstrike, the meteor shower and the homing missile', () => {
    expect(['airstrike', 'meteor_shower', 'homing_missile', 'bazooka', 'grenade'].map((id) => targetKind(spec(id)))).toEqual(['sky', 'sky', 'missile', null, null]);
  });
  it('cost nothing on a spot under a ceiling, and work on the roof above it', () => {
    for (const id of ['airstrike', 'meteor_shower']) {
      const b = level(id), c = b.current()!;
      expect(b.fire(1, { x: CAVE, y: 900, dir: 1 })).toBe(false);
      expect([c.ammo[id], b.phase, b.mark, b.raids.length]).toEqual([2, 'aim', null, 0]);
      expect(b.fire(1, { x: CAVE, y: 600, dir: 1 })).toBe(true);
      expect(c.ammo[id]).toBe(1);
    }
  });
  it('show the ground that will be hit, following its shape', () => {
    const b = level('airstrike'), s = spec('airstrike'), line = hitGround(b, s, targetSpot(b, b.current()!, s, 600, 500, 1)).flat();
    expect(line.at(-1)!.x - line[0].x).toBeGreaterThan(strikeWidth(s) - 10);
    for (const p of line) expect(p.y).toBe(findGroundY(b.terrain, p.x, 0));
    expect(line[0].y - line.at(-1)!.y).toBeGreaterThan(30); // the slope of the hill
  });
});

describe('airstrike', () => {
  it('blinks for a second, then planes come from the chosen side and bomb the marked area, in any wind', () => {
    for (const dir of [1, -1] as Dir[]) for (const wind of [-1, 0, 1]) {
      const b = level('airstrike', wind);
      expect(b.fire(1, { x: HILL, y: 500, dir })).toBe(true);
      expect(b.mark).toMatchObject({ x: HILL, y: 500 });
      const r = b.raids[0];
      while (r.t < RAID_DELAY - 0.02) { b.update(PHYS.DT); expect(planeAt(r)).toBeNull(); expect(b.phase).toBe('flight'); }
      for (let i = 0; i < 6; i++) b.update(PHYS.DT);
      expect(Math.sign(HILL - planeAt(r)!)).toBe(dir);
      expect(b.projectiles).toHaveLength(0); expect(b.mark).not.toBeNull();
      const hits = impacts(b);
      expect(hits).toHaveLength(5);
      for (const h of hits) expect(Math.abs(h.x - HILL), `dir ${dir} wind ${wind}`).toBeLessThan(strikeWidth(spec('airstrike')) / 2);
      expect(Math.sign(hits[4].x - hits[0].x)).toBe(dir);
      expect(b.mark).toBeNull(); expect(b.raids).toHaveLength(0);
    }
  });
  it('and the meteor shower can still be turned round until they set off', () => {
    const b = level('airstrike');
    expect(b.strikeDir()).toBeNull();
    b.fire(1, { x: HILL, y: 500, dir: 1 });
    for (let i = 0; i < 60; i++) b.update(PHYS.DT);
    expect(b.strikeDir()).toBe(1); b.turnStrike(-1); expect(b.strikeDir()).toBe(-1);
    while (planeAt(b.raids[0]) === null) b.update(PHYS.DT);
    expect(planeAt(b.raids[0])!).toBeGreaterThan(HILL);
    b.turnStrike(1); expect([b.strikeDir(), b.raids[0].dir]).toEqual([null, -1]);
    const m = level('meteor_shower');
    m.fire(1, { x: HILL, y: 500, dir: 1 }); m.turnStrike(-1);
    while (!m.projectiles.length) m.update(PHYS.DT);
    expect(m.projectiles[0].vx).toBeLessThan(0);
    m.turnStrike(1); expect([m.strikeDir(), m.shower!.dir]).toEqual([null, -1]);
  });
  it('goes on the same way from a saved fight (co-op)', () => {
    const a = level('airstrike', 0.5), c = level('airstrike', 0.5);
    a.fire(1, { x: HILL, y: 500, dir: -1 });
    for (let i = 0; i < 230; i++) a.update(PHYS.DT);
    c.loadState(JSON.parse(JSON.stringify(a.saveState())));
    for (let i = 0; i < 500; i++) { a.update(PHYS.DT); c.update(PHYS.DT); }
    expect(a.terrainLog.length).toBeGreaterThan(0);
    expect(c.stateHash()).toBe(a.stateHash());
  });
});

describe('homing missile', () => {
  it('leaves to the chosen side and hits the clicked spot', () => {
    for (const dir of [1, -1] as Dir[]) for (const x of [700, HILL, 1400]) {
      const b = level('homing_missile'), y = findGroundY(b.terrain, x, 0)! - 4;
      expect(b.fire(1, { x, y, dir }), `${x} ${dir}`).toBe(true);
      expect(Math.sign(b.projectiles[0].vx)).toBe(dir);
      const [h] = impacts(b);
      expect(Math.hypot(h.x - x, h.y - y), `${x} ${dir}`).toBeLessThan(34);
    }
  });
  it('is refused inside the ground, and where every way ends in a wall', () => {
    const b = level('homing_missile'), c = b.current()!;
    expect(b.fire(1, { x: HILL, y: 1100, dir: 1 })).toBe(false);
    b.terrain.applyShape(HILL, 700, 60, (dx, dy) => { const d = Math.hypot(dx, dy); return d < 60 && d > 40; }, 1); // a closed shell
    expect(b.fire(1, { x: HILL, y: 700, dir: 1 })).toBe(false);
    expect(c.ammo.homing_missile).toBe(2);
  });
  it('looking for a way does not change the fight', () => {
    const b = level('homing_missile'), before = JSON.stringify(b.saveState());
    targetSpot(b, b.current()!, spec('homing_missile'), 1400, 900, 1);
    expect(JSON.stringify(b.saveState())).toBe(before);
  });
});
