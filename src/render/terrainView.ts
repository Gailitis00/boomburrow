/**
 * Visual terrain layer. The TerrainMask stays authoritative for collision; this paints it
 * once into an offscreen canvas as weathered masonry/rock with a thick moss-and-grass mat,
 * depth shading and edge outlines, then decorates it with trees, bushes, tufts and hanging
 * vines. Explosions edit it incrementally: destination-out for the crater, source-atop for a
 * dark rim and scorch on the newly exposed edge.
 */
import type { TerrainMask } from '../terrain/mask';
import type { TerrainTheme } from '../data/types';
import type { TerrainEvent } from '../game/battle';
import { calmInside } from './layerStyle';
import { makeNoise2D, makeRng } from '../math/rng';
import { findGroundY } from '../terrain/collision';

type RGB = [number, number, number];
const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

/** Per-theme masonry style */
const STYLE: Record<string, { bw: number; bh: number; mortar: number; rivets?: boolean; irregular?: boolean; moss: number }> = {
  meadow: { bw: 46, bh: 26, mortar: 2, moss: 0.55 },
  lab: { bw: 64, bh: 34, mortar: 2, rivets: true, moss: 0.2 },
  swamp: { bw: 38, bh: 24, mortar: 2, irregular: true, moss: 0.8 },
  forge: { bw: 58, bh: 30, mortar: 3, rivets: true, moss: 0.05 },
  dusk: { bw: 44, bh: 30, mortar: 2, irregular: true, moss: 0.3 },
};

export class TerrainView {
  readonly canvas: HTMLCanvasElement;
  /** dark rock silhouette of the ORIGINAL terrain, drawn behind it so caves and deep craters read as rock */
  readonly backdrop: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(private mask: TerrainMask, private theme: TerrainTheme, private seed: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = mask.width;
    this.canvas.height = mask.height;
    this.ctx = this.canvas.getContext('2d')!;
    this.paint();
    calmInside(this.ctx, mask.width, mask.height, (x, y) => mask.isSolid(x, y));
    this.backdrop = this.makeBackdrop();
    this.decorate();
  }

