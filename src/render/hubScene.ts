/**
 * Main-menu village, painted in code with a 3D look: three cliffs in depth with the
 * Shop (front left), the Arena fortress (back centre) and Home (right), rope bridges,
 * snowy pines, lit windows, torches, chimney smoke and falling snow.
 * The static scene is pre-rendered per viewport size; lights and weather animate.
 */
import { drawCritterBody } from './critters';
import { makeRng } from '../math/rng';
import type { CharacterLook } from '../data/types';

export type Building = 'shop' | 'arena' | 'home';
interface Rect { x: number; y: number; w: number; h: number }

const DW = 1400, DH = 820; // design space

/** Maps design coordinates to the screen: scaled to fit, anchored to the bottom centre. */
function frame(w: number, h: number) {
  const k = Math.min(w / DW, h / DH) * 1.0;
  const ox = w / 2 - (DW / 2) * k;
  const oy = h - DH * k;
  return { k, ox, oy, x: (dx: number) => ox + dx * k, y: (dy: number) => oy + dy * k };
}

const HOT: Record<Building, Rect> = {
  arena: { x: 520, y: 150, w: 360, h: 250 },
  shop: { x: 150, y: 400, w: 300, h: 240 },
  home: { x: 960, y: 330, w: 270, h: 300 },
};

/** Screen-space hotspot rectangles for the clickable buildings. */
export function hubHotspots(w: number, h: number): Record<Building, Rect> {
  const f = frame(w, h);
  const out = {} as Record<Building, Rect>;
  for (const [k, r] of Object.entries(HOT) as [Building, Rect][]) out[k] = { x: f.x(r.x), y: f.y(r.y), w: r.w * f.k, h: r.h * f.k };
  return out;
}

