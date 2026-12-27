/**
 * The ground of a hand-made map. The picture comes from the map's SVG; its edge (dark outline, and the snow, grass or
 * stone strip on top) is worked out from the collision mask, so it is redrawn the same way around every crater.
 */
import { AIR, HARD, type TerrainMask } from '../terrain/mask';
import type { TerrainEvent } from '../game/battle';
import type { TerrainTheme } from '../data/types';
import { layerUrl, type CapStyle, type GameMap, type LayerName } from '../maps';

type RGB = [number, number, number];
const INK: RGB = [42, 26, 46];
/** outline width, and the largest distance from the edge that anything is drawn at (world px) */
const LINE = 4, REACH = 8, CAP_REACH = 34, TILE = 200;
/** strip on top of the ground: thickness, height of the drips or tufts, their width, light and dark colour, closing line */
const CAPS: Record<Exclude<CapStyle, 'none'>, { t: number; wave: number; len: number; light: RGB; dark: RGB; line: number }> = {
  snow: { t: 12, wave: 7, len: 30, light: [255, 255, 255], dark: [188, 212, 246], line: 2.4 },
  grass: { t: 10, wave: 8, len: 17, light: [156, 214, 92], dark: [82, 158, 72], line: 2.4 },
  sand: { t: 13, wave: 5, len: 44, light: [255, 226, 150], dark: [236, 184, 104], line: 2.4 },
  stone: { t: 5, wave: 0, len: 1, light: [226, 233, 250], dark: [226, 233, 250], line: 1.6 },
};
const THEME_CAP: Record<string, CapStyle> = { snow: 'snow', ice: 'snow', castle: 'grass', sky: 'grass', beach: 'sand', pass: 'grass', jungle: 'grass', skull: 'grass' };

const images = new Map<string, Promise<HTMLImageElement | null>>();
/** Load one of a map's pictures (each is loaded once). */
export function layerImage(id: string, layer: LayerName): Promise<HTMLImageElement | null> {
  const url = layerUrl(id, layer);
  if (!url) return Promise.resolve(null);
  let p = images.get(url);
  if (!p) {
    p = new Promise((done) => { const im = new Image(); im.onload = () => done(im); im.onerror = () => { images.delete(url); done(null); }; im.src = url; });
    images.set(url, p);
  }
  return p;
}
export const preloadMap = (id: string): Promise<unknown> => Promise.all((['sky', 'far', 'near', 'back', 'terrain', 'solid', 'decor'] as const).map((l) => layerImage(id, l)));

const canvasOf = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  return [c, c.getContext('2d')!];
};

export class MapGround {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  /** canvas pixels per world pixel: sharp when zoomed in, lighter on phones */
  private readonly s: number;
  private decor: HTMLCanvasElement | null = null;
  /** masts, trunks and cave walls behind the ground. On the giant object maps explosions tear holes in it too, so nothing survives them */
  private back: HTMLImageElement | HTMLCanvasElement | null = null;
  private readonly ink: RGB;
  private goneItems = new Set<number>();
  ready = false;

  constructor(private mask: TerrainMask, private theme: TerrainTheme, private map: GameMap) {
    this.s = matchMedia('(pointer: coarse)').matches ? 1.5 : 2;
    const n = map.ink ? parseInt(map.ink.slice(1), 16) : -1;
    this.ink = n < 0 ? INK : [n >> 16, (n >> 8) & 255, n & 255];
    [this.canvas, this.ctx] = canvasOf(mask.width * this.s, mask.height * this.s);
    void this.load();
  }

  private async load(): Promise<void> {
    const id = this.map.id;
    const [art, hard, decor, back] = await Promise.all([layerImage(id, 'terrain'), layerImage(id, 'solid'), layerImage(id, 'decor'), layerImage(id, 'back')]);
    const { width: W, height: H } = this.mask, c = this.ctx;
    c.scale(this.s, this.s);
    if (art) c.drawImage(art, 0, 0, W, H); else { c.fillStyle = this.theme.dirt[0]; c.fillRect(0, 0, W, H); }
    if (hard) c.drawImage(hard, 0, 0, W, H);
    for (let y = 0; y < H; y += TILE) for (let x = 0; x < W; x += TILE) this.edges(x, y, Math.min(W, x + TILE), Math.min(H, y + TILE));
    this.back = back;
    if (back && this.map.ink) {
      const k = 1.5, [bc, bg] = canvasOf(W * k, H * k);
      bg.scale(k, k); bg.drawImage(back, 0, 0, W, H);
      this.back = bc;
    }
    if (decor) {
      const d = this.map.decor, k = 1.5;
      const [dc, dg] = canvasOf(W * k, d.h * k);
      dg.scale(k, k); dg.drawImage(decor, 0, 0, W, d.h);
      this.decor = dc;
      this.checkDecor();
    }
    this.ready = true;
  }

