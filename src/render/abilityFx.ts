/**
 * Pictures of the chest items' abilities: leaves for Nature's Mend, the blue light around the Lantern and on mines and
 * traps, the phoenix and the flash of Rebirth, and the green flames of Ghost Fire. Only pictures: nothing here changes the fight.
 */
import type { Character } from '../data/types';
import type { AbilityEvent } from '../game/chestAbilities';
import type { Hazard } from '../game/battle';
import { CHEST_ITEMS } from '../data/chestItemSettings';

type G = CanvasRenderingContext2D;
const INK = '#2a1a2e';
const MEND_TIME = 1.5, REBIRTH_TIME = 1.25, FLASH_TIME = 0.28;
const LEAVES = 9;

const LEAF = typeof Path2D === 'undefined' ? null : new Path2D('M0 -8C6 -4 6 4 0 9C-6 4 -6 -4 0 -8Z');
/** a phoenix seen from the front, wings up, about 200 units wide */
const BIRD = typeof Path2D === 'undefined' ? null : new Path2D('M0 74C-16 58 -18 42 -11 28C-38 40 -72 30 -98 -28C-82 -18 -72 -18 -66 -22C-80 -34 -88 -52 -88 -74C-70 -46 -46 -32 -26 -22C-20 -34 -16 -44 -16 -54C-15 -68 15 -68 16 -54C16 -44 20 -34 26 -22C46 -32 70 -46 88 -74C88 -52 80 -34 66 -22C72 -18 82 -18 98 -28C72 30 38 40 11 28C18 42 16 58 0 74Z');

interface Fx { e: AbilityEvent; t: number }

export class AbilityFx {
  private list: Fx[] = [];

  update(events: AbilityEvent[], dt: number): void {
    for (const f of this.list) f.t += dt;
    this.list = this.list.filter((f) => f.t < (f.e.kind === 'mend' ? MEND_TIME : REBIRTH_TIME));
    for (const e of events) this.list.push({ e, t: 0 });
    events.length = 0;
  }

  /** In the world, over the characters. */
  draw(g: G, chars: Character[]): void {
    for (const f of this.list) {
      if (f.e.kind === 'rebirth') drawRebirth(g, f.e.x, f.e.y, f.t);
      else { const c = chars.find((o) => o.id === f.e.charId); drawLeaves(g, c?.x ?? f.e.x, c?.y ?? f.e.y, f.t); }
    }
  }

  /** Over the whole screen. */
  drawFlash(g: G, w: number, h: number): void {
    const f = this.list.find((o) => o.e.kind === 'rebirth' && o.t < FLASH_TIME);
    if (!f) return;
    g.fillStyle = `rgba(255,226,150,${(0.6 * (1 - f.t / FLASH_TIME)).toFixed(3)})`;
    g.fillRect(0, 0, w, h);
  }
}

function drawLeaves(g: G, x: number, y: number, t: number): void {
  if (!LEAF) return;
  for (let i = 0; i < LEAVES; i++) {
    const u = (t - i * 0.05) / (MEND_TIME - LEAVES * 0.05);
    if (u <= 0 || u >= 1) continue;
    const a = i * 2.4 + u * 4.5, r = 13 + (i % 3) * 5;
    g.save();
    g.translate(x + Math.cos(a) * r, y - 4 - u * 48 - (i % 4) * 4);
    g.rotate(a * 1.3); g.scale(0.62, 0.62);
    g.globalAlpha = Math.min(1, u * 8, (1 - u) * 3);
    g.fillStyle = i % 2 ? '#7cc643' : '#b6e65a'; g.fill(LEAF);
    g.strokeStyle = INK; g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke(LEAF);
    g.restore();
  }
}

