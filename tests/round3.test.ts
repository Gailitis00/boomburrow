import { describe, expect, it } from 'vitest';
import { migrate, newProfile } from '../src/rpg/profile';
import { achievementView, buyRace, claimAchievement, raceState, setRace } from '../src/rpg/shop';
import { computeStats } from '../src/rpg/progression';
import { createHero } from '../src/game/factory';
import { TerrainMask } from '../src/terrain/mask';
import { climbStep, jump, startClimb, stepCharacter, walk } from '../src/physics/character';
import { PHYS } from '../src/physics/constants';
import { DEFAULT_KEYS, rebind, sanitizeKeys } from '../src/data/keybinds';
import { RACES } from '../src/data/races';
import { Battle } from '../src/game/battle';

const flat = (w = 2000, h = 1000, ground = 800) => {
  const m = new TerrainMask(w, h);
  for (let y = ground; y < h; y++) for (let x = 0; x < w; x++) m.data[y * w + x] = 1;
  return m;
};

describe('races', () => {
  it('unlock by level, then buy once; every race has 2-3 perks', () => {
    for (const r of RACES) expect(r.perks.length).toBeGreaterThanOrEqual(2);
    const p = newProfile();
    expect(raceState(p, 'felid')).toBe('level');
    p.level = 3; p.coins = 0;
    expect(buyRace(p, 'felid').ok).toBe(false);
    p.coins = 5000;
    expect(buyRace(p, 'felid').ok).toBe(true);
    expect(p.race).toBe('felid');
    expect(buyRace(p, 'felid').ok).toBe(false);
    expect(setRace(p, 'burrower').ok).toBe(true);
    expect(setRace(p, 'wyrmling').ok).toBe(false);
  });
  it('race stats apply and classes are gone', () => {
    const p = newProfile();
    const base = computeStats(p).armor;
    p.races.push('stoneborn'); p.race = 'stoneborn';
    expect(computeStats(p).armor).toBe(base + 7);
    expect('classId' in p).toBe(false);
  });
  it('v4 saves migrate to races', () => {
    const p = migrate({ version: 4, classId: 'scout', inventory: {}, loadout: { quickBar: [] } });
    expect(p.version).toBe(7);
    expect(p.race).toBe('burrower');
    expect(p.settings.keys.jump).toBe('KeyF');
  });
  it('felid climbing mode follows the floor, up a wall and over the top; walls stop walking', () => {
    const m = flat();
    for (let y = 600; y < 800; y++) for (let x = 1000; x < 1100; x++) m.data[y * 2000 + x] = 1; // 200px wall
    const p = newProfile();
    p.races = ['burrower', 'felid']; p.race = 'burrower';
    const b = createHero(p); b.x = 960; b.y = 800; b.grounded = true;
    for (let i = 0; i < 120 * 4; i++) { walk(b, m, 1, PHYS.DT); stepCharacter(b, m, PHYS.DT, 2000); }
    expect(b.x).toBeLessThan(1001);
    p.race = 'felid';
    const c = createHero(p); c.x = 960; c.y = 800; c.grounded = true;
    expect(startClimb(c, m, c.x, c.y)).toBe(true);
    let minY = c.y, sawWall = false;
    for (let i = 0; i < 400; i++) {
      expect(climbStep(c, m, 1, 2)).toBe(true);
      minY = Math.min(minY, c.y);
      if (Math.abs(c.climb!.nx) > 0.9) sawWall = true;
    }
    expect(sawWall).toBe(true);
    expect(minY).toBeLessThanOrEqual(601); // reached the top of the wall
    expect(c.x).toBeGreaterThan(1000);
  });
  it('felid climbing mode walks along a ceiling', () => {
    const m = new TerrainMask(2000, 1000);
    for (let y = 400; y < 450; y++) for (let x = 0; x < 2000; x++) m.data[y * 2000 + x] = 1; // a slab overhead, nothing below
    const p = newProfile(); p.races = ['burrower', 'felid']; p.race = 'felid';
    const c = createHero(p);
    const r = c.look.size;
    c.x = 900; c.y = 450 + r * 2 + 4;
    expect(startClimb(c, m, c.x, c.y)).toBe(true);
    expect(c.climb!.ny).toBeGreaterThan(0.9); // feet on the ceiling, normal points down
    const x0 = c.x;
    for (let i = 0; i < 100; i++) expect(climbStep(c, m, 1, 2)).toBe(true);
    expect(Math.abs(c.x - x0)).toBeGreaterThan(150);
    expect(c.y - r).toBeGreaterThan(450); // body hangs below the slab
    expect(c.y - r).toBeLessThan(450 + r + 6);
  });
  it('double-tapping jump puts a felid into climbing mode (and not a burrower)', () => {
    for (const race of ['felid', 'burrower'] as const) {
      const p = newProfile(); p.races = ['burrower', 'felid']; p.race = race;
      const b = new Battle({ mode: 'arena', seed: 5, difficulty: 'easy', bots: 1 }, p);
      let t = 0;
      while (!(b.isPlayerTurn() && b.current()!.grounded) && t < 30) { b.update(PHYS.DT); t += PHYS.DT; }
      const c = b.current()!;
      b.jump(false);
      for (let i = 0; i < 12; i++) b.update(PHYS.DT);
      b.jump(false);
      expect(!!c.climb).toBe(race === 'felid');
    }
  });
  it('delver tunnels through terrain in battle', () => {
    const p = newProfile(); p.races = ['burrower', 'delver']; p.race = 'delver';
    const b = new Battle({ mode: 'boss', seed: 3, difficulty: 'easy', bossId: 'scientist' }, p);
    let t = 0;
    while (!b.isPlayerTurn() && t < 30) { b.update(PHYS.DT); t += PHYS.DT; }
    const c = b.current()!;
    expect(c.abilities).toContain('dig');
    // flat ground with a solid wall right in front of the hero
    const m = flat(b.width, 1000, 800);
    for (let y = 700; y < 800; y++) for (let x = 520; x < 600; x++) m.data[y * b.width + x] = 1;
    (b as unknown as { terrain: TerrainMask }).terrain = m;
    c.x = 500; c.y = 800; c.grounded = true; c.vx = 0; c.vy = 0;
    const x0 = c.x;
    for (let i = 0; i < 120 * 3; i++) { b.move(1, PHYS.DT); b.update(PHYS.DT); }
    expect(c.x).toBeGreaterThan(x0 + 60);
  });
});