  draw(g: CanvasRenderingContext2D): void {
    if (!this.ready) return;
    const { width: W, height: H } = this.mask;
    if (this.back) g.drawImage(this.back, 0, 0, W, H);
    g.drawImage(this.canvas, 0, 0, W, H);
    if (!this.map.decor.front) this.drawDecor(g);
  }

  /** Grass, shells and the like that stand in front of the characters (maps with decor.front). */
  drawFront(g: CanvasRenderingContext2D): void { if (this.ready && this.map.decor.front) this.drawDecor(g); }

  private drawDecor(g: CanvasRenderingContext2D): void {
    if (this.decor) g.drawImage(this.decor, 0, this.map.decor.y, this.mask.width, this.map.decor.h);
  }

  apply(ev: TerrainEvent): void {
    if (!this.ready) return; // the first paint reads the mask as it is by then
    const c = this.ctx, r = ev.r;
    if (ev.type === 'carve') {
      const g = c.createRadialGradient(ev.x, ev.y, r, ev.x, ev.y, r * 1.35);
      g.addColorStop(0, 'rgba(42,26,46,0.42)'); g.addColorStop(1, 'rgba(42,26,46,0)');
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = g;
      c.beginPath(); c.arc(ev.x, ev.y, r * 1.35, 0, Math.PI * 2); c.arc(ev.x, ev.y, r, 0, Math.PI * 2, true); c.fill();
      c.restore();
      this.erase(this.decor, ev.x, ev.y - this.map.decor.y, r);
      if (this.back instanceof HTMLCanvasElement) {
        this.erase(this.back, ev.x, ev.y, r);
        const b = this.back.getContext('2d')!;
        b.save(); b.globalCompositeOperation = 'source-atop'; b.strokeStyle = `rgb(${this.ink})`; b.lineWidth = LINE * 2;
        b.beginPath(); b.arc(ev.x, ev.y, r, 0, Math.PI * 2); b.stroke(); b.restore();
      }
    } else this.fillAdded(ev);
    const m = Math.ceil(r + REACH);
    this.edges(Math.floor(ev.x - m), Math.floor(ev.y - m), Math.ceil(ev.x + m), Math.ceil(ev.y + m + CAP_REACH));
    this.checkDecor();
  }

  /** New ground (Bunker Kit, War Hammer): chunky blocks in the map's stone colour, wherever the mask gained ground. */
  private fillAdded(ev: TerrainEvent): void {
    const c = this.ctx, R = ev.r, inner = ev.inner ?? 0;
    c.save();
    c.beginPath(); c.arc(ev.x, ev.y, R + 1, 0, Math.PI * 2); c.arc(ev.x, ev.y, Math.max(0, inner - 1), 0, Math.PI * 2, true); c.clip();
    c.globalCompositeOperation = 'destination-over'; // only where there was nothing: older ground keeps its picture
    c.strokeStyle = 'rgba(42,26,46,0.75)'; c.lineWidth = 2.4;
    for (let y = ev.y - R, k = 0; y < ev.y + R; y += 16, k++) {
      c.beginPath(); c.moveTo(ev.x - R, y); c.lineTo(ev.x + R, y);
      for (let x = ev.x - R + (k % 2) * 13; x < ev.x + R; x += 26) { c.moveTo(x, y); c.lineTo(x, y + 16); }
      c.stroke();
    }
    c.fillStyle = this.theme.stone;
    c.fillRect(ev.x - R, ev.y - R, R * 2, R * 2);
    c.restore();
  }

  private erase(canvas: HTMLCanvasElement | null, x: number, y: number, r: number): void {
    const g = canvas?.getContext('2d');
    if (!g) return;
    g.save(); g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.restore();
  }

