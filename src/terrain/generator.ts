import { TerrainMask } from './mask';
import { makeRng } from '../math/rng';
import { findGroundY } from './collision';

/**
 * Pick `count` spawn points spread across [x0, x1], on solid ground above water
 * with headroom. Searches the whole map if the range has no valid ground.
 */
export function pickSpawns(m: TerrainMask, waterLevel: number, x0: number, x1: number, count: number, seed: number): { x: number; y: number }[] {
  const rng = makeRng(seed);
  const valid = (lo: number, hi: number) => {
    const c: { x: number; y: number }[] = [];
    for (let x = Math.max(20, Math.floor(lo)); x < Math.min(m.width - 20, hi); x += 6) {
      const y = findGroundY(m, x, 0);
      if (y === null || y > waterLevel - 40) continue;
      let clear = true;
      for (let k = 2; k < 44 && clear; k += 3) if (m.isSolid(x, y - k)) clear = false;
      // reasonably flat footing
      if (clear && m.isSolid(x - 6, y + 6) && m.isSolid(x + 6, y + 6)) c.push({ x, y });
    }
    return c;
  };
  let cands = valid(x0, x1);
  if (!cands.length) cands = valid(0, m.width);
  if (!cands.length) return Array.from({ length: count }, (_, i) => ({ x: x0 + ((x1 - x0) * (i + 0.5)) / count, y: 0 }));
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    const ideal = x0 + ((x1 - x0) * (i + 0.2 + rng() * 0.6)) / count;
    const pick = cands.filter((c) => !out.some((o) => Math.abs(o.x - c.x) < 60)).sort((a, b) => Math.abs(a.x - ideal) - Math.abs(b.x - ideal))[0] ?? cands[0];
    out.push(pick);
  }
  return out;
}
