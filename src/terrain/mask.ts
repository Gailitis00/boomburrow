/** What a pixel of ground is made of. Hard ground (metal, old stone) stops everything and can't be carved. */
export const AIR = 0, GROUND = 1, HARD = 2;

/**
 * Authoritative destructible terrain: a 1-byte-per-pixel solid mask.
 * Rendering lives in render/terrainView.ts; this file has no DOM dependency
 * so collision is deterministic and unit-testable.
 */
export class TerrainMask {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
  /** bumped on every modification so views/caches can refresh */
  revision = 0;

  constructor(width: number, height: number, data?: Uint8Array) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.data = data ?? new Uint8Array(this.width * this.height);
  }

  /** Out-of-bounds is air (sides/top) so things can fly off-map; water handles the bottom. */
  isSolid(x: number, y: number): boolean {
    const ix = x | 0, iy = y | 0;
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height || x !== x || y !== y) return false;
    return this.data[iy * this.width + ix] !== AIR;
  }

  /** Ground that can't be destroyed. */
  isHard(x: number, y: number): boolean {
    const ix = x | 0, iy = y | 0;
    return ix >= 0 && iy >= 0 && ix < this.width && iy < this.height && this.data[iy * this.width + ix] === HARD;
  }

  /** Lay a packed picture mask (see scripts/vite-map-mask.ts) over the ground. */
  unpack(runs: string, kind: 1 | 2): void {
    let i = 0, on = false;
    for (const r of runs.split(' ')) { const n = parseInt(r, 36); if (on) this.data.fill(kind, i, i + n); i += n; on = !on; }
    if (i !== this.data.length) throw new Error(`map picture has ${i} pixels, expected ${this.data.length}`);
    this.revision++;
  }

  set(x: number, y: number, v: 0 | 1): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.data[y * this.width + x] = v;
  }

  /** Remove a circle. Returns number of pixels removed (useful for debris amount). */
  carveCircle(cx: number, cy: number, r: number): number {
    return this.fillCircle(cx, cy, r, 0);
  }

  addCircle(cx: number, cy: number, r: number): number {
    return this.fillCircle(cx, cy, r, 1);
  }

  /** Carve or add an arbitrary shape described by an inside(dx,dy) test within a bounding radius. */
  applyShape(cx: number, cy: number, bound: number, inside: (dx: number, dy: number) => boolean, v: 0 | 1): number {
    if (!(bound > 0) || !Number.isFinite(cx) || !Number.isFinite(cy)) return 0;
    const x0 = Math.max(0, Math.floor(cx - bound)), x1 = Math.min(this.width - 1, Math.ceil(cx + bound));
    const y0 = Math.max(0, Math.floor(cy - bound)), y1 = Math.min(this.height - 1, Math.ceil(cy + bound));
    let changed = 0;
    for (let y = y0; y <= y1; y++) {
      const row = y * this.width;
      for (let x = x0; x <= x1; x++) {
        const was = this.data[row + x];
        if (was !== HARD && (was === AIR) === (v === GROUND) && inside(x - cx, y - cy)) {
          this.data[row + x] = v;
          changed++;
        }
      }
    }
    if (changed) this.revision++;
    return changed;
  }

  private fillCircle(cx: number, cy: number, r: number, v: 0 | 1): number {
    const r2 = r * r;
    return this.applyShape(cx, cy, r, (dx, dy) => dx * dx + dy * dy <= r2, v);
  }
}
