/** Layered, atmospheric parallax backdrop pre-rendered per theme into wide offscreen strips. */
import type { TerrainTheme } from '../data/types';
import { makeNoise1D, makeRng } from '../math/rng';
import type { Camera } from './camera';

interface Layer { canvas: HTMLCanvasElement; factor: number; y: number }

const STRIP = 2400;

function shadeHex(h: string, k: number, toward = [255, 255, 255]): string {
  const n = parseInt(h.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (toward[i] - v) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export class Parallax {
  private layers: Layer[] = [];
  private clouds: { x: number; y: number; s: number; v: number }[] = [];
  private motes: { x: number; y: number; r: number; v: number }[] = [];

  constructor(private theme: TerrainTheme, seed: number) {
    const hazeFar = shadeHex(theme.far, 0.35, hexRgb(theme.sky[1]));
    this.layers.push(this.mountains(seed, hazeFar, theme.far, 0.08, 220, 520));
    this.layers.push(this.ruins(seed + 3, shadeHex(theme.mid, 0.35, hexRgb(theme.sky[1])), 0.2, 330));
    this.layers.push(this.jungle(seed + 6, theme.mid, 0.38, 470));
    const rng = makeRng(seed + 11);
    for (let i = 0; i < 8; i++) this.clouds.push({ x: rng() * 3200, y: rng() * 260 - 40, s: 0.7 + rng() * 1.1, v: 4 + rng() * 8 });
    for (let i = 0; i < 40; i++) this.motes.push({ x: rng() * 2000, y: rng() * 900, r: 0.8 + rng() * 1.8, v: 6 + rng() * 14 });
  }

  private strip(h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas');
    c.width = STRIP; c.height = h;
    return [c, c.getContext('2d')!];
  }

  /** Distant mountain range with snow-lit ridges and a haze gradient. */
  private mountains(seed: number, top: string, base: string, factor: number, amp: number, y: number): Layer {
    const h = 560;
    const [c, g] = this.strip(h);
    const n = makeNoise1D(seed);
    const ridge = (x: number) => {
      const u = (x / STRIP) * Math.PI * 2;
      return h * 0.5 - (Math.sin(u * 2) * 0.35 + Math.sin(u * 5 + 1) * 0.25 + Math.abs(Math.sin(u * 9 + 2)) * 0.25 + n(x / 70) * 0.12 * Math.sin((x / STRIP) * Math.PI)) * amp;
    };
    const gr = g.createLinearGradient(0, h * 0.1, 0, h);
    gr.addColorStop(0, top); gr.addColorStop(1, base);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= STRIP; x += 6) g.lineTo(x, ridge(x));
    g.lineTo(STRIP, h); g.closePath(); g.fill();
    // lit faces
    g.globalAlpha = 0.18; g.fillStyle = '#ffffff';
    for (let x = 0; x <= STRIP; x += 6) { const y0 = ridge(x), y1 = ridge(x + 6); if (y1 < y0) g.fillRect(x, y0, 6, 40); }
    g.globalAlpha = 1;
    return { canvas: c, factor, y };
  }

  /** Mid layer: hazy silhouettes of ruined temples, columns, arches and towers. */
  private ruins(seed: number, color: string, factor: number, y: number): Layer {
    const h = 520;
    const [c, g] = this.strip(h);
    const rng = makeRng(seed);
    g.fillStyle = color;
    const base = h * 0.72;
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= STRIP; x += 10) g.lineTo(x, base - Math.sin((x / STRIP) * Math.PI * 6) * 18);
    g.lineTo(STRIP, h); g.closePath(); g.fill();
    for (let x = 60; x < STRIP - 60; x += 160 + rng() * 140) {
      const kind = rng();
      if (kind < 0.35) { // tower with spire
        const w = 40 + rng() * 30, th = 160 + rng() * 140;
        g.fillRect(x - w / 2, base - th, w, th);
        g.beginPath(); g.moveTo(x - w / 2 - 8, base - th); g.lineTo(x, base - th - 70 - rng() * 40); g.lineTo(x + w / 2 + 8, base - th); g.fill();
        g.fillRect(x - w / 2 - 6, base - th * 0.55, w + 12, 8);
      } else if (kind < 0.7) { // colonnade
        const n = 3 + Math.floor(rng() * 4), w = 14, gap = 26, th = 90 + rng() * 60;
        for (let i = 0; i < n; i++) g.fillRect(x + i * gap, base - th, w, th);
        g.fillRect(x - 6, base - th - 14, (n - 1) * gap + w + 12, 14);
        g.beginPath(); g.moveTo(x - 10, base - th - 14); g.lineTo(x + ((n - 1) * gap + w) / 2, base - th - 50); g.lineTo(x + (n - 1) * gap + w + 10, base - th - 14); g.fill();
      } else { // broken arch
        const w = 90 + rng() * 60, th = 120 + rng() * 60;
        g.beginPath();
        g.moveTo(x, base); g.lineTo(x, base - th); g.arc(x + w / 2, base - th, w / 2, Math.PI, 0); g.lineTo(x + w, base);
        g.lineTo(x + w - 18, base); g.lineTo(x + w - 18, base - th); g.arc(x + w / 2, base - th, w / 2 - 18, 0, Math.PI, true); g.lineTo(x + 18, base);
        g.closePath(); g.fill();
      }
    }
    return { canvas: c, factor, y };
  }

  /** Near layer: dark canopy of round-crowned trees and ferns. */
  private jungle(seed: number, color: string, factor: number, y: number): Layer {
    const h = 420;
    const [c, g] = this.strip(h);
    const rng = makeRng(seed);
    const base = h * 0.62;
    g.fillStyle = color;
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= STRIP; x += 8) g.lineTo(x, base - Math.sin((x / STRIP) * Math.PI * 8) * 22 - Math.sin((x / STRIP) * Math.PI * 3) * 16);
    g.lineTo(STRIP, h); g.closePath(); g.fill();
    for (let i = 0; i < 34; i++) {
      const x = rng() * STRIP, s = 22 + rng() * 34, ty = base - 20 - rng() * 60;
      g.fillRect(x - 3, ty, 6, base - ty + 20);
      g.beginPath();
      for (let k = 0; k < 5; k++) g.ellipse(x + (k - 2) * s * 0.35, ty - s * 0.3 - Math.sin(k) * s * 0.2, s * 0.55, s * 0.42, 0, 0, Math.PI * 2);
      g.fill();
    }
    // lighter rim along the canopy tops
    g.globalCompositeOperation = 'source-atop';
    const gr = g.createLinearGradient(0, base - 140, 0, base + 40);
    gr.addColorStop(0, 'rgba(255,255,220,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = gr; g.fillRect(0, 0, STRIP, h);
    return { canvas: c, factor, y };
  }

  draw(ctx: CanvasRenderingContext2D, cam: Camera, time: number): void {
    const { viewW: W, viewH: H } = cam;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, this.theme.sky[0]);
    sky.addColorStop(0.75, this.theme.sky[1]);
    sky.addColorStop(1, this.theme.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // sun glow + soft rays
    const sx = W * 0.78 - cam.x * 0.015, sy = H * 0.16;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, H * 0.7);
    glow.addColorStop(0, 'rgba(255,250,225,0.85)'); glow.addColorStop(0.08, 'rgba(255,245,210,0.45)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = '#fffbe8';
    for (let i = 0; i < 6; i++) {
      const a = 1.9 + i * 0.16 + Math.sin(time * 0.1 + i) * 0.02;
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a) * H * 2, sy + Math.sin(a) * H * 2);
      ctx.lineTo(sx + Math.cos(a + 0.06) * H * 2, sy + Math.sin(a + 0.06) * H * 2);
      ctx.fill();
    }
    ctx.restore();
    // clouds: soft two-tone
    for (const c of this.clouds) {
      const x = ((c.x + time * c.v - cam.x * 0.06) % 3400 + 3400) % 3400 - 300;
      const y = c.y + 50 - cam.y * 0.04;
      const s = c.s * 44;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y, s * 1.9, s * 0.55, 0, 0, Math.PI * 2);
      ctx.ellipse(x - s * 0.8, y - s * 0.25, s * 0.9, s * 0.55, 0, 0, Math.PI * 2);
      ctx.ellipse(x + s * 0.6, y - s * 0.35, s * 1.1, s * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,140,170,0.16)';
      ctx.beginPath(); ctx.ellipse(x, y + s * 0.2, s * 1.8, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (const l of this.layers) {
      const scale = 0.75 + cam.zoom * 0.25;
      const lw = l.canvas.width * scale, lh = l.canvas.height * scale;
      const off = -((cam.x * l.factor * scale) % lw);
      const y = H - lh + (l.y - cam.y) * l.factor * 0.4 * scale + 70;
      for (let x = off - lw; x < W; x += lw) ctx.drawImage(l.canvas, x, y, lw, lh);
      if (y + lh < H) { ctx.fillStyle = this.theme.mid; ctx.fillRect(0, y + lh - 1, W, H - y - lh + 1); }
      // atmospheric haze between layers
      const hz = ctx.createLinearGradient(0, y + lh * 0.3, 0, H);
      hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(1, hexA(this.theme.sky[1], 0.18));
      ctx.fillStyle = hz; ctx.fillRect(0, y + lh * 0.3, W, H);
    }
    // floating dust / pollen motes
    ctx.fillStyle = 'rgba(255,250,220,0.35)';
    for (const m of this.motes) {
      const x = ((m.x - cam.x * 0.3 + time * m.v) % 2000 + 2000) % 2000 / 2000 * W;
      const y = ((m.y + Math.sin(time * 0.6 + m.x) * 12) % 900) / 900 * H;
      ctx.beginPath(); ctx.arc(x, y, m.r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function hexRgb(h: string): number[] { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function hexA(h: string, a: number): string { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; }
