import { TerrainMask } from './mask';
import { makeNoise1D, makeNoise2D, makeRng } from '../math/rng';
import type { TerrainConfig } from '../data/types';
import { findGroundY } from './collision';

/** Build a terrain mask from a seeded layout. Deterministic for a given config. */
export function generateTerrain(cfg: TerrainConfig): TerrainMask {
  const { width: W, height: H, seed } = cfg;
  const m = new TerrainMask(W, H);
  const n1 = makeNoise1D(seed);
  const n1b = makeNoise1D(seed + 7);
  const n2 = makeNoise2D(seed + 13);
  const rng = makeRng(seed + 99);

  const heightAt = (x: number): number => {
    const u = x / W;
    let h: number;
    if (cfg.layout === 'canyon') {
      // high cliffs at both ends, valley in the middle
      const v = Math.pow(Math.abs(u - 0.5) * 2, 2.2);
      h = H * (0.78 - v * 0.42);
    } else if (cfg.layout === 'islands') {
      h = H * 0.98; // mostly water, islands added below
    } else {
      h = H * 0.6;
    }
    h += n1(x / 180) * 90 + n1b(x / 55) * 22;
    return h;
  };

  for (let x = 0; x < W; x++) {
    const top = heightAt(x);
    for (let y = Math.max(0, Math.floor(top)); y < H; y++) m.data[y * W + x] = 1;
  }

  // Floating islands / overhang blobs
  const blobs = cfg.layout === 'islands' ? 7 : 4;
  for (let i = 0; i < blobs; i++) {
    const cx = W * (0.08 + 0.84 * ((i + 0.5) / blobs)) + (rng() - 0.5) * 80;
    const cy = cfg.layout === 'islands' ? H * (0.45 + rng() * 0.22) : H * (0.3 + rng() * 0.15);
    const rx = 110 + rng() * 90, ry = 45 + rng() * 35;
    m.applyShape(cx, cy, rx + 40, (dx, dy) => {
      const base = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) * (dy < 0 ? 2.2 : 1);
      return base + n2((cx + dx) / 40, (cy + dy) / 40) * 0.35 < 1;
    }, 1);
  }

  // Caves: carve noise pockets in the lower ground
  for (let y = Math.floor(H * 0.55); y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const v = n2(x / 70, y / 45);
      if (v > 0.55) m.data[y * W + x] = 0;
    }
  }
  m.revision++;
  return m;
}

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
