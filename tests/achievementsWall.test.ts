import { describe, expect, it } from 'vitest';
import { HANG } from '../src/ui/achievements';

/** Sizes from src/achievements.css. */
const W = 604, H = 102, GAP_X = 20, GAP_Y = 18;

/** Lowest / highest point of a tilted plank at `dx` from its centre. */
const edge = (p: { tilt: number; y: number }, dx: number, side: -1 | 1) => {
  const t = (p.tilt * Math.PI) / 180;
  return p.y + dx * Math.tan(t) + (side * H) / 2 / Math.cos(t);
};

describe('achievement planks', () => {
  it('are tilted by hand, at most 2 degrees', () => {
    for (const p of HANG.flat()) { expect(Math.abs(p.tilt)).toBeGreaterThan(0); expect(Math.abs(p.tilt)).toBeLessThanOrEqual(2); }
  });
  it('never touch the plank below, also when the pattern repeats', () => {
    for (const col of HANG) col.forEach((p, i) => {
      const next = col[(i + 1) % col.length];
      for (const dx of [-W / 2 - 10, W / 2 + 10]) expect(H + GAP_Y + edge(next, dx, -1) - edge(p, dx, 1)).toBeGreaterThan(2);
    });
  });
  it('never touch the plank beside them', () => {
    const reach = (p: { tilt: number }) => (W / 2) * Math.cos((p.tilt * Math.PI) / 180) + (H / 2) * Math.abs(Math.sin((p.tilt * Math.PI) / 180));
    HANG[0].forEach((l, i) => { const r = HANG[1][i]; expect(W + GAP_X + r.x - l.x - reach(l) - reach(r)).toBeGreaterThan(2); });
  });
});
