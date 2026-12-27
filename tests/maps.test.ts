/** The hand-made maps: fair starts, every place reachable, and the same ground every time. */
import { describe, expect, it } from 'vitest';
import { MAPS, getMap, mapForSeed, mapSpawns, START_GAP, mapTerrain, type GameMap } from '../src/maps';
import { HARD, TerrainMask } from '../src/terrain/mask';
import { findGroundY } from '../src/terrain/collision';
import { BOSSES } from '../src/data/bosses';
import { Battle } from '../src/game/battle';
import { PHYS } from '../src/physics/constants';
import { newProfile } from '../src/rpg/profile';
import { waterSheets } from '../src/game/puddles';
import { reachReport } from './mapReach';
import type { Character } from '../src/data/types';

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
  it('lets you destroy everything, except the watering can and the rake in Garden Shed and the desk in The Library', () => {
    for (const m of MAPS.filter((x) => x.id !== 'garden-shed' && x.id !== 'the-library')) expect(mapTerrain(m).data.includes(HARD), m.name).toBe(false);
  });
  const cove = getMap('shipwreck-cove')!, drill = getMap('giant-drill-mine')!;
  it('keeps hard ground (solid.png) when something explodes', () => {
    const t = new TerrainMask(200, 200);
    t.data.fill(HARD, 100 * 200, 120 * 200); t.data.fill(1, 120 * 200);
    expect(t.carveCircle(100, 120, 40)).toBeGreaterThan(0);
    expect(t.isSolid(100, 110)).toBe(true); expect(t.isSolid(100, 130)).toBe(false);
  });
  const library = getMap('the-library')!;
  /** a fight in the hero's turn */
  const heroTurn = (m: GameMap) => { const b = fight(m), c = b.hero()!; for (let i = 0; i < 3000 && !(b.canMove() && b.current() === c); i++) b.update(PHYS.DT); expect(b.current()).toBe(c); return { b, c }; };
  const bang = (b: Battle, c: Character, x: number, y: number) => b.explode(c, x, y, { damage: 0, radius: 46, spec: b.weaponSpec(c)!, isSub: true });
  it('The Library: the desk survives, and an explosion knocks the lamp over and burns whoever is under it', () => {
    const { b, c } = heroTurn(library), l = library.lamp!, x = (l.fire[0] + l.fire[1]) / 2;
    bang(b, c, 1131, 700);
    run(b, 1);
    expect(b.lampT).toBe(-1);
    expect(b.isSolid(l.elbow[0], l.elbow[1])).toBe(true);
    Object.assign(c, { x, y: library.inkFloor!.y, vx: 0, vy: 0, grounded: true });
    bang(b, c, l.joint[0], l.joint[1] - 40);
    expect(b.lampT).toBeGreaterThanOrEqual(0);
    expect(b.allSettled()).toBe(false);
    run(b, 1);
    expect(b.embers.length).toBeGreaterThan(4);
    expect(b.isSolid(l.elbow[0], l.elbow[1])).toBe(false);
    expect(b.isSolid(l.base[0], l.base[1] + 20)).toBe(true);
    expect(b.isSolid(x, library.inkFloor!.y + 4)).toBe(true);
    expect(c.statuses.map((s) => s.id)).toContain('burning');
    // the same fight, sent to a friend's game
    const copy = fight(library);
    copy.loadState(structuredClone(b.saveState()));
    expect(copy.lampT).toBe(b.lampT);
  });
  it('The Library: you glide on the ink after you stop walking, and stay put next to it', () => {
    const glide = (x: number) => {
      const { b, c } = heroTurn(library);
      Object.assign(c, { x, y: 1000, vx: 0, vy: 0, grounded: true });
      for (let i = 0; i < 30; i++) { b.move(1, PHYS.DT); b.update(PHYS.DT); }
      const at = c.x;
      run(b, 3);
      expect(c.slide).toBeUndefined();
      return c.x - at;
    };
    expect(glide(library.inkFloor!.x0 + 30)).toBeGreaterThan(25);
    expect(glide(720)).toBeLessThan(2);
  });
  it('The Library: the ribbon is a rope, and it is gone with the page it hangs from', () => {
    const r = library.ribbon!, { b, c } = heroTurn(library);
    const jumpAt = () => { Object.assign(c, { x: r.x, y: r.y + 200, vx: 0, vy: 0, grounded: false, rope: undefined, releasedAt: undefined }); b.update(PHYS.DT); };
    jumpAt();
    expect(c.rope?.ribbon).toBe(true);
    b.jump();
    expect(c.rope).toBeFalsy();
    b.terrain.carveCircle(r.x, r.y, 40);
    jumpAt();
    expect(c.rope).toBeFalsy();
  });
  it('Garden Shed: the can and the rake survive anything, and the puddle makes you wet and puts out fire', () => {
    const m = getMap('garden-shed')!, b = fight(m), p = m.puddles![0], x = Math.round((p.x0 + p.x1) / 2), hard = (t: TerrainMask) => t.data.reduce((n, v) => n + (v === HARD ? 1 : 0), 0);
    const blown = mapTerrain(m), before = hard(blown);
    expect(before).toBeGreaterThan(50_000);
    for (let cx = 0; cx < m.width; cx += 80) for (let cy = 0; cy < m.height; cy += 80) blown.carveCircle(cx, cy, 70);
    expect(hard(blown)).toBe(before);
    run(b, 1);
    const c = b.chars[0];
    b.addStatus(c, { id: 'burning', turns: 2, value: 10 });
    expect(waterSheets(b.terrain, p)).toHaveLength(1);
    c.x = x; c.y = findGroundY(b.terrain, x, p.y - 20)!; c.grounded = true;
    run(b, 0.2);
    expect(c.statuses.map((s) => s.id)).toEqual(['wet']);
    b.addStatus(c, { id: 'burning', turns: 2, value: 10 });
    expect(c.statuses.map((s) => s.id)).toEqual(['wet']);
    // on dry ground it wears off, and a crater lets the water out
    c.x = m.spawns[0].x; c.y = m.spawns[0].y; c.statuses = [];
    run(b, 0.2);
    expect(c.statuses).toEqual([]);
    b.terrain.carveCircle(x, p.y + 20, 46);
    expect(waterSheets(b.terrain, p)).toEqual([]);
  });
  it('sets off barrels and mines, once', () => {
    const b = fight(cove), n = b.hazards.length, h = b.hazards[0], hero = b.hero()!;
    hero.x = h.x + 40; hero.y = h.y; const hp = hero.hp;
    b.explode(undefined, h.x + 10, h.y - 10, { damage: 0, radius: 10, spec: b.weaponSpec(hero)!, isSub: true });
    run(b, 0.5);
    expect(b.hazards).toHaveLength(n - 1); expect(hero.hp).toBeLessThan(hp);
    const s = fight(drill), mine = s.hazards.find((x) => x.kind === 'mine')!, me = s.hero()!;
    me.x = mine.x; me.y = mine.y; const full = me.hp;
    run(s, 1.2);
    expect(s.hazards).toHaveLength(drill.hazards.barrels.length + drill.hazards.mines.length - 1); expect(me.hp).toBeLessThan(full);
  });
  it('kills whoever falls into the pit of the Giant Drill Mine, and nothing splashes', () => {
    const b = fight(drill), c = b.hero()!;
    c.x = 830; c.y = 1000; c.grounded = false; b.sounds.length = 0;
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
    const a = fight(cove, 5), b = fight(cove, 5);
    a.explode(undefined, a.hazards[0].x, a.hazards[0].y - 12, { damage: 10, radius: 40, spec: a.weaponSpec(a.hero()!)!, isSub: true });
    run(a, 0.5);
    b.loadState(a.saveState());
    expect(b.stateHash()).toBe(a.stateHash()); expect(b.terrain.data).toEqual(a.terrain.data);
  });
  it('plays a random hand-made map that nobody can choose', () => {
    expect(new Set(Array.from({ length: 200 }, (_, seed) => mapForSeed(seed * 7919))).size).toBe(MAPS.filter((m) => !m.preview).length);
    for (let seed = 0; seed < 50; seed++) expect(mapForSeed(seed).preview).toBeFalsy();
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
