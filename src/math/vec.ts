export interface Vec { x: number; y: number }

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const dist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(bx - ax, by - ay);
export const isFiniteNum = (v: number): boolean => typeof v === 'number' && Number.isFinite(v);

/** Normalise a vector, returning a fallback for zero/invalid length (edge-case guard). */
export function normalize(x: number, y: number, fallback: Vec = { x: 0, y: -1 }): Vec {
  const l = Math.hypot(x, y);
  if (!isFiniteNum(l) || l < 1e-9) return { ...fallback };
  return { x: x / l, y: y / l };
}

export const deg = (d: number): number => (d * Math.PI) / 180;
