/** Oil barrels, burning puddles and floating oil. Pictures only: it reads the battle and never changes it. */
import type { Battle } from '../game/battle';
import { beingPlaced, type BarrelSpot, type Oil, type OilBarrel } from '../game/oilBarrels';
import type { Character } from '../data/types';
import { BARREL } from '../physics/barrelSettings';
import { drawBarrelArt } from './heldWeapons';
import { contactShadow, pop } from './pop';

type G = CanvasRenderingContext2D;
const INK = '#2a1a2e', OIL = '#1f1530', SHEEN = '#6a5a92';
/** The drum's half width and half height; it rolls as a circle and is lifted so its corners stay above the ground. */
const HALF = { w: 12.5, h: 17.5 };
/** Middle of the carried barrel above the feet (as oil_barrel.match.svg is held), and how far it is hoisted up before it goes down. */
const CARRIED = 24, HOIST = 12;
/** Straightening up again once it stands, seconds. */
const RISE = 0.24;

/** Someone putting a barrel down. `dy`: how far the hands are from the carrying height, `dip`: how deep they bend (0 to 1), `free`: how much of the next weapon is out. */
export interface PutDown { dy: number; dip: number; free: number }

/** Height over the carrying height while `p` goes from 0 to 1: up a little, then down by `drop`. */
function hoist(p: number, drop: number): number {
  if (p < 0.45) return -HOIST * (1 - (1 - p / 0.45) ** 2);
  return -HOIST + (HOIST + drop) * ((p - 0.45) / 0.55) ** 2;
}
const progress = (o: OilBarrel) => 1 - Math.min(1, o.down / BARREL.placeTime);

export class OilView {
  /** the angle each barrel is drawn at: it settles smoothly when it comes to rest */
  private turn = new Map<number, number>();
  /** who is putting a barrel down, and the seconds since it stood */
  private placers = new Map<string, number>();

  update(b: Battle, dt: number): void {
    for (const [id, t] of this.placers) if (t + dt > RISE) this.placers.delete(id); else this.placers.set(id, t + dt);
    for (const o of b.barrels) if (o.down > 0) this.placers.set(o.ownerId, 0);
    const now = new Set<number>();
    for (const o of b.barrels) {
      now.add(o.id);
      const shown = this.turn.get(o.id) ?? o.a, to = o.rest ? o.a + o.slope : o.a;
      this.turn.set(o.id, o.rest ? shown + (to - shown) * Math.min(1, dt * 12) : to);
    }
    for (const id of this.turn.keys()) if (!now.has(id)) this.turn.delete(id);
  }

  /** How this character stands while putting a barrel down, or undefined. */
  putDown(b: Battle, c: Character): PutDown | undefined {
    const t = this.placers.get(c.id);
    if (t === undefined) return undefined;
    const o = beingPlaced(b, c), drop = CARRIED - HALF.h;
    if (!o) { const up = t / RISE; return { dy: drop, dip: (1 - up) ** 2, free: up }; }
    const p = progress(o);
    return { dy: hoist(p, drop), dip: p < 0.45 ? -0.35 * Math.sin((p / 0.45) * Math.PI) : ((p - 0.45) / 0.55) ** 2, free: 0 };
  }

  drawBarrels(g: G, b: Battle, time: number): void {
    for (const o of b.barrels) if (!(o.down > 0 && b.char(o.ownerId))) this.drawBarrel(g, b, o, time);
  }

  /** Barrels on their way down, in front of whoever holds them. */
  drawInHands(g: G, b: Battle): void {
    for (const o of b.barrels) {
      const c = o.down > 0 ? b.char(o.ownerId) : undefined;
      if (!c) continue;
      const p = progress(o), carried = c.y - CARRIED, stands = o.y + BARREL.size - HALF.h;
      g.save(); g.translate(o.x, carried + hoist(p, stands - carried)); g.rotate(-0.14 * c.facing * Math.sin(p * Math.PI));
      pop(g, 0, 0, 30, (q) => { drawBarrelArt(q, 'normal'); }); g.restore();
    }
  }

