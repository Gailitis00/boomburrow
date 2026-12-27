/** The Arena room: the map on the table, the boss poster's texts, and what fights pay. */
import { describe, expect, it } from 'vitest';
import { BOSS_NODES, BOSSES, BOSSES_PER_PAGE } from '../src/data/bosses';
import { getItem } from '../src/data/items';
import { newProfile } from '../src/rpg/profile';
import { mapPoint, nodeUnlocked } from '../src/ui/bossMap';
import { inkPixels, MAP_INK } from '../src/render/inkPortrait';
import { trophyTime } from '../src/ui/arenaParts';
import { repeatReward } from '../src/rpg/rewards';

describe('treasure map on the war table', () => {
  it('puts the near edge at full size and the far edge smaller', () => {
    expect(mapPoint(0, 1)).toEqual({ x: 59, y: 642, s: 1 });
    const far = mapPoint(1, 0);
    expect(far.s).toBeCloseTo(0.86); expect(far.y).toBeCloseTo(184); expect(far.x).toBeLessThan(831);
  });
  it('keeps every boss on the paper and off its neighbours', () => {
    for (let s = 0; s < BOSS_NODES.length; s += BOSSES_PER_PAGE) {
      const at = BOSS_NODES.slice(s, s + BOSSES_PER_PAGE).map((n) => mapPoint(n.x, n.y));
      at.forEach((a, i) => {
        expect(a.x).toBeGreaterThan(110); expect(a.x).toBeLessThan(780); expect(a.y).toBeGreaterThan(240); expect(a.y).toBeLessThan(590);
        for (const b of at.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(130);
      });
    }
  });
  it('unlocks a boss after the one before it, at the right level', () => {
    const p = newProfile(), moss = BOSS_NODES[1];
    p.level = 5;
    expect(nodeUnlocked(p, moss)).toBe(false);
    p.progress[BOSS_NODES[0].id] = 1;
    expect(nodeUnlocked(p, moss)).toBe(true);
    p.level = 1;
    expect(nodeUnlocked(p, moss)).toBe(false);
  });
});

describe('wanted poster', () => {
  it('counts down the time left on a trophy mask', () => {
    const p = newProfile(), now = 1_000_000;
    expect(trophyTime(p, 'mask_moss', now)).toBe('Worn for 24 hours after victory');
    p.inventory.mask_moss = { itemId: 'mask_moss', expiresAt: now + (23 * 60 + 30) * 60_000 };
    expect(trophyTime(p, 'mask_moss', now)).toBe('Owned: 23h 30m left');
    expect(trophyTime(p, 'mask_moss', now + 48 * 3600_000)).toBe('Worn for 24 hours after victory');
  });
  it('a boss beaten again the same day pays a quarter', () => {
    const r = repeatReward(BOSS_NODES[1].reward);
    expect(repeatReward(BOSS_NODES[14].reward)).toEqual({ coins: 183, xp: 120, gems: 1, materials: {} });
    expect([r.coins, r.xp, r.gems]).toEqual([80, 53, 0]);
  });
  it('has a trophy and weapons with names for every boss', () => {
    for (const b of Object.values(BOSSES)) { expect(getItem(b.maskId)?.name).toBeTruthy(); for (const w of b.weapons) expect(getItem(w)?.name).toBeTruthy(); }
  });
});

describe('ink sketches on the map', () => {
  it('draws an ink outline, keeps the colours inside, and leaves the outside clear', () => {
    const W = 60, px = new Uint8ClampedArray(W * W * 4);
    for (let y = 12; y < 48; y++) for (let x = 12; x < 48; x++) px.set([90, 160, 80, 255], (y * W + x) * 4);
    const out = inkPixels(px, W, W), seen = new Set<string>();
    for (let i = 0; i < out.length; i += 4) seen.add(out[i + 3] ? [...out.slice(i, i + 3)].join() : 'clear');
    expect(seen.has(MAP_INK.join()) && seen.has('clear')).toBe(true);
    const [r, g, b] = out.slice((30 * W + 30) * 4);
    expect(g).toBeGreaterThan(r); expect(g).toBeGreaterThan(b);
  });
});
