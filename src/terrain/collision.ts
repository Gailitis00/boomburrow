import type { TerrainMask } from './mask';
import { normalize, type Vec } from '../math/vec';

/**
 * Scan downward from `fromY` and return the y of the first solid pixel whose
 * pixel above is air (a walkable surface), or null if none before maxY.
 */
export function findGroundY(t: TerrainMask, x: number, fromY: number, maxY = t.height): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(fromY)) return null;
  let y = Math.max(0, Math.floor(fromY));
  // if we start inside rock, climb out first (max 40px) so we report the surface
  if (t.isSolid(x, y)) {
    let up = 0;
    while (up < 40 && t.isSolid(x, y - 1)) { y--; up++; }
    if (up >= 40) return null;
    return y;
  }
  for (; y < maxY; y++) if (t.isSolid(x, y)) return y;
  return null;
}

/** Surface normal by sampling solid pixels in a ring and pointing away from their centroid. */
export function getSurfaceNormal(t: TerrainMask, x: number, y: number, r = 6): Vec {
  let sx = 0, sy = 0;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      if (t.isSolid(x + dx, y + dy)) { sx -= dx; sy -= dy; }
    }
  }
  return normalize(sx, sy, { x: 0, y: -1 });
}

/** True if a circle (character body) overlaps terrain. Samples the perimeter + centre. */
export function circleHitsTerrain(t: TerrainMask, cx: number, cy: number, r: number): boolean {
  if (t.isSolid(cx, cy)) return true;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (t.isSolid(cx + Math.cos(a) * r, cy + Math.sin(a) * r)) return true;
  }
  return false;
}

/** Line of sight between two points (no solid pixels on the segment). */
export function lineOfSight(t: TerrainMask, x0: number, y0: number, x1: number, y1: number, step = 3): boolean {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.ceil(len / step));
  for (let i = 1; i < n; i++) {
    const k = i / n;
    if (t.isSolid(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k)) return false;
  }
  return true;
}