  private drawBarrel(g: G, b: Battle, o: OilBarrel, time: number): void {
    const a = this.turn.get(o.id) ?? o.a, lean = o.rest ? a - o.slope : a;
    const lift = Math.abs(Math.cos(lean)) * HALF.h + Math.abs(Math.sin(lean)) * HALF.w - BARREL.size;
    const lit = o.fuse > 0 && (!o.burning || Math.floor(time * 14) % 2 === 0);
    contactShadow(g, o.x, o.y + BARREL.size, HALF.w * 1.5, b.isSolid);
    g.save(); g.translate(o.x + Math.sin(o.slope) * lift, o.y - Math.cos(o.slope) * lift);
    if (o.fuse > 0) {
      const glow = g.createRadialGradient(0, 0, 6, 0, 0, 44);
      glow.addColorStop(0, `rgba(255,110,40,${lit ? 0.75 : 0.35})`); glow.addColorStop(1, 'rgba(255,60,20,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(0, 0, 44, 0, Math.PI * 2); g.fill();
      if (o.burning) { const k = 1 + 0.08 * Math.sin(time * 40); g.scale(k, k); }
    }
    g.rotate(a);
    pop(g, 0, 0, 30, (p) => { drawBarrelArt(p, lit ? 'hot' : o.dented ? 'leaking' : 'normal'); });
    g.restore();
    // a leaking barrel keeps dripping
    if (o.dented && o.rest) {
      g.fillStyle = INK; g.beginPath(); g.ellipse(o.x + 5, o.y + BARREL.size, 13, 3, o.slope, 0, Math.PI * 2); g.fill();
      g.fillStyle = SHEEN; g.beginPath(); g.ellipse(o.x + 2, o.y + BARREL.size - 0.6, 5, 1, o.slope, 0, Math.PI * 2); g.fill();
    }
  }

  drawLand(g: G, b: Battle, time: number): void { for (const oil of b.oils) drawOil(g, oil, false, time); }
  /** Floating oil goes over the water. */
  drawFloating(g: G, b: Battle, time: number): void { for (const oil of b.oils) drawOil(g, oil, true, time); }
}

function drawOil(g: G, oil: Oil, floating: boolean, time: number): void {
  // neighbouring spots make one puddle; a hole in between splits it
  const runs: { x: number; y: number }[][] = [];
  for (const p of oil.pts) {
    if (p.f !== floating) continue;
    const last = runs.at(-1)?.at(-1), y = p.y + (floating ? Math.sin(p.x / 60 + time * 2) * 2.5 : 0);
    if (last && p.x - last.x < 12 && Math.abs(p.y - last.y) < 30) runs.at(-1)!.push({ x: p.x, y }); else runs.push([{ x: p.x, y }]);
  }
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  for (const run of runs) {
    const line = () => { g.beginPath(); g.moveTo(run[0].x, run[0].y); for (const p of run) g.lineTo(p.x, p.y); if (run.length === 1) g.lineTo(run[0].x + 0.1, run[0].y); };
    line(); g.strokeStyle = INK; g.lineWidth = 11; g.stroke();
    g.strokeStyle = oil.lit ? '#5a1a2a' : OIL; g.lineWidth = 7; g.stroke();
    g.strokeStyle = oil.lit ? '#ff8a2a' : SHEEN; g.lineWidth = 1.8; g.setLineDash([9, 13]); g.lineDashOffset = floating ? time * 6 : 0;
    g.save(); g.translate(0, -1.6); line(); g.stroke(); g.restore(); g.setLineDash([]);
  }
  if (oil.lit) {
    const pts = runs.flat(), low = oil.turns <= 1 ? 0.7 : 1; // smaller in the last round, so you can see it is about to end
    if (pts.length) {
      const mid = pts[Math.floor(pts.length / 2)], r = Math.max(30, (pts.at(-1)!.x - pts[0].x) * 0.65);
      const glow = g.createRadialGradient(mid.x, mid.y - 10, 4, mid.x, mid.y - 10, r);
      glow.addColorStop(0, `rgba(255,150,50,${0.45 * low})`); glow.addColorStop(1, 'rgba(255,80,20,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(mid.x, mid.y - 10, r, 0, Math.PI * 2); g.fill();
    }
    const flames = pts.filter((_, i) => i % 2 === 0).map((p, i) => ({ ...p, i, h: (21 + (i % 3) * 7 + Math.sin(time * 10 + i * 1.9) * 5) * low }));
    // rings of ink first, then the colours, so the flames melt into one fire
    for (const [color, k, grow] of [[INK, 1, 2.6], ['#f2442a', 1, 0], ['#ff9a2a', 0.72, 0], ['#fff3b0', 0.4, 0]] as const) {
      g.fillStyle = color; g.strokeStyle = color; g.lineWidth = grow * 2;
      for (const f of flames) { flame(g, f.x, f.y + 1, 9.5 * k, f.h * k, Math.sin(time * 7 + f.i * 2.3) * 4 * k); g.fill(); if (grow) g.stroke(); }
    }
  }
  g.restore();
}

function flame(g: G, x: number, y: number, w: number, h: number, sway: number): void {
  g.beginPath(); g.moveTo(x - w, y - h * 0.18);
  g.bezierCurveTo(x - w, y - h * 0.55, x - w * 0.2 + sway * 0.4, y - h * 0.6, x + sway, y - h);
  g.bezierCurveTo(x + w * 0.4 + sway * 0.3, y - h * 0.62, x + w, y - h * 0.5, x + w, y - h * 0.18);
  g.bezierCurveTo(x + w, y + 2, x - w, y + 2, x - w, y - h * 0.18); g.closePath();
}

/** The spot on the ground where the barrel in hand goes: white if it may stand there, red if not. */
export function drawMark(g: G, s: BarrelSpot, time: number): void {
  g.save(); g.translate(s.x, s.y + BARREL.size);
  g.beginPath(); g.ellipse(0, 0, HALF.w + 6, 5, 0, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(42,26,46,0.7)'; g.lineWidth = 5; g.stroke();
  g.setLineDash([7, 5]); g.lineDashOffset = -time * 14; g.strokeStyle = s.ok ? '#ffffff' : '#ff4a4a'; g.lineWidth = 2.6; g.stroke();
  g.restore();
}
