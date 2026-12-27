/** The hand-made maps: fair starts, every place reachable, and the same ground every time. */
import { describe, expect, it } from 'vitest';
import { MAPS, getMap, mapForSeed, mapSpawns, START_GAP, mapTerrain, type GameMap } from '../src/maps';
import { HARD } from '../src/terrain/mask';
import { findGroundY } from '../src/terrain/collision';
import { BOSSES } from '../src/data/bosses';
import { Battle } from '../src/game/battle';
import { PHYS } from '../src/physics/constants';
import { newProfile } from '../src/rpg/profile';
import { reachReport } from './mapReach';

const fight = (m: GameMap, seed = 1, bots = 1) => new Battle({ mode: 'arena', difficulty: 'easy', seed, bots, mapId: m.id }, newProfile());
const run = (b: Battle, secs: number) => { for (let i = 0; i < secs / PHYS.DT; i++) b.update(PHYS.DT); };

describe.each(MAPS.map((m) => [m.name, m] as const))('%s', (_n, m) => {
  const t = mapTerrain(m);
  it('has 8 safe starting points in fair pairs', () => {
    expect(m.spawns).toHaveLength(8);
    for (let i = 0; i < 8; i += 2) {
      const [a, b] = [m.spawns[i], m.spawns[i + 1]];
      expect([a.side, b.side]).toEqual(['left', 'right']);
      // about as high up, and neither one stands next to a drop into the water or the void
      expect(Math.abs(a.y - b.y), `start ${i / 2 + 1}`).toBeLessThanOrEqual(60);
      for (const p of [a, b]) for (let dx = -45; dx <= 45; dx += 15) expect(findGroundY(t, p.x + dx, p.y - 60), `start ${i / 2 + 1}`).not.toBeNull();
    }
    for (const s of m.spawns) {
      expect(t.isSolid(s.x, s.y)).toBe(true);
      for (let k = 1; k < 40; k++) expect(t.isSolid(s.x, s.y - k)).toBe(false);
      expect(s.y).toBeLessThan((m.waterLevel ?? m.height) - 60);
      for (const h of [...m.hazards.barrels, ...m.hazards.mines]) expect(Math.hypot(h.x - s.x, h.y - s.y)).toBeGreaterThan(75);
      for (const o of m.spawns) if (o !== s) expect(Math.hypot(o.x - s.x, o.y - s.y)).toBeGreaterThan(55);
    }
  });
  it('has two different sides', () => {
    let differs = 0;
    for (let x = 0; x < m.width / 2; x++) if (Math.abs((findGroundY(t, x, 0) ?? 2000) - (findGroundY(t, m.width - 1 - x, 0) ?? 2000)) > 8) differs++;
    expect(differs / (m.width / 2)).toBeGreaterThan(0.3);
  });
  it('is thick: two bazooka hits on the same spot never open a hole under a start', () => {
    for (const s of m.spawns) {
      const land = mapTerrain(m);
      for (let k = 0; k < 2; k++) land.carveCircle(s.x, findGroundY(land, s.x, s.y - 20)!, 46);
      expect(findGroundY(land, s.x, s.y - 20), `start at ${s.x}`).not.toBeNull();
    }
  });
  it('drops crates on dry ground and has a hazard', () => {
    for (const [a, b] of m.crateZones) { let ok = 0; for (let x = a; x <= b; x += 6) { const y = findGroundY(t, x, 0); if (y !== null && y < (m.waterLevel ?? m.height) - 40) ok++; } expect(ok).toBeGreaterThan(4); }
    expect(m.waterLevel === null || m.waterLevel < m.height || m.hazards.barrels.length > 0).toBe(true);
    expect(m.wind[0]).toBeLessThanOrEqual(m.wind[1]);
  });
  it('can be crossed everywhere, with no pit you cannot leave', () => {
    const r = reachReport(m);
    expect(r.nodes.length).toBeGreaterThan(100);
    expect(r.unreached).toEqual([]);
    expect(r.traps).toEqual([]);
  }, 60_000);
  it('starts everyone standing on a point of the map', () => {
    for (let seed = 0; seed < 8; seed++) {
      const b = fight(m, seed, 3), before = b.chars.map((c) => c.x);
      expect(before.every((x) => m.spawns.some((s) => s.x === x))).toBe(true);
      expect(new Set(before).size).toBe(4);
      run(b, 1);
      b.chars.forEach((c, i) => { expect(c.alive && c.grounded).toBe(true); expect(Math.abs(c.x - before[i])).toBeLessThan(4); });
    }
  });
  it('is the same ground every time', () => {
    expect(fight(m, 1).terrain.data).toEqual(fight(m, 99).terrain.data);
  });
});