  private paint(): void {
    const { width: W, height: H, data } = this.mask;
    const img = this.ctx.createImageData(W, H);
    const px = img.data;
    const n2 = makeNoise2D(this.seed + 5);
    const st = STYLE[this.theme.id] ?? STYLE.meadow;
    const light = hex(this.theme.dirt[0]), dark = hex(this.theme.dirt[1]);
    const stone = hex(this.theme.stone), rim = hex(this.theme.rim);
    const grass = hex(this.theme.grass);
    const grassDeep = mul(grass, 0.55), grassLit = mix(grass, [255, 255, 220], 0.25);
    const mortar = mul(dark, 0.55);
    const hash = (a: number, b: number) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

    // depth below the surface, per column (for grass mat and shading)
    for (let x = 0; x < W; x++) {
      let depth = 0;
      for (let y = 0; y < H; y++) {
        const i = y * W + x;
        if (!data[i]) { depth = 0; continue; }
        depth++;
        const o = i * 4;
        // masonry coordinates
        const row = Math.floor(y / st.bh);
        const off = (row % 2) * (st.bw / 2) + (st.irregular ? hash(row, 7) * st.bw : 0);
        const bx = Math.floor((x + off) / st.bw);
        const lx = (x + off) - bx * st.bw, ly = y - row * st.bh;
        const id = hash(bx, row);
        const w1 = n2(x / 90, y / 90), w2 = n2(x / 13 + 50, y / 13);
        let c: RGB = mix(light, dark, Math.min(1, Math.max(0, 0.35 + id * 0.35 + w1 * 0.3)));
        if (id > 0.82) c = mix(c, stone, 0.45);
        // bevel: lit top-left, shadowed bottom-right, mortar gaps
        if (lx < st.mortar || ly < st.mortar) c = mortar;
        else if (ly < st.mortar + 2 || lx < st.mortar + 2) c = mix(c, [255, 240, 210], 0.16);
        else if (ly > st.bh - 4 || lx > st.bw - 4) c = mul(c, 0.78);
        if (st.rivets && ((lx > 4 && lx < 8) || (lx > st.bw - 8 && lx < st.bw - 4)) && ly > 4 && ly < 8) c = mix(stone, [255, 255, 255], 0.3);
        // weathering speckle + cracks
        c = mul(c, 0.92 + w2 * 0.12);
        if (Math.abs(n2(x / 24 + 200, y / 24)) < 0.012) c = mortar;
        // moss creeping down from the surface
        const mossAmt = st.moss * Math.max(0, 1 - depth / 70) * (0.5 + n2(x / 30 + 9, y / 30) * 0.8);
        if (mossAmt > 0.25) c = mix(c, grassDeep, Math.min(0.75, mossAmt));
        // grass mat on exposed tops with ragged lower edge
        const matDepth = 9 + n2(x / 7, 3) * 5;
        if (depth <= matDepth) {
          const t = depth / matDepth;
          c = t < 0.25 ? grassLit : mix(grass, grassDeep, t);
          if (depth > matDepth - 2) c = mul(grassDeep, 0.8);
        }
        // depth shading (light from above)
        const shade = 1 - Math.min(depth, 160) / 160 * 0.38;
        c = mul(c, shade);
        // outline on every edge (overhang undersides get a thicker dark lip)
        const below = y + 1 < H && !data[i + W];
        const below2 = y + 2 < H && !data[i + 2 * W];
        const side = (x > 0 && !data[i - 1]) || (x + 1 < W && !data[i + 1]);
        if (below || side) c = rim;
        else if (below2) c = mix(c, rim, 0.6);
        px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
      }
    }
    this.ctx.putImageData(img, 0, 0);
  }

  private makeBackdrop(): HTMLCanvasElement {
    const { width: W, height: H } = this.mask;
    const bd = document.createElement('canvas');
    bd.width = W; bd.height = H;
    const b = bd.getContext('2d')!;
    b.drawImage(this.canvas, 0, 0);
    b.globalCompositeOperation = 'source-atop';
    b.fillStyle = 'rgba(18,12,22,0.68)';
    b.fillRect(0, 0, W, H);
    // shallow craters near the surface should show sky, deep ones rock
    b.globalCompositeOperation = 'destination-out';
    for (let x = 0; x < W; x += 2) {
      const y = findGroundY(this.mask, x, 0);
      if (y === null) continue;
      const gr = b.createLinearGradient(0, y, 0, y + 70);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = gr;
      b.fillRect(x, y, 2, 70);
    }
    return bd;
  }

  /** Trees, bushes, grass blades and hanging vines, all painted into the terrain canvas. */
  private decorate(): void {
    const g = this.ctx;
    const { width: W, height: H, data } = this.mask;
    const rng = makeRng(this.seed + 77);
    const grass = this.theme.grass;
    const leafA = this.theme.id === 'dusk' ? '#5a3a8a' : this.theme.id === 'forge' ? '#8a5a2a' : this.theme.id === 'lab' ? '#4a8a5a' : '#2f5a26';
    const leafB = this.theme.id === 'dusk' ? '#8a5ac8' : this.theme.id === 'forge' ? '#c8843a' : this.theme.id === 'lab' ? '#7ac88a' : '#56883a';
    const bark = this.theme.id === 'dusk' ? '#2a2038' : '#5a3a22';

    // grass blades along every exposed top
    g.lineCap = 'round';
    for (let x = 0; x < W; x += 2) {
      for (let y = 1; y < H - 1; y++) {
        const i = y * W + x;
        if (!data[i] || data[i - W]) continue;
        if (rng() < 0.55) {
          const h = 3 + rng() * 7;
          const lean = (rng() - 0.5) * 5;
          g.strokeStyle = rng() < 0.5 ? grass : leafA;
          g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(x, y + 2); g.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h); g.stroke();
        }
        // hanging vines under overhang lips are handled below
      }
    }