/** A phoenix of flames that shoots up out of the wearer, over a ring as wide as the blast. */
function drawRebirth(g: G, x: number, y: number, t: number): void {
  if (!BIRD) return;
  const u = t / REBIRTH_TIME, out = 1 - (1 - Math.min(1, u * 2.4)) ** 3, fade = Math.min(1, (1 - u) * 2.2), R = CHEST_ITEMS.phoenix.radius;
  g.save(); g.translate(x, y); g.lineJoin = 'round';
  const glow = g.createRadialGradient(0, 0, 6, 0, 0, R * (0.4 + out * 0.6));
  glow.addColorStop(0, `rgba(255,236,150,${0.75 * fade})`); glow.addColorStop(0.55, `rgba(255,140,40,${0.42 * fade})`); glow.addColorStop(1, 'rgba(240,70,30,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
  // tongues of fire thrown out to the edge
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2, d = R * out * (0.82 + (i % 3) * 0.09), s = 15 * fade * (0.8 + (i % 2) * 0.4);
    g.save(); g.rotate(a); g.translate(d, 0); g.globalAlpha = fade;
    const tongue = new Path2D(`M${-s * 1.6} 0Q${-s * 0.2} ${-s * 0.75} ${s} 0Q${-s * 0.2} ${s * 0.75} ${-s * 1.6} 0Z`);
    g.fillStyle = i % 2 ? '#ff9d3c' : '#ffd84a'; g.fill(tongue); g.strokeStyle = '#a81f4a'; g.lineWidth = 2; g.stroke(tongue);
    g.restore();
  }
  const beat = 1 + Math.sin(t * 16) * 0.07, k = (0.25 + out * 0.6);
  g.globalAlpha = fade; g.translate(0, -34 * out - u * 46); g.scale(k * beat, k * (2 - beat));
  g.strokeStyle = INK; g.lineWidth = 11; g.stroke(BIRD);
  g.fillStyle = '#ee4a2b'; g.fill(BIRD);
  g.save(); g.translate(0, 6); g.scale(0.74, 0.74); g.fillStyle = '#ff9d3c'; g.fill(BIRD); g.restore();
  g.save(); g.translate(0, 12); g.scale(0.42, 0.5); g.fillStyle = '#ffec9a'; g.fill(BIRD); g.restore();
  g.fillStyle = INK; g.beginPath(); g.arc(-6, -50, 2.8, 0, Math.PI * 2); g.arc(6, -50, 2.8, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffec9a'; g.beginPath(); g.moveTo(-5, -44); g.lineTo(5, -44); g.lineTo(0, -34); g.closePath(); g.fill();
  g.restore();
}

/** The Lantern's light around whoever holds it; it breathes. Drawn behind the character. */
export function drawLanternGlow(g: G, x: number, y: number, size: number, time: number): void {
  const r = size * (3.3 + Math.sin(time * 2.2) * 0.22), gr = g.createRadialGradient(x, y, size * 0.4, x, y, r);
  gr.addColorStop(0, 'rgba(120,205,255,0.62)'); gr.addColorStop(0.5, 'rgba(90,180,255,0.3)'); gr.addColorStop(1, 'rgba(80,160,255,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

const OUTLINE = typeof Path2D === 'undefined' ? null : { barrel: new Path2D('M-13 2Q-17 -14 -13 -31H13Q17 -14 13 2Z'), mine: new Path2D('M-15 2Q-16 -13 -9 -15L0 -20L9 -15Q16 -13 15 2Z') };

/** Mines and traps in the Lantern's light: a soft blue outline, on top of whatever covers them. */
export function drawTrapOutline(g: G, h: Hazard, time: number): void {
  if (!OUTLINE) return;
  const a = 0.72 + 0.28 * Math.sin(time * 3 + h.x), path = OUTLINE[h.kind];
  g.save(); g.translate(h.x, h.y); g.lineJoin = 'round';
  g.strokeStyle = `rgba(90,185,255,${0.22 * a})`; g.lineWidth = 13; g.stroke(path);
  g.strokeStyle = `rgba(110,205,255,${0.4 * a})`; g.lineWidth = 7; g.stroke(path);
  g.strokeStyle = `rgba(205,242,255,${a})`; g.lineWidth = 2.4; g.stroke(path);
  g.restore();
}

/** Green flames on someone burning with Ghost Fire. (x, y) is where they stand. */
export function drawGhostFlames(g: G, x: number, y: number, size: number, time: number): void {
  g.save(); g.lineJoin = 'round';
  for (const i of [-2, 2, -1, 1, 0]) {
    const h = size * (1.5 - Math.abs(i) * 0.22 + Math.sin(time * 11 + i * 2.1) * 0.2), w = size * 0.27, lean = Math.sin(time * 7 + i) * size * 0.16;
    const tongue = (k: number) => new Path2D(`M${-w * k} 0C${-w * 1.3 * k} ${-h * 0.4 * k} ${lean * 0.3 * k} ${-h * 0.55 * k} ${lean * k} ${-h * k}C${w * 0.5 * k} ${-h * 0.6 * k} ${w * 1.4 * k} ${-h * 0.35 * k} ${w * k} 0Z`);
    g.save(); g.translate(x + i * size * 0.4, y); g.globalAlpha = 0.86;
    g.strokeStyle = '#177a6a'; g.lineWidth = 2.4; g.stroke(tongue(1));
    g.fillStyle = '#3fd070'; g.fill(tongue(1)); g.fillStyle = '#d4ff9c'; g.fill(tongue(0.55));
    g.restore();
  }
  g.restore();
}
