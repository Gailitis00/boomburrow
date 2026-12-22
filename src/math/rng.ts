/** Small deterministic PRNG (mulberry32). Pure apart from its own closure state. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng: () => number, min: number, max: number): number {
  return min + (max - min) * rng();
}

/** 1D value noise with smooth interpolation, deterministic for a seed. */
export function makeNoise1D(seed: number, period = 256): (x: number) => number {
  const rng = makeRng(seed);
  const table = Array.from({ length: period }, () => rng() * 2 - 1);
  return (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = table[((i % period) + period) % period];
    const b = table[(((i + 1) % period) + period) % period];
    const t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  };
}

/** 2D value noise in [-1,1]. */
export function makeNoise2D(seed: number): (x: number, y: number) => number {
  const rng = makeRng(seed);
  const P = 256;
  const table = Array.from({ length: P * P }, () => rng() * 2 - 1);
  const at = (i: number, j: number) => table[(((j % P) + P) % P) * P + (((i % P) + P) % P)];
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y);
    const fx = x - i, fy = y - j;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