function hex(c: string, a = 1): string {
  const n = parseInt(c.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function mix(a: string, b: string, t: number): string {
  const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export class HubScene {
  private t = 0;
  private bg: HTMLCanvasElement | null = null;
  private key = '';
  private snow: { x: number; y: number; r: number; s: number; d: number }[] = [];
  hover: Building | null = null;
  look: CharacterLook = { body: '#9094b0', belly: '#f1ebf2', species: 'burrower', size: 13 };

  draw(g: CanvasRenderingContext2D, w: number, h: number, dt: number): void {
    this.t += dt;
    const key = `${w}x${h}`;
    if (!this.bg || this.key !== key) { this.bg = this.build(w, h); this.key = key; this.initSnow(w, h); }
    g.drawImage(this.bg, 0, 0, w, h);
    const f = frame(w, h);
    this.drawLights(g, f);
    this.drawSmoke(g, f);
    this.drawHero(g, f);
    if (this.hover) this.drawHover(g, f, this.hover);
    this.drawSnow(g, w, h, dt);
  }

  // ------------------------------------------------------------------ static scene
  private build(w: number, h: number): HTMLCanvasElement {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const c = document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    const f = frame(w, h);
    const rng = makeRng(7);

    // sky
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0d1630'); sky.addColorStop(0.45, '#1f3557'); sky.addColorStop(0.8, '#3d5a78'); sky.addColorStop(1, '#5a7690');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) {
      const x = rng() * w, y = rng() * h * 0.5, r = rng() * 1.2 + 0.2;
      g.fillStyle = `rgba(230,240,255,${0.25 + rng() * 0.6})`; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // aurora ribbons
    for (let i = 0; i < 3; i++) {
      const gr = g.createLinearGradient(0, h * 0.05, 0, h * 0.35);
      gr.addColorStop(0, 'rgba(90,220,180,0)'); gr.addColorStop(0.5, `rgba(90,220,180,${0.08 - i * 0.02})`); gr.addColorStop(1, 'rgba(90,220,180,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, h * (0.12 + i * 0.05));
      for (let x = 0; x <= w; x += 40) g.lineTo(x, h * (0.12 + i * 0.05) + Math.sin(x * 0.004 + i * 2) * h * 0.05);
      g.lineTo(w, h * 0.4); g.lineTo(0, h * 0.4); g.fill();
    }
    // moon
    const mx = f.x(1180), my = f.y(110), mr = 34 * f.k;
    const glow = g.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 6);
    glow.addColorStop(0, 'rgba(220,235,255,0.35)'); glow.addColorStop(1, 'rgba(220,235,255,0)');
    g.fillStyle = glow; g.fillRect(mx - mr * 6, my - mr * 6, mr * 12, mr * 12);
    const moon = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    moon.addColorStop(0, '#fbfcff'); moon.addColorStop(1, '#c8d4e6');
    g.fillStyle = moon; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(150,165,190,0.35)';
    for (const [dx, dy, rr] of [[-0.3, -0.1, 0.18], [0.25, 0.3, 0.12], [0.1, -0.4, 0.09]]) { g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, Math.PI * 2); g.fill(); }

    // mountain ranges (3 layers, snow caps, lit from the moon side)
    const ranges: [number, string, string, number][] = [[0.42, '#2c4260', '#9fb4cc', 0.5], [0.52, '#22364f', '#c0d0e0', 0.7], [0.62, '#1a2b40', '#dde7f0', 0.9]];
    ranges.forEach(([base, col, snowCol, amp], li) => {
      const pts: [number, number][] = [];
      let x = -50;
      while (x < w + 100) { pts.push([x, h * base - (rng() * 0.18 + 0.06) * h * amp]); x += (80 + rng() * 140) * Math.max(0.6, f.k); }
      g.fillStyle = col; g.beginPath(); g.moveTo(-50, h);
      for (let i = 0; i < pts.length; i++) {
        const [px, py] = pts[i];
        const prev = pts[i - 1] ?? [-50, h * base];
        g.lineTo((prev[0] + px) / 2, h * base + 10 * (li + 1));
        g.lineTo(px, py);
      }
      g.lineTo(w + 100, h); g.closePath(); g.fill();
      // lit faces + snow caps
      for (let i = 0; i < pts.length; i++) {
        const [px, py] = pts[i];
        const prev = pts[i - 1] ?? [-50, h * base];
        const next = pts[i + 1] ?? [w + 100, h * base];
        const lx = (prev[0] + px) / 2, rx = (px + next[0]) / 2, vy = h * base + 10 * (li + 1);
        g.fillStyle = hex('#ffffff', 0.05 + li * 0.02); g.beginPath(); g.moveTo(px, py); g.lineTo(rx, vy); g.lineTo(px + (rx - px) * 0.2, vy); g.closePath(); g.fill();
        const capH = (vy - py) * 0.32;
        g.fillStyle = snowCol; g.beginPath(); g.moveTo(px, py);
        g.lineTo(px + (rx - px) * (capH / (vy - py)), py + capH);
        g.lineTo(px + (rx - px) * 0.1, py + capH * 0.75); g.lineTo(px, py + capH * 1.05);
        g.lineTo(px - (px - lx) * 0.12, py + capH * 0.8);
        g.lineTo(px - (px - lx) * (capH / (vy - py)), py + capH); g.closePath(); g.fill();
      }
      // haze between layers
      const hz = g.createLinearGradient(0, h * (base - 0.1), 0, h * (base + 0.08));
      hz.addColorStop(0, 'rgba(120,150,180,0)'); hz.addColorStop(1, 'rgba(120,150,180,0.25)');
      g.fillStyle = hz; g.fillRect(0, h * (base - 0.1), w, h * 0.2);
    });

    // distant pine belt
    for (let i = 0; i < 70; i++) this.pine(g, rng() * w, h * (0.66 + rng() * 0.08), (14 + rng() * 16) * f.k, '#14233a', '#4a627a', 0.5);

    // ----- cliffs (back to front) with 3D side faces
    this.cliff(g, f, 470, 390, 460, 380, rng); // arena plateau
    this.cliff(g, f, 930, 600, 360, 300, rng); // home cliff
    this.cliff(g, f, 110, 630, 380, 260, rng); // shop cliff

    // stone paths cut into the arena cliff, from the bridge landings up to the plateau
    this.cliffPath(g, f, 560, 520, 640, 392, rng);
    this.cliffPath(g, f, 860, 520, 780, 392, rng);
    // bridges, tied to posts on both sides
    this.bridge(g, f, 410, 628, 560, 520);
    this.bridge(g, f, 860, 520, 990, 606);

    // buildings
    this.arena(g, f, rng);
    this.home(g, f, rng);
    this.shop(g, f, rng);

    // foreground pines + snow drifts frame the view
    for (const [x, y, s] of [[40, 820, 120], [120, 830, 90], [1330, 820, 130], [1250, 840, 95], [1400, 800, 80], [-10, 790, 80]] as const) this.pine(g, f.x(x), f.y(y), s * f.k, '#1d3a3a', '#e8f2fa', 1);
    const drift = g.createLinearGradient(0, f.y(760), 0, h);
    drift.addColorStop(0, '#dbe7f2'); drift.addColorStop(1, '#a9bdd0');
    g.fillStyle = drift; g.beginPath(); g.moveTo(0, h);
    g.lineTo(0, f.y(790)); g.quadraticCurveTo(f.x(200), f.y(760), f.x(420), f.y(800)); g.quadraticCurveTo(f.x(700), f.y(840), f.x(1000), f.y(800)); g.quadraticCurveTo(f.x(1250), f.y(765), w, f.y(785)); g.lineTo(w, h); g.fill();
    // vignette
    const v = g.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.35, w / 2, h * 0.55, Math.max(w, h) * 0.8);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,8,20,0.55)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    return c;
  }

  /** A rock cliff with a flat snowy top (front face lit, right side face shaded, icy base). */
  private cliff(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>, x0: number, top: number, wid: number, height: number, rng: () => number): void {
    const X = f.x, Y = f.y, k = f.k;
    const depth = 40;
    // body
    const pts: [number, number][] = [];
    const n = 14;
    for (let i = 0; i <= n; i++) pts.push([x0 + (wid * i) / n, top + (rng() * 10 - 5)]);
    const bottom = top + height;
    const body = new Path2D();
    body.moveTo(X(x0 - 10), Y(top));
    for (const [px, py] of pts) body.lineTo(X(px), Y(py));
    body.lineTo(X(x0 + wid + 20), Y(top + height * 0.35));
    body.lineTo(X(x0 + wid - 20), Y(bottom));
    body.lineTo(X(x0 + 30), Y(bottom));
    body.lineTo(X(x0 - 30), Y(top + height * 0.4));
    body.closePath();
    const grad = g.createLinearGradient(X(x0), 0, X(x0 + wid), 0);
    grad.addColorStop(0, '#5f7488'); grad.addColorStop(0.55, '#435669'); grad.addColorStop(1, '#2a3949');
    g.fillStyle = grad; g.fill(body);
    g.save(); g.clip(body);
    // rock strata and facets
    for (let i = 0; i < 40; i++) {
      const fx = x0 + rng() * wid, fy = top + 20 + rng() * height;
      const fw = (20 + rng() * 60), fh = (10 + rng() * 30);
      g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,10,25,0.18)';
      g.beginPath(); g.moveTo(X(fx), Y(fy)); g.lineTo(X(fx + fw), Y(fy - fh * 0.3)); g.lineTo(X(fx + fw * 0.8), Y(fy + fh)); g.lineTo(X(fx - fw * 0.2), Y(fy + fh * 0.8)); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(10,20,35,0.45)'; g.lineWidth = 1.2 * k;
    for (let i = 0; i < 18; i++) {
      const sx = x0 + rng() * wid, sy = top + 30 + rng() * height * 0.8;
      g.beginPath(); g.moveTo(X(sx), Y(sy)); g.lineTo(X(sx + (rng() - 0.5) * 30), Y(sy + 20 + rng() * 40)); g.lineTo(X(sx + (rng() - 0.5) * 40), Y(sy + 50 + rng() * 40)); g.stroke();
    }
    // ice at the base
    const ice = g.createLinearGradient(0, Y(bottom - 90), 0, Y(bottom));
    ice.addColorStop(0, 'rgba(120,220,230,0)'); ice.addColorStop(1, 'rgba(120,220,230,0.55)');
    g.fillStyle = ice; g.fillRect(X(x0 - 40), Y(bottom - 90), wid * k + 80 * k, 90 * k);
    // side shadow (3D)
    const side = g.createLinearGradient(X(x0 + wid - 60), 0, X(x0 + wid + 20), 0);
    side.addColorStop(0, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,5,15,0.45)');
    g.fillStyle = side; g.fillRect(X(x0 + wid - 60), Y(top), 80 * k, height * k);
    g.restore();
    // snow top with depth (an ellipse-ish slab)
    const snow = g.createLinearGradient(0, Y(top - depth * 0.6), 0, Y(top + 18));
    snow.addColorStop(0, '#f4f9fd'); snow.addColorStop(1, '#bfd2e2');
    g.fillStyle = snow;
    g.beginPath(); g.moveTo(X(x0 - 14), Y(top + 6));
    for (const [px, py] of pts) g.lineTo(X(px), Y(py - depth * 0.35 - 6));
    g.lineTo(X(x0 + wid + 16), Y(top + 6));
    for (let i = n; i >= 0; i--) { const [px] = pts[i]; g.lineTo(X(px), Y(top + 10 + Math.sin(i * 1.7) * 6 + (i % 3 === 0 ? 14 : 0))); }
    g.closePath(); g.fill();
    // snow rim highlight
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5 * k;
    g.beginPath(); g.moveTo(X(x0 - 10), Y(top - depth * 0.35)); for (const [px, py] of pts) g.lineTo(X(px), Y(py - depth * 0.35 - 6)); g.stroke();
    // icicles
    g.fillStyle = 'rgba(210,240,250,0.85)';
    for (let i = 0; i < 12; i++) {
      const ix = x0 + 10 + rng() * (wid - 20), il = 8 + rng() * 22;
      g.beginPath(); g.moveTo(X(ix - 3), Y(top + 12)); g.lineTo(X(ix + 3), Y(top + 12)); g.lineTo(X(ix), Y(top + 12 + il)); g.closePath(); g.fill();
    }
    // pines on the cliff top edges
    for (let i = 0; i < 3; i++) { const px = rng() < 0.5 ? x0 + rng() * 50 : x0 + wid - rng() * 50; this.pine(g, X(px), Y(top + 2), (40 + rng() * 30) * k, '#1f3d3f', '#eef5fb', 1); }
  }

  private pine(g: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, snow: string, snowAmt: number): void {
    g.fillStyle = '#2a1e16'; g.fillRect(x - s * 0.05, y - s * 0.18, s * 0.1, s * 0.2);
    for (let i = 0; i < 4; i++) {
      const ty = y - s * 0.15 - i * s * 0.22, tw = s * (0.42 - i * 0.08);
      const gr = g.createLinearGradient(x - tw, 0, x + tw, 0);
      gr.addColorStop(0, mix(col, '#7a9a9a', 0.15)); gr.addColorStop(1, mix(col, '#000000', 0.35));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - tw, ty); g.lineTo(x, ty - s * 0.36); g.lineTo(x + tw, ty); g.quadraticCurveTo(x, ty + s * 0.06, x - tw, ty); g.fill();
      if (snowAmt > 0) {
        g.fillStyle = hex(snow.length === 7 ? snow : '#ffffff', 0.9 * snowAmt);
        g.beginPath(); g.moveTo(x - tw * 0.75, ty - s * 0.05); g.lineTo(x, ty - s * 0.36); g.lineTo(x + tw * 0.35, ty - s * 0.16); g.quadraticCurveTo(x - tw * 0.2, ty - s * 0.02, x - tw * 0.75, ty - s * 0.05); g.fill();
      }
    }
  }

  /** A ledge and steps carved into the cliff face: a snowy landing at (ax, ay) climbing to (bx, by). */
  private cliffPath(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>, ax: number, ay: number, bx: number, by: number, rng: () => number): void {
    const X = f.x, Y = f.y, k = f.k;
    const dir = Math.sign(bx - ax) || 1;
    // landing shelf
    const shelf = (x: number, y: number, w: number) => {
      g.fillStyle = '#2a3846'; g.beginPath(); g.moveTo(X(x - w), Y(y)); g.lineTo(X(x + w), Y(y)); g.lineTo(X(x + w * 0.7), Y(y + 22)); g.lineTo(X(x - w * 0.6), Y(y + 26)); g.closePath(); g.fill();
      const top = g.createLinearGradient(0, Y(y - 6), 0, Y(y + 4)); top.addColorStop(0, '#f4f8fc'); top.addColorStop(1, '#b8c8d8');
      g.fillStyle = top; g.beginPath(); g.ellipse(X(x), Y(y), w * k, 7 * k, 0, 0, Math.PI * 2); g.fill();
    };
    shelf(ax, ay + 2, 34);
    // steps
    const n = 11;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const x = ax + (bx - ax) * t + Math.sin(t * Math.PI * 2) * 14 * dir, y = ay + (by - ay) * t;
      g.fillStyle = 'rgba(10,18,30,0.55)'; g.fillRect(X(x - 15), Y(y + 2), 30 * k, 9 * k);
      const st = g.createLinearGradient(0, Y(y - 4), 0, Y(y + 6)); st.addColorStop(0, '#9aaabb'); st.addColorStop(1, '#5a6a7c');
      g.fillStyle = st; g.fillRect(X(x - 14), Y(y - 4), 28 * k, 8 * k);
      g.fillStyle = 'rgba(244,248,252,0.9)'; g.fillRect(X(x - 14 + rng() * 4), Y(y - 5), (20 + rng() * 6) * k, 2.5 * k);
    }
    // rope rail along the path
    g.strokeStyle = '#3a2a1c'; g.lineWidth = 1.6 * k; g.beginPath();
    for (let i = 0; i <= n; i++) { const t = i / n; const x = ax + (bx - ax) * t + Math.sin(t * Math.PI * 2) * 14 * dir - 16 * dir, y = ay + (by - ay) * t - 18; if (i) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); }
    g.stroke();
    for (let i = 0; i <= n; i += 3) { const t = i / n; const x = ax + (bx - ax) * t + Math.sin(t * Math.PI * 2) * 14 * dir - 16 * dir, y = ay + (by - ay) * t; g.lineWidth = 3 * k; g.strokeStyle = '#4a3424'; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x), Y(y - 20)); g.stroke(); }
  }

  private bridge(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>, ax: number, ay: number, bx: number, by: number): void {
    const X = f.x, Y = f.y, k = f.k;
    const sag = 34;
    const pt = (t: number) => ({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t + Math.sin(Math.PI * t) * sag });
    // planks
    for (let i = 0; i <= 18; i++) {
      const t = i / 18, p = pt(t), q = pt(Math.min(1, t + 0.04));
      const ang = Math.atan2(q.y - p.y, q.x - p.x);
      g.save(); g.translate(X(p.x), Y(p.y)); g.rotate(ang);
      const gr = g.createLinearGradient(0, -6 * k, 0, 6 * k);
      gr.addColorStop(0, '#8a6a48'); gr.addColorStop(1, '#4a3424');
      g.fillStyle = gr; g.fillRect(-4 * k, -7 * k, 8 * k, 14 * k);
      g.fillStyle = 'rgba(240,248,255,0.8)'; g.fillRect(-4 * k, -7 * k, 8 * k, 2.5 * k);
      g.restore();
    }
    // ropes
    g.strokeStyle = '#3a2a1c'; g.lineWidth = 2 * k;
    for (const off of [-16, -24]) {
      g.beginPath();
      for (let i = 0; i <= 30; i++) { const p = pt(i / 30); const yy = p.y + off - Math.sin(Math.PI * (i / 30)) * 8; if (i) g.lineTo(X(p.x), Y(yy)); else g.moveTo(X(p.x), Y(yy)); }
      g.stroke();
    }
    for (let i = 0; i <= 6; i++) { const p = pt(i / 6); g.beginPath(); g.moveTo(X(p.x), Y(p.y)); g.lineTo(X(p.x), Y(p.y - 22 - Math.sin(Math.PI * (i / 6)) * 8)); g.stroke(); }
    // thick anchor posts driven into the ground at each end, the ropes tie onto them
    for (const [px, py] of [[ax, ay], [bx, by]]) {
      const pg = g.createLinearGradient(X(px - 4), 0, X(px + 4), 0); pg.addColorStop(0, '#8a6a48'); pg.addColorStop(1, '#3a2818');
      g.fillStyle = pg; g.fillRect(X(px - 4), Y(py - 32), 8 * k, 40 * k);
      g.fillStyle = '#f2f7fb'; g.beginPath(); g.ellipse(X(px), Y(py - 32), 5 * k, 2.5 * k, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(240,248,255,0.85)'; g.beginPath(); g.ellipse(X(px), Y(py + 7), 12 * k, 4 * k, 0, 0, Math.PI * 2); g.fill();
    }
  }

  /** Stone block wall with lit face, mortar lines and snow on top. */
  private wall(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, base: string, rng: () => number, rowH = 16): void {
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, mix(base, '#ffffff', 0.12)); gr.addColorStop(1, mix(base, '#000000', 0.35));
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    const rh = rowH * k;
    for (let r = 0; r * rh < h; r++) {
      let bx = x - (r % 2) * rh;
      while (bx < x + w) {
        const bw = rh * (1.4 + rng() * 0.9);
        const tone = rng() * 0.16 - 0.08;
        g.fillStyle = tone > 0 ? `rgba(255,255,255,${tone})` : `rgba(0,0,0,${-tone})`;
        g.fillRect(Math.max(x, bx) + 1, y + r * rh + 1, Math.min(bw, x + w - bx) - 2, rh - 2);
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(Math.max(x, bx) + 1, y + r * rh + 1, Math.min(bw, x + w - bx) - 2, 1.2);
        g.fillStyle = 'rgba(10,10,20,0.35)'; g.fillRect(bx, y + r * rh, 1, rh);
        bx += bw;
      }
      g.fillStyle = 'rgba(10,10,20,0.35)'; g.fillRect(x, y + r * rh, w, 1);
    }
  }

  private arena(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>, rng: () => number): void {
    const X = f.x, Y = f.y, k = f.k;
    const cx = 700, base = 390;
    // back wall (curved colosseum)
    g.save();
    const bw = 300, bh = 150;
    const back = g.createLinearGradient(X(cx - bw / 2), 0, X(cx + bw / 2), 0);
    back.addColorStop(0, '#7b8796'); back.addColorStop(0.5, '#5d6977'); back.addColorStop(1, '#3a4452');
    g.fillStyle = back;
    g.beginPath(); g.ellipse(X(cx), Y(base - 40), (bw / 2) * k, 46 * k, 0, Math.PI, 0); g.lineTo(X(cx + bw / 2), Y(base - 40 - bh)); g.lineTo(X(cx - bw / 2), Y(base - 40 - bh)); g.closePath(); g.fill();
    // tiers of arches on the back wall
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 9; i++) {
        const ax = cx - bw / 2 + 22 + i * ((bw - 44) / 8), ay = base - 70 - bh + 28 + row * 52;
        g.fillStyle = '#1d232d'; g.beginPath(); g.moveTo(X(ax - 9), Y(ay + 30)); g.lineTo(X(ax - 9), Y(ay + 8)); g.arc(X(ax), Y(ay + 8), 9 * k, Math.PI, 0); g.lineTo(X(ax + 9), Y(ay + 30)); g.fill();
        g.fillStyle = 'rgba(255,190,110,0.25)'; g.fillRect(X(ax - 6), Y(ay + 18), 12 * k, 12 * k);
      }
    }
    g.restore();
    // front wall with gate (lit stone)
    const fw = 340, fh = 120, fx = cx - fw / 2, fy = base - fh;
    this.wall(g, X(fx), Y(fy), fw * k, fh * k, k, '#8a93a0', rng, 18);
    // crenellations
    for (let i = 0; i < 14; i++) { const mx = fx + 4 + i * (fw / 14); this.wall(g, X(mx), Y(fy - 16), (fw / 14 - 8) * k, 16 * k, k, '#8a93a0', rng, 16); g.fillStyle = '#f2f7fb'; g.fillRect(X(mx), Y(fy - 19), (fw / 14 - 8) * k, 4 * k); }
    // towers
    for (const tx of [fx - 30, fx + fw - 30]) {
      this.wall(g, X(tx), Y(fy - 70), 60 * k, (fh + 70) * k, k, '#7f8896', rng, 18);
      const sd = g.createLinearGradient(X(tx + 40), 0, X(tx + 60), 0); sd.addColorStop(0, 'rgba(0,0,0,0)'); sd.addColorStop(1, 'rgba(0,0,0,0.35)');
      g.fillStyle = sd; g.fillRect(X(tx + 40), Y(fy - 70), 20 * k, (fh + 70) * k);
      // cone roof
      const roof = g.createLinearGradient(X(tx - 8), 0, X(tx + 68), 0); roof.addColorStop(0, '#7a2a24'); roof.addColorStop(1, '#3e1410');
      g.fillStyle = roof; g.beginPath(); g.moveTo(X(tx - 10), Y(fy - 68)); g.lineTo(X(tx + 30), Y(fy - 150)); g.lineTo(X(tx + 70), Y(fy - 68)); g.closePath(); g.fill();
      g.fillStyle = '#eef5fb'; g.beginPath(); g.moveTo(X(tx + 30), Y(fy - 150)); g.lineTo(X(tx + 12), Y(fy - 110)); g.lineTo(X(tx + 24), Y(fy - 114)); g.lineTo(X(tx + 34), Y(fy - 104)); g.lineTo(X(tx + 46), Y(fy - 116)); g.closePath(); g.fill();
      // window slit
      g.fillStyle = '#ffcf7a'; g.fillRect(X(tx + 26), Y(fy - 40), 8 * k, 20 * k);
      // pole + banner (static part)
      g.strokeStyle = '#2a2018'; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(X(tx + 30), Y(fy - 150)); g.lineTo(X(tx + 30), Y(fy - 185)); g.stroke();
    }
    // gate: iron portcullis in a stone arch
    const gx = cx, gy = base;
    g.fillStyle = '#121620'; g.beginPath(); g.moveTo(X(gx - 42), Y(gy)); g.lineTo(X(gx - 42), Y(gy - 58)); g.arc(X(gx), Y(gy - 58), 42 * k, Math.PI, 0); g.lineTo(X(gx + 42), Y(gy)); g.fill();
    g.strokeStyle = '#4a4f58'; g.lineWidth = 3 * k;
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(X(gx + i * 12), Y(gy - 2)); g.lineTo(X(gx + i * 12), Y(gy - 92 + Math.abs(i) * 4)); g.stroke(); }
    for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(X(gx - 40), Y(gy - 18 - j * 20)); g.lineTo(X(gx + 40), Y(gy - 18 - j * 20)); g.stroke(); }
    g.strokeStyle = '#c8ccd2'; g.lineWidth = 6 * k; g.beginPath(); g.arc(X(gx), Y(gy - 58), 48 * k, Math.PI, 0); g.stroke();
    // horned skull crest above the gate
    g.fillStyle = '#e8e0cc'; g.beginPath(); g.ellipse(X(gx), Y(gy - 122), 20 * k, 17 * k, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#121620'; g.beginPath(); g.ellipse(X(gx - 7), Y(gy - 124), 5 * k, 6 * k, 0, 0, Math.PI * 2); g.ellipse(X(gx + 7), Y(gy - 124), 5 * k, 6 * k, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d8cfb4';
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(X(gx + d * 16), Y(gy - 130)); g.quadraticCurveTo(X(gx + d * 52), Y(gy - 140), X(gx + d * 46), Y(gy - 175)); g.quadraticCurveTo(X(gx + d * 38), Y(gy - 145), X(gx + d * 10), Y(gy - 120)); g.fill(); }
    // sign plate
    this.sign(g, X(cx), Y(fy - 44), 'ARENA', k, '#3a1a16', '#e8c070');
    // cannons on the walls
    for (const d of [-1, 1]) {
      g.save(); g.translate(X(cx + d * 120), Y(fy - 18)); g.rotate(d * -0.5); g.scale(d, 1);
      const cg = g.createLinearGradient(0, -8 * k, 0, 8 * k); cg.addColorStop(0, '#6a7280'); cg.addColorStop(0.4, '#2a3038'); cg.addColorStop(1, '#14181e');
      g.fillStyle = cg; g.beginPath(); g.roundRect(0, -8 * k, 46 * k, 16 * k, 4 * k); g.fill();
      g.fillStyle = '#0a0c10'; g.beginPath(); g.ellipse(46 * k, 0, 4 * k, 8 * k, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }

  private shop(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>, rng: () => number): void {
    const X = f.x, Y = f.y, k = f.k;
    const x0 = 190, y0 = 628, w = 200, hgt = 120;
    // side face (3D depth)
    g.fillStyle = '#3a2618'; g.beginPath(); g.moveTo(X(x0 + w), Y(y0)); g.lineTo(X(x0 + w + 40), Y(y0 - 22)); g.lineTo(X(x0 + w + 40), Y(y0 - hgt - 20)); g.lineTo(X(x0 + w), Y(y0 - hgt)); g.closePath(); g.fill();
    // timber front
    const wood = g.createLinearGradient(X(x0), 0, X(x0 + w), 0); wood.addColorStop(0, '#8a5e3c'); wood.addColorStop(1, '#5a3a24');
    g.fillStyle = wood; g.fillRect(X(x0), Y(y0 - hgt), w * k, hgt * k);
    g.strokeStyle = 'rgba(30,16,8,0.5)'; g.lineWidth = 1 * k;
    for (let yy = y0 - hgt + 10; yy < y0; yy += 10) { g.beginPath(); g.moveTo(X(x0), Y(yy)); g.lineTo(X(x0 + w), Y(yy)); g.stroke(); }
    for (let i = 0; i < 30; i++) { const gx = x0 + rng() * w, gy = y0 - hgt + rng() * hgt; g.strokeStyle = 'rgba(40,20,10,0.25)'; g.beginPath(); g.moveTo(X(gx), Y(gy)); g.lineTo(X(gx + 14), Y(gy + 1)); g.stroke(); }
    // beams
    g.fillStyle = '#2e1d12';
    for (const bx of [x0, x0 + w / 2 - 5, x0 + w - 10]) g.fillRect(X(bx), Y(y0 - hgt), 10 * k, hgt * k);
    // shop counter window with goods
    g.fillStyle = '#1a0f08'; g.fillRect(X(x0 + 18), Y(y0 - 76), 70 * k, 46 * k);
    const warm = g.createRadialGradient(X(x0 + 53), Y(y0 - 54), 2, X(x0 + 53), Y(y0 - 54), 50 * k); warm.addColorStop(0, 'rgba(255,200,120,0.9)'); warm.addColorStop(1, 'rgba(255,140,60,0.2)');
    g.fillStyle = warm; g.fillRect(X(x0 + 20), Y(y0 - 74), 66 * k, 42 * k);
    for (let i = 0; i < 4; i++) { g.fillStyle = ['#6a7a3a', '#8a3a2a', '#c8a050', '#5a6a80'][i]; g.beginPath(); g.arc(X(x0 + 30 + i * 15), Y(y0 - 40), 6 * k, 0, Math.PI * 2); g.fill(); }
    // door
    g.fillStyle = '#24160c'; g.beginPath(); g.moveTo(X(x0 + 120), Y(y0)); g.lineTo(X(x0 + 120), Y(y0 - 62)); g.arc(X(x0 + 142), Y(y0 - 62), 22 * k, Math.PI, 0); g.lineTo(X(x0 + 164), Y(y0)); g.fill();
    g.fillStyle = '#d8a83a'; g.beginPath(); g.arc(X(x0 + 157), Y(y0 - 34), 2.4 * k, 0, Math.PI * 2); g.fill();
    // roof with depth and heavy snow
    const roofTop = y0 - hgt - 70;
    g.fillStyle = '#3a1612'; g.beginPath(); g.moveTo(X(x0 + w / 2), Y(roofTop)); g.lineTo(X(x0 + w / 2 + 40), Y(roofTop - 22)); g.lineTo(X(x0 + w + 62), Y(y0 - hgt - 18)); g.lineTo(X(x0 + w + 22), Y(y0 - hgt + 4)); g.closePath(); g.fill();
    const roof = g.createLinearGradient(0, Y(roofTop), 0, Y(y0 - hgt)); roof.addColorStop(0, '#9a3a2a'); roof.addColorStop(1, '#5a1e16');
    g.fillStyle = roof; g.beginPath(); g.moveTo(X(x0 - 22), Y(y0 - hgt + 4)); g.lineTo(X(x0 + w / 2), Y(roofTop)); g.lineTo(X(x0 + w + 22), Y(y0 - hgt + 4)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,8,6,0.5)'; g.lineWidth = 1.2 * k;
    for (let i = 1; i < 6; i++) { const t = i / 6; g.beginPath(); g.moveTo(X(x0 - 22 + (w / 2 + 22) * t), Y(y0 - hgt + 4 - (hgt / 2 + 66) * t * 0.98)); g.lineTo(X(x0 + w + 22 - (w / 2 + 22) * t), Y(y0 - hgt + 4 - (hgt / 2 + 66) * t * 0.98)); g.stroke(); }
    g.fillStyle = '#f2f8fc';
    g.beginPath(); g.moveTo(X(x0 - 26), Y(y0 - hgt + 2)); g.lineTo(X(x0 + w / 2), Y(roofTop - 6)); g.lineTo(X(x0 + w + 26), Y(y0 - hgt + 2));
    for (let i = 12; i >= 0; i--) { const t = i / 12; g.lineTo(X(x0 - 26 + (w + 52) * t), Y(y0 - hgt - 6 - (t < 0.5 ? t : 1 - t) * 120 + (i % 2) * 8)); }
    g.closePath(); g.fill();
    // awning (striped)
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e8dcc0' : '#7a2a22'; g.beginPath(); g.moveTo(X(x0 + 8 + i * 12), Y(y0 - 84)); g.lineTo(X(x0 + 20 + i * 12), Y(y0 - 84)); g.lineTo(X(x0 + 22 + i * 12), Y(y0 - 70)); g.quadraticCurveTo(X(x0 + 16 + i * 12), Y(y0 - 64), X(x0 + 10 + i * 12), Y(y0 - 70)); g.fill(); }
    // crates + barrel
    for (const [cx, s] of [[x0 - 34, 26], [x0 - 12, 20]] as const) {
      g.fillStyle = '#8a6440'; g.fillRect(X(cx), Y(y0 - s), s * k, s * k);
      g.strokeStyle = '#3a2614'; g.lineWidth = 2 * k; g.strokeRect(X(cx), Y(y0 - s), s * k, s * k);
      g.beginPath(); g.moveTo(X(cx), Y(y0 - s)); g.lineTo(X(cx + s), Y(y0)); g.stroke();
      g.fillStyle = '#f2f8fc'; g.fillRect(X(cx - 1), Y(y0 - s - 3), (s + 2) * k, 4 * k);
    }
    this.sign(g, X(x0 + w / 2), Y(y0 - hgt - 26), 'SHOP', k, '#2a1a10', '#e8c070');
    // lantern post (static)
    g.strokeStyle = '#1e140c'; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(X(x0 + w + 20), Y(y0 + 4)); g.lineTo(X(x0 + w + 20), Y(y0 - 70)); g.lineTo(X(x0 + w + 34), Y(y0 - 70)); g.stroke();
  }

  private home(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>, rng: () => number): void {
    const X = f.x, Y = f.y, k = f.k;
    const x0 = 1010, y0 = 600, w = 150, hgt = 170;
    // stone ground floor + timber upper floor, with side face
    g.fillStyle = '#2c3440'; g.beginPath(); g.moveTo(X(x0 + w), Y(y0)); g.lineTo(X(x0 + w + 34), Y(y0 - 20)); g.lineTo(X(x0 + w + 34), Y(y0 - hgt - 14)); g.lineTo(X(x0 + w), Y(y0 - hgt)); g.closePath(); g.fill();
    this.wall(g, X(x0), Y(y0 - 80), w * k, 80 * k, k, '#7d8794', rng, 15);
    const wood = g.createLinearGradient(X(x0), 0, X(x0 + w), 0); wood.addColorStop(0, '#b89a74'); wood.addColorStop(1, '#7a6044');
    g.fillStyle = wood; g.fillRect(X(x0 - 8), Y(y0 - hgt), (w + 16) * k, 92 * k);
    g.strokeStyle = '#3a2818'; g.lineWidth = 5 * k;
    g.strokeRect(X(x0 - 8), Y(y0 - hgt), (w + 16) * k, 92 * k);
    g.beginPath(); g.moveTo(X(x0 - 8), Y(y0 - hgt)); g.lineTo(X(x0 + w / 2), Y(y0 - 80)); g.lineTo(X(x0 + w + 8), Y(y0 - hgt)); g.stroke();
    // windows (lit) with frames
    for (const [wx, wy] of [[x0 + 18, y0 - hgt + 22], [x0 + w - 52, y0 - hgt + 22], [x0 + 22, y0 - 62]] as const) {
      g.fillStyle = '#2a1a0e'; g.fillRect(X(wx - 3), Y(wy - 3), 40 * k, 34 * k);
      const lg = g.createLinearGradient(0, Y(wy), 0, Y(wy + 28)); lg.addColorStop(0, '#ffe2a0'); lg.addColorStop(1, '#ff9a40');
      g.fillStyle = lg; g.fillRect(X(wx), Y(wy), 34 * k, 28 * k);
      g.fillStyle = '#2a1a0e'; g.fillRect(X(wx + 15.5), Y(wy), 3 * k, 28 * k); g.fillRect(X(wx), Y(wy + 12.5), 34 * k, 3 * k);
      g.fillStyle = '#f2f8fc'; g.fillRect(X(wx - 5), Y(wy + 28), 44 * k, 4 * k);
    }
    // door
    g.fillStyle = '#3a2414'; g.beginPath(); g.moveTo(X(x0 + 92), Y(y0)); g.lineTo(X(x0 + 92), Y(y0 - 46)); g.arc(X(x0 + 110), Y(y0 - 46), 18 * k, Math.PI, 0); g.lineTo(X(x0 + 128), Y(y0)); g.fill();
    g.strokeStyle = '#1e120a'; g.lineWidth = 1.2 * k; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(X(x0 + 96 + i * 9), Y(y0)); g.lineTo(X(x0 + 96 + i * 9), Y(y0 - 56)); g.stroke(); }
    // wreath
    g.strokeStyle = '#2f5a2a'; g.lineWidth = 4 * k; g.beginPath(); g.arc(X(x0 + 110), Y(y0 - 40), 7 * k, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#b8302a'; g.beginPath(); g.arc(X(x0 + 110), Y(y0 - 33), 2.5 * k, 0, Math.PI * 2); g.fill();
    // steep roof with side
    const top = y0 - hgt - 110;
    g.fillStyle = '#18323a'; g.beginPath(); g.moveTo(X(x0 + w / 2), Y(top)); g.lineTo(X(x0 + w / 2 + 34), Y(top - 18)); g.lineTo(X(x0 + w + 56), Y(y0 - hgt - 14)); g.lineTo(X(x0 + w + 22), Y(y0 - hgt + 4)); g.closePath(); g.fill();
    const roof = g.createLinearGradient(0, Y(top), 0, Y(y0 - hgt)); roof.addColorStop(0, '#3a6a76'); roof.addColorStop(1, '#1e3e48');
    g.fillStyle = roof; g.beginPath(); g.moveTo(X(x0 - 24), Y(y0 - hgt + 4)); g.lineTo(X(x0 + w / 2), Y(top)); g.lineTo(X(x0 + w + 24), Y(y0 - hgt + 4)); g.closePath(); g.fill();
    // shingles
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let r = 1; r < 9; r++) { const t = r / 9; const yy = top + (y0 - hgt + 4 - top) * t; const half = (w / 2 + 24) * t; for (let sx = -half; sx < half; sx += 12) { g.beginPath(); g.arc(X(x0 + w / 2 + sx + 6), Y(yy), 6 * k, 0, Math.PI); g.fill(); } }
    g.fillStyle = '#f2f8fc';
    g.beginPath(); g.moveTo(X(x0 - 28), Y(y0 - hgt + 2)); g.lineTo(X(x0 + w / 2), Y(top - 6)); g.lineTo(X(x0 + w + 28), Y(y0 - hgt + 2));
    for (let i = 10; i >= 0; i--) { const t = i / 10; g.lineTo(X(x0 - 28 + (w + 56) * t), Y(y0 - hgt - 4 - (t < 0.5 ? t : 1 - t) * 150 + (i % 2) * 10)); }
    g.closePath(); g.fill();
    // chimney
    this.wall(g, X(x0 + w - 40), Y(top + 30), 24 * k, 60 * k, k, '#7a6a5e', rng, 10);
    g.fillStyle = '#f2f8fc'; g.fillRect(X(x0 + w - 43), Y(top + 26), 30 * k, 6 * k);
    // sign on a post
    g.strokeStyle = '#2a1c10'; g.lineWidth = 4 * k; g.beginPath(); g.moveTo(X(x0 - 40), Y(y0 + 4)); g.lineTo(X(x0 - 40), Y(y0 - 70)); g.stroke();
    this.sign(g, X(x0 - 40), Y(y0 - 80), 'HOME', k, '#2a1a10', '#e8c070');
    // snowman-ish lantern stand replaced by a stacked firewood pile
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) { const lx = x0 + w + 16 + j * 12 + i * 6, ly = y0 - 6 - i * 10; g.fillStyle = '#6a4a2c'; g.beginPath(); g.arc(X(lx), Y(ly), 5.5 * k, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c8a070'; g.beginPath(); g.arc(X(lx), Y(ly), 3 * k, 0, Math.PI * 2); g.fill(); }
  }

  private sign(g: CanvasRenderingContext2D, x: number, y: number, text: string, k: number, wood: string, ink: string): void {
    g.save();
    g.font = `700 ${Math.round(20 * k)}px Cinzel, Georgia, serif`;
    const tw = g.measureText(text).width + 34 * k, th = 32 * k;
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 8 * k; g.shadowOffsetY = 3 * k;
    const gr = g.createLinearGradient(0, y - th / 2, 0, y + th / 2); gr.addColorStop(0, mix(wood, '#8a6a48', 0.5)); gr.addColorStop(1, wood);
    g.fillStyle = gr; g.beginPath(); g.roundRect(x - tw / 2, y - th / 2, tw, th, 5 * k); g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = '#c8a060'; g.lineWidth = 1.5 * k; g.beginPath(); g.roundRect(x - tw / 2 + 3 * k, y - th / 2 + 3 * k, tw - 6 * k, th - 6 * k, 3 * k); g.stroke();
    g.fillStyle = '#f2f8fc'; g.beginPath(); g.ellipse(x - tw * 0.2, y - th / 2, tw * 0.3, 4 * k, 0, Math.PI, 0); g.fill();
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, x, y + 1.5 * k);
    g.restore();
  }

  // ------------------------------------------------------------------ animated layers
  private drawLights(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>): void {
    const X = f.x, Y = f.y, k = f.k;
    const flick = (s: number) => 0.85 + Math.sin(this.t * 9 + s) * 0.08 + Math.sin(this.t * 23 + s * 2) * 0.05;
    const glow = (x: number, y: number, r: number, a: number, col = '255,170,80') => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    g.save(); g.globalCompositeOperation = 'lighter';
    // arena torches beside the gate
    for (const d of [-1, 1]) {
      const x = X(700 + d * 62), y = Y(320);
      glow(x, y, 60 * k, 0.35 * flick(d));
      g.fillStyle = `rgba(255,${180 + Math.sin(this.t * 14 + d) * 30},80,0.95)`;
      g.beginPath(); g.ellipse(x, y - 4 * k, 4 * k, (9 + Math.sin(this.t * 17 + d) * 2) * k, 0, 0, Math.PI * 2); g.fill();
    }
    // shop lantern + window glow
    glow(X(424), Y(556), 70 * k, 0.4 * flick(3));
    glow(X(243), Y(574), 60 * k, 0.25 * flick(4));
    // home windows
    for (const [wx, wy] of [[1045, 461], [1125, 461], [1049, 553]]) glow(X(wx), Y(wy), 55 * k, 0.22 * flick(wx));
    g.restore();
    // lantern body
    const lx = X(424), ly = Y(552);
    g.fillStyle = '#1e140c'; g.fillRect(lx - 6 * k, ly - 10 * k, 12 * k, 3 * k);
    g.fillStyle = `rgba(255,${200 + Math.sin(this.t * 11) * 25},120,1)`; g.fillRect(lx - 5 * k, ly - 7 * k, 10 * k, 13 * k);
    g.strokeStyle = '#1e140c'; g.lineWidth = 1.5 * k; g.strokeRect(lx - 5 * k, ly - 7 * k, 10 * k, 13 * k);
    // banners on arena towers
    for (const tx of [530, 840]) {
      // flag hangs from the very top of its pole, with a brass finial
      const x = X(tx) + 1 * k, y = Y(86);
      g.fillStyle = '#d8b060'; g.beginPath(); g.arc(X(tx), Y(84), 2.6 * k, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8a2a22';
      g.beginPath(); g.moveTo(x, y);
      for (let i = 0; i <= 8; i++) g.lineTo(x + i * 4 * k, y + Math.sin(this.t * 4 + i * 0.7 + tx) * 2.5 * k * (i / 8));
      for (let i = 8; i >= 0; i--) g.lineTo(x + i * 4 * k, y + 16 * k + Math.sin(this.t * 4 + i * 0.7 + tx) * 2.5 * k * (i / 8));
      g.closePath(); g.fill();
      g.fillStyle = '#e8c070'; g.beginPath(); g.arc(x + 12 * k, y + 8 * k + Math.sin(this.t * 4 + 2 + tx) * k, 3 * k, 0, Math.PI * 2); g.fill();
    }
  }

  private drawSmoke(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>): void {
    const X = f.x, Y = f.y, k = f.k;
    for (let i = 0; i < 7; i++) {
      const p = ((this.t * 0.18 + i / 7) % 1);
      const x = X(1132 + Math.sin(p * 6 + i) * 10 + p * 40), y = Y(330 - p * 160);
      g.fillStyle = `rgba(200,210,220,${0.32 * (1 - p)})`;
      g.beginPath(); g.arc(x, y, (8 + p * 22) * k, 0, Math.PI * 2); g.fill();
    }
  }

  private drawHero(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>): void {
    g.save();
    g.translate(f.x(880), f.y(527));
    const s = 1.9 * f.k;
    g.scale(s, s);
    g.fillStyle = 'rgba(0,10,30,0.35)'; g.beginPath(); g.ellipse(0, 0, 15, 3.5, 0, 0, Math.PI * 2); g.fill();
    g.translate(0, Math.sin(this.t * 1.6) * 0.3);
    drawCritterBody(g, this.look, { facing: -1, t: this.t, blink: Math.sin(this.t * 1.7) > 0.97 });
    g.restore();
  }

  private drawHover(g: CanvasRenderingContext2D, f: ReturnType<typeof frame>, b: Building): void {
    const r = HOT[b];
    const x = f.x(r.x + r.w / 2), y = f.y(r.y + r.h * 0.55);
    const rad = Math.max(r.w, r.h) * f.k * 0.7;
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(255,220,150,${0.16 + Math.sin(this.t * 4) * 0.04})`); gr.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    g.restore();
  }

  private initSnow(w: number, h: number): void {
    const rng = makeRng(11);
    this.snow = Array.from({ length: Math.round((w * h) / 9000) }, () => ({ x: rng() * w, y: rng() * h, r: 0.6 + rng() * 2.2, s: 18 + rng() * 40, d: rng() * Math.PI * 2 }));
  }

  private drawSnow(g: CanvasRenderingContext2D, w: number, h: number, dt: number): void {
    g.fillStyle = 'rgba(245,250,255,0.85)';
    for (const p of this.snow) {
      p.y += p.s * dt * (0.5 + p.r * 0.3);
      p.x += Math.sin(this.t * 0.8 + p.d) * 12 * dt;
      if (p.y > h + 4) { p.y = -4; p.x = Math.random() * w; }
      g.globalAlpha = 0.35 + p.r * 0.2;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
}