describe('backflip', () => {
  it('goes further back than before and spins', () => {
    const m = flat();
    const c = createHero(newProfile()); c.x = 1000; c.y = 800; c.grounded = true; c.facing = 1;
    jump(c, true, 0);
    expect(c.spin).toBe(0);
    let air = 0;
    while (!c.grounded && air < 5) { stepCharacter(c, m, PHYS.DT, 2000); air += PHYS.DT; }
    expect(1000 - c.x).toBeGreaterThan(70); // old backflip travelled ~35px
  });
});

describe('achievements', () => {
  it('three tiers, each harder and paid once', () => {
    const p = newProfile();
    expect(achievementView(p, 'victor').ready).toBe(false);
    expect(claimAchievement(p, 'victor').ok).toBe(false);
    p.stats.wins = 5;
    const c0 = p.coins;
    expect(claimAchievement(p, 'victor').ok).toBe(true);
    expect(p.coins).toBeGreaterThan(c0);
    expect(claimAchievement(p, 'victor').ok).toBe(false); // silver needs 25
    p.stats.wins = 100;
    expect(claimAchievement(p, 'victor').ok).toBe(true);
    expect(claimAchievement(p, 'victor').ok).toBe(true);
    expect(achievementView(p, 'victor').done).toBe(true);
    expect(claimAchievement(p, 'victor').ok).toBe(false);
  });
});

describe('keybinds', () => {
  it('defaults: jump F, backflip R; rebinding a used key swaps', () => {
    expect(DEFAULT_KEYS.jump).toBe('KeyF');
    expect(DEFAULT_KEYS.backflip).toBe('KeyR');
    const k = rebind(DEFAULT_KEYS, 'jump', 'KeyR');
    expect(k.jump).toBe('KeyR');
    expect(k.backflip).toBe('KeyF');
    expect(sanitizeKeys({ jump: 'Escape', fire: 'KeyA' }).jump).toBe('KeyF');
    expect(new Set(Object.values(sanitizeKeys({ fire: 'KeyA' }))).size).toBe(Object.keys(DEFAULT_KEYS).length);
  });
});