  /** Trees, lamps and fences go when the ground they stand on is gone. */
  private checkDecor(): void {
    const g = this.decor?.getContext('2d');
    if (!g) return;
    this.map.decor.items.forEach((it, i) => {
      if (this.goneItems.has(i)) return;
      for (let k = 0; k < 7; k++) if (this.mask.isSolid(it.x, it.y + k)) return;
      this.goneItems.add(i);
      const [x0, y0, x1, y1] = it.box;
      g.clearRect(x0, y0 - this.map.decor.y, x1 - x0, y1 - y0);
    });
  }

  private capAt(x: number, y: number): CapStyle {
    for (const c of this.map.caps) if (x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h) return c.style;
    return THEME_CAP[this.map.theme] ?? 'none';
  }

  /** Cut the picture to the mask and draw the edge inside one rectangle (world px). */
  private edges(x0: number, y0: number, x1: number, y1: number): void {
    const { width: W, height: H, data } = this.mask, s = this.s, ink = this.ink;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1);
    if (x1 <= x0 || y1 <= y0) return;
    // work area with a margin, so neighbouring rectangles agree
    const M = REACH + 4, ax = x0 - M, ay = y0 - CAP_REACH - M, w = x1 - x0 + 2 * M, h = y1 - y0 + CAP_REACH + 2 * M;
    const kind = (x: number, y: number): number => { // the map goes on past its borders, so they get no outline
      const cx = Math.max(0, Math.min(W - 1, x)), cy = Math.max(0, Math.min(H - 1, y));
      return y < 0 ? AIR : data[cy * W + cx];
    };
    const n = w * h, solid = new Uint8Array(n), hard = new Uint8Array(n);
    let count = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = kind(ax + i, ay + j); if (k !== AIR) { solid[j * w + i] = 1; count++; if (k === HARD) hard[j * w + i] = 1; } }
    const c = this.ctx;
    if (count === 0) { c.clearRect(x0, y0, x1 - x0, y1 - y0); return; }
    if (count === n) return;

    // signed distance to the edge (chamfer: two sweeps), positive inside the ground, then smoothed so lines are not stepped
    const far = REACH + 4;
    const dist = (inside: 0 | 1): Float32Array => {
      const d = new Float32Array(n);
      for (let i = 0; i < n; i++) d[i] = solid[i] === inside ? far : 0;
      const D = 1.36;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i; let v = d[k]; if (!v) continue;
        if (i) v = Math.min(v, d[k - 1] + 1);
        if (j) { v = Math.min(v, d[k - w] + 1); if (i) v = Math.min(v, d[k - w - 1] + D); if (i < w - 1) v = Math.min(v, d[k - w + 1] + D); }
        d[k] = v;
      }
      for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) {
        const k = j * w + i; let v = d[k]; if (!v) continue;
        if (i < w - 1) v = Math.min(v, d[k + 1] + 1);
        if (j < h - 1) { v = Math.min(v, d[k + w] + 1); if (i < w - 1) v = Math.min(v, d[k + w + 1] + D); if (i) v = Math.min(v, d[k + w - 1] + D); }
        d[k] = v;
      }
      return d;
    };
    const a = dist(1), b = dist(0);
    let sd = new Float32Array(n);
    for (let i = 0; i < n; i++) sd[i] = solid[i] ? a[i] - 0.5 : 0.5 - b[i];
    for (let pass = 0; pass < 2; pass++) {
      const o = sd.slice();
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
        const k = j * w + i;
        o[k] = (sd[k - w - 1] + sd[k - w] + sd[k - w + 1] + sd[k - 1] + sd[k] + sd[k + 1] + sd[k + w - 1] + sd[k + w] + sd[k + w + 1]) / 9;
      }
      sd = o;
    }

    // depth under the open top of each column, and how thick the ground is there
    const depth = new Float32Array(n).fill(999), thick = new Float32Array(n);
    for (let i = 0; i < w; i++) {
      let top = -1;
      for (let j = 0; j < h; j++) {
        const k = j * w + i;
        if (!solid[k]) { top = -1; continue; }
        if (top < 0) {
          if (j === 0) { top = -999; } else { top = j; let t = 0; while (t < 60 && kind(ax + i, ay + j + t) !== AIR) t++; for (let q = 0; q < t && j + q < h; q++) thick[k + q * w] = t; }
        }
        depth[k] = j - top;
      }
    }

    const ow = Math.round((x1 - x0) * s), oh = Math.round((y1 - y0) * s);
    const cut = new ImageData(ow, oh), line = new ImageData(ow, oh);
    const cp = cut.data, ip = line.data;
    const styleOf = new Map<number, CapStyle>();
    for (let oy = 0; oy < oh; oy++) {
      const fy = (oy + 0.5) / s - 0.5 + (y0 - ay), j = Math.floor(fy), ty = fy - j;
      for (let ox = 0; ox < ow; ox++) {
        const fx = (ox + 0.5) / s - 0.5 + (x0 - ax), i = Math.floor(fx), tx = fx - i, k = j * w + i;
        const v = (sd[k] * (1 - tx) + sd[k + 1] * tx) * (1 - ty) + (sd[k + w] * (1 - tx) + sd[k + w + 1] * tx) * ty;
        const o = (oy * ow + ox) * 4;
        const cover = Math.max(0, Math.min(1, v * s + 0.5));
        if (v < 1.5) cp[o + 3] = 255; // cleared, then the outline goes back on with a soft edge
        if (cover === 0) continue;
        let r = ink[0], gr = ink[1], bl = ink[2], al = v < 1.5 ? cover : Math.max(0, Math.min(1, (LINE - v) * s + 0.5));
        if (al < 1 && depth[k] < CAP_REACH && !hard[k]) {
          // smooth the top line across a few columns
          let sum = 0, m = 0;
          for (let q = -3; q <= 4; q++) { const kk = k + q; if (solid[kk] && Math.abs(depth[kk] - depth[k]) <= 7) { sum += depth[kk]; m++; } }
          const d = sum / Math.max(1, m) + ty, wx = ax + fx;
          const cell = (((ax + i) >> 3) << 12) | ((ay + j - Math.round(depth[k])) >> 2);
          let st = styleOf.get(cell);
          if (!st) { st = this.capAt(ax + i, ay + j - depth[k]); styleOf.set(cell, st); }
          if (st !== 'none') {
            const cs = CAPS[st], phase = wx / cs.len;
            const bump = st === 'snow' ? Math.abs(Math.sin(phase * Math.PI)) * (0.55 + 0.45 * Math.sin(phase * 1.7)) : cs.wave ? 1 - Math.abs(((phase % 1) + 1) % 1 * 2 - 1) * (0.75 + 0.25 * Math.sin(phase * 2.3)) : 0;
            const slim = Math.min(1, (thick[k] || 60) / 40), t = LINE + (cs.t + cs.wave * bump) * slim;
            const inCap = Math.max(0, Math.min(1, (t - d) * s + 0.5)), line = Math.max(0, Math.min(1, (t + cs.line - d) * s + 0.5));
            if (line > 0) {
              const col = d > LINE + (cs.t * 0.5 + cs.wave * bump * 0.6) * slim ? cs.dark : cs.light;
              const cr = ink[0] + (col[0] - ink[0]) * inCap, cg = ink[1] + (col[1] - ink[1]) * inCap, cb = ink[2] + (col[2] - ink[2]) * inCap;
              const all = al + line * (1 - al);
              r = (ink[0] * al + cr * line * (1 - al)) / all; gr = (ink[1] * al + cg * line * (1 - al)) / all; bl = (ink[2] * al + cb * line * (1 - al)) / all;
              al = all;
            }
          }
        }
        if (al > 0) { ip[o] = r; ip[o + 1] = gr; ip[o + 2] = bl; ip[o + 3] = al * 255; }
      }
    }
    const [tc, tg] = canvasOf(ow, oh);
    c.save();
    tg.putImageData(cut, 0, 0);
    c.globalCompositeOperation = 'destination-out'; c.drawImage(tc, x0, y0, x1 - x0, y1 - y0);
    tg.putImageData(line, 0, 0);
    c.globalCompositeOperation = 'source-over'; c.drawImage(tc, x0, y0, x1 - x0, y1 - y0);
    c.restore();
  }
}
