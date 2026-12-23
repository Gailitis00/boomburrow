import { describe, expect, it } from 'vitest';
import { hoursLeft, PER_PAGE, spot } from '../src/ui/wardrobe';

describe('wardrobe shelves', () => {
  const page = Array.from({ length: PER_PAGE }, (_, i) => i);
  it('hold 3 x 3 items, and the right cabinet mirrors the left', () => {
    expect(PER_PAGE).toBe(9);
    for (const row of [0, 3, 6]) for (const c of [0, 1, 2]) {
      const l = spot('mask', row + c), r = spot('artifact', row + 2 - c);
      expect(r.x).toBe(1280 - l.x); expect(r.y).toBe(l.y); expect(r.s).toBe(l.s);
    }
  });
  it('get smaller toward the middle of the room, and items do not overlap', () => {
    for (const side of ['mask', 'artifact'] as const) for (const i of page) {
      const a = spot(side, i);
      if (i % 3 < 2) {
        const b = spot(side, i + 1);
        expect(Math.sign(b.s - a.s)).toBe(side === 'mask' ? -1 : 1);
        expect(b.x - a.x).toBeGreaterThan(90 * Math.max(a.s, b.s));
      }
      if (i < 6) expect(spot(side, i + 3).y - a.y).toBeGreaterThan(114 * a.s);
    }
  });
  it('show the hours left on a borrowed mask', () => {
    const h = 3600_000;
    expect(hoursLeft(24 * h, 0)).toBe('24h');
    expect(hoursLeft(23.2 * h, 0)).toBe('24h');
    expect(hoursLeft(5 * h, 0)).toBe('5h');
    expect(hoursLeft(0.1 * h, 0)).toBe('1h');
    expect(hoursLeft(-h, 0)).toBe('1h');
  });
});