describe('maps in battle', () => {
  it('lets you destroy everything on the giant object maps', () => {
    const giant = MAPS.filter((m) => m.ink);
    expect(giant).toHaveLength(3);
    for (const m of giant) expect(mapTerrain(m).data.includes(HARD), m.name).toBe(false);
  });
  const castle = getMap('castle-arena')!, sky = getMap('floating-islands')!;
  it('keeps metal and old stone when something explodes', () => {
    const t = mapTerrain(castle), hard = t.data.reduce((n, v) => n + (v === HARD ? 1 : 0), 0);
    expect(hard).toBeGreaterThan(1000);
    expect(t.carveCircle(1200, 930, 60)).toBeGreaterThan(0);
    expect(t.data.reduce((n, v) => n + (v === HARD ? 1 : 0), 0)).toBe(hard);
    expect(t.isSolid(1200, 960)).toBe(true); expect(t.isSolid(1200, 900)).toBe(false);
  });
  it('sets off barrels and mines, once', () => {
    const b = fight(castle), n = b.hazards.length, h = b.hazards[0], hero = b.hero()!;
    hero.x = h.x + 40; hero.y = h.y; const hp = hero.hp;
    b.explode(undefined, h.x + 10, h.y - 10, { damage: 0, radius: 10, spec: b.weaponSpec(hero)!, isSub: true });
    run(b, 0.5);
    expect(b.hazards).toHaveLength(n - 1); expect(hero.hp).toBeLessThan(hp);
    const s = fight(sky), mine = s.hazards.find((x) => x.kind === 'mine')!, me = s.hero()!;
    me.x = mine.x; me.y = mine.y; const full = me.hp;
    run(s, 1.2);
    expect(s.hazards).toHaveLength(1); expect(me.hp).toBeLessThan(full);
  });
  it('kills whoever falls off the islands, and nothing splashes', () => {
    const b = fight(sky), c = b.hero()!;
    c.x = 1500; c.y = 1000; c.grounded = false; b.sounds.length = 0;
    run(b, 2);
    expect(c.alive).toBe(false); expect(b.sounds).not.toContain('splash');
  });
  it('blows within the range of the map', () => {
    for (const m of MAPS) for (let seed = 0; seed < 12; seed++) {
      const b = fight(m, seed); run(b, 3);
      expect(Math.abs(b.wind)).toBeGreaterThanOrEqual(m.wind[0] - 0.05); expect(Math.abs(b.wind)).toBeLessThanOrEqual(m.wind[1] + 0.05);
    }
  });
  it('restores hazards and ground from a co-op state', () => {
    const a = fight(castle, 5), b = fight(castle, 5);
    a.explode(undefined, a.hazards[0].x, a.hazards[0].y - 12, { damage: 10, radius: 40, spec: a.weaponSpec(a.hero()!)!, isSub: true });
    run(a, 0.5);
    b.loadState(a.saveState());
    expect(b.stateHash()).toBe(a.stateHash()); expect(b.terrain.data).toEqual(a.terrain.data);
  });
  it('plays a random hand-made map that nobody can choose', () => {
    expect(new Set(Array.from({ length: 200 }, (_, seed) => mapForSeed(seed * 7919))).size).toBe(MAPS.length);
    const b = new Battle({ mode: 'arena', difficulty: 'easy', seed: 5, bots: 1 }, newProfile());
    expect(b.map).toBe(mapForSeed(5));
  });
  it('starts opponents anywhere, sometimes near each other but never on top of each other', () => {
    for (const m of MAPS) {
      let near = 0, far = 0;
      for (let seed = 0; seed < 200; seed++) {
        const { heroes: [h], enemies: [e] } = mapSpawns(m, 1, 1, seed), d = Math.hypot(h.x - e.x, h.y - e.y);
        expect(d, m.name).toBeGreaterThanOrEqual(START_GAP);
        if (d < 700) near++; if (d > 1000) far++;
      }
      expect(near, m.name).toBeGreaterThan(20); expect(far, m.name).toBeGreaterThan(20);
      // teams are mixed: never one team on the left and the other on the right
      for (const [heroes, enemies] of [[1, 2], [1, 3], [2, 1], [2, 3]]) for (let seed = 0; seed < 60; seed++) {
        const s = mapSpawns(m, heroes, enemies, seed), half = (p: { x: number }) => p.x < m.width / 2;
        expect(new Set([...s.heroes, ...s.enemies]).size).toBe(heroes + enemies);
        for (const team of [s.heroes, s.enemies]) if (team.length > 1) expect(new Set(team.map(half)).size, m.name).toBe(2);
        for (const h of s.heroes) for (const e of s.enemies) expect(Math.hypot(h.x - e.x, h.y - e.y), m.name).toBeGreaterThanOrEqual(START_GAP);
      }
    }
  });
  it.each(Object.values(BOSSES).map((d) => [d.name, d] as const))('%s fights on a fitting map with room to stand', (_n, d) => {
    for (let seed = 0; seed < 8; seed++) {
      const b = new Battle({ mode: 'boss', difficulty: 'hard', bossId: d.id, seed, coop: seed % 2 ? { guest: newProfile() } : undefined }, newProfile()), at = b.chars.map((c) => [c.x, c.y]);
      expect(b.map?.id).toBe(d.map);
      if (d.abilities.some((a) => a.kind === 'flood')) expect(b.map!.waterLevel).not.toBeNull();
      run(b, 1);
      b.chars.forEach((c, i) => { expect(c.alive && c.grounded, `${c.name}, seed ${seed}`).toBe(true); expect(Math.hypot(c.x - at[i][0], c.y - at[i][1])).toBeLessThan(6); });
    }
  });
});