    // hanging vines from overhang undersides
    for (let x = 0; x < W; x += 3) {
      for (let y = 1; y < H - 40; y++) {
        const i = y * W + x;
        if (!data[i] || data[i + W] || rng() > 0.05) continue;
        const len = 12 + rng() * 50;
        g.strokeStyle = leafA; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(x, y);
        const sway = (rng() - 0.5) * 12;
        g.bezierCurveTo(x + sway, y + len * 0.3, x - sway, y + len * 0.7, x + sway * 0.5, y + len);
        g.stroke();
        g.fillStyle = leafB;
        for (let k = 0.2; k < 1; k += 0.18) {
          const ly = y + len * k, lx = x + Math.sin(k * 9) * sway * 0.5;
          g.beginPath(); g.ellipse(lx + 2, ly, 3, 1.6, 0.6, 0, Math.PI * 2); g.fill();
        }
      }
    }

    // trees and bushes on wide, flat-ish tops
    const tops: { x: number; y: number }[] = [];
    for (let x = 30; x < W - 30; x += 6) {
      const y = findGroundY(this.mask, x, 0);
      if (y === null || y > H - 120) continue;
      const yl = findGroundY(this.mask, x - 14, 0), yr = findGroundY(this.mask, x + 14, 0);
      if (yl === null || yr === null || Math.abs(yl - y) > 8 || Math.abs(yr - y) > 8) continue;
      tops.push({ x, y });
    }
    const used: number[] = [];
    for (const t of tops) {
      if (used.some((u) => Math.abs(u - t.x) < 140)) continue;
      const r = rng();
      if (r < 0.22) { this.tree(g, t.x, t.y + 3, 0.8 + rng() * 0.6, bark, leafA, leafB, rng); used.push(t.x); }
      else if (r < 0.5) { this.bush(g, t.x, t.y + 3, 0.7 + rng() * 0.6, leafA, leafB, rng); used.push(t.x - 80); }
      else if (r < 0.6) { this.rock(g, t.x, t.y + 3, 0.6 + rng() * 0.6); }
    }
  }

  private tree(g: CanvasRenderingContext2D, x: number, y: number, s: number, bark: string, leafA: string, leafB: string, rng: () => number): void {
    const h = 110 * s;
    // trunk with roots, gently curved
    const tg = g.createLinearGradient(x - 10 * s, 0, x + 10 * s, 0);
    tg.addColorStop(0, bark); tg.addColorStop(0.5, '#8a6040'); tg.addColorStop(1, bark);
    g.fillStyle = tg;
    g.beginPath();
    g.moveTo(x - 16 * s, y + 4);
    g.quadraticCurveTo(x - 7 * s, y - h * 0.2, x - 5 * s, y - h * 0.75);
    g.lineTo(x + 5 * s, y - h * 0.75);
    g.quadraticCurveTo(x + 7 * s, y - h * 0.2, x + 18 * s, y + 4);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,18,10,0.6)'; g.lineWidth = 1.2; g.stroke();
    // branches
    g.strokeStyle = bark; g.lineWidth = 5 * s;
    g.beginPath(); g.moveTo(x, y - h * 0.55); g.quadraticCurveTo(x - 25 * s, y - h * 0.7, x - 38 * s, y - h * 0.82); g.stroke();
    g.beginPath(); g.moveTo(x, y - h * 0.62); g.quadraticCurveTo(x + 22 * s, y - h * 0.75, x + 36 * s, y - h * 0.9); g.stroke();
    // foliage clumps: dark back layer, lit front layer
    const clumps = [[-38, -0.86, 30], [36, -0.92, 30], [0, -1.0, 40], [-16, -0.82, 28], [18, -0.8, 26]];
    for (const [layer, col] of [[0, leafA], [1, leafB]] as const) {
      g.fillStyle = col as string;
      for (const [cx, cy, r] of clumps) {
        const rr = r * s * (layer ? 0.78 : 1);
        const ox = layer ? -rr * 0.15 : 0, oy = layer ? -rr * 0.2 : 0;
        g.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2;
          const rad = rr * (0.8 + rng() * 0.3);
          g.ellipse(x + cx * s + ox + Math.cos(a) * rr * 0.45, y + cy * h + oy + Math.sin(a) * rr * 0.35, rad * 0.55, rad * 0.45, 0, 0, Math.PI * 2);
        }
        g.fill();
      }
    }
  }

  private bush(g: CanvasRenderingContext2D, x: number, y: number, s: number, leafA: string, leafB: string, rng: () => number): void {
    for (const [col, k] of [[leafA, 1], [leafB, 0.7]] as const) {
      g.fillStyle = col;
      g.beginPath();
      for (let i = 0; i < 5; i++) g.ellipse(x + (i - 2) * 9 * s, y - (10 + rng() * 6) * s * k, 13 * s * k, 11 * s * k, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  private rock(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    const gr = g.createLinearGradient(0, y - 20 * s, 0, y);
    gr.addColorStop(0, this.theme.stone); gr.addColorStop(1, this.theme.rim);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - 18 * s, y + 2); g.lineTo(x - 14 * s, y - 12 * s); g.lineTo(x - 2 * s, y - 20 * s); g.lineTo(x + 12 * s, y - 14 * s); g.lineTo(x + 18 * s, y + 2);
    g.closePath(); g.fill();
  }

  apply(ev: TerrainEvent): void {
    const c = this.ctx;
    if (ev.type === 'carve') {
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.arc(ev.x, ev.y, ev.r, 0, Math.PI * 2);
      c.fill();
      // newly exposed edge: dark rim + soft scorch, only on remaining pixels
      c.globalCompositeOperation = 'source-atop';
      c.strokeStyle = this.theme.rim;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(ev.x, ev.y, ev.r + 1.5, 0, Math.PI * 2);
      c.stroke();
      const g = c.createRadialGradient(ev.x, ev.y, ev.r, ev.x, ev.y, ev.r * 1.6);
      g.addColorStop(0, 'rgba(20,12,8,0.55)');
      g.addColorStop(1, 'rgba(20,12,8,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(ev.x, ev.y, ev.r * 1.6, 0, Math.PI * 2);
      c.fill();
      c.restore();
    } else {
      const inner = ev.inner ?? 0;
      c.save();
      c.beginPath();
      c.arc(ev.x, ev.y, ev.r, 0, Math.PI * 2);
      c.arc(ev.x, ev.y, inner, 0, Math.PI * 2, true);
      c.clip('evenodd');
      c.beginPath();
      if (ev.half === 'bottom') c.rect(ev.x - ev.r, ev.y - ev.r * 0.15, ev.r * 2, ev.r * 1.2);
      else c.rect(ev.x - ev.r, ev.y - ev.r, ev.r * 2, ev.r + 13);
      c.clip();
      const gr = c.createLinearGradient(0, ev.y - ev.r, 0, ev.y + 13);
      gr.addColorStop(0, this.theme.stone); gr.addColorStop(1, this.theme.dirt[1]);
      c.fillStyle = gr;
      c.fillRect(ev.x - ev.r, ev.y - ev.r, ev.r * 2, ev.r * 2);
      c.strokeStyle = this.theme.rim;
      c.lineWidth = 2;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 7) {
        c.beginPath();
        c.moveTo(ev.x + Math.cos(a) * inner, ev.y + Math.sin(a) * inner);
        c.lineTo(ev.x + Math.cos(a) * ev.r, ev.y + Math.sin(a) * ev.r);
        c.stroke();
      }
      c.restore();
    }
  }
}
