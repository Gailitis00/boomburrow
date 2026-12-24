/**
 * Weapon effects in a fight: swing arcs, recoil, muzzle flash, smoke, flying shells, pellets and impact sparks.
 * Only pictures: it reads what the battle reports in `weaponEvents` and never changes the fight.
 */
import type { Character } from '../data/types';
import type { WeaponEvent } from '../game/battle';
import { GRIP, hasHeldArt, pawOn, turnPoint, weaponEnd } from './heldWeapons';

type G = CanvasRenderingContext2D;
const INK = '#2a1a2e';
/** Seconds each part of a swing takes: lift, slam, hold, back to the aim. */
const SWING = { lift: 0.07, slam: 0.09, hold: 0.13, back: 0.16 };
const SWING_TIME = SWING.lift + SWING.slam + SWING.hold + SWING.back;
const RAISED = -1.9, DOWN = 0.45;
/** The sparks of a melee hit wait for the weapon to come down. */
const HIT_DELAY = SWING.lift + SWING.slam;
const SHOT_TIME = 0.8, IMPACT_TIME = 0.34;

interface Look { edge: string; mid: string; core: string; shell?: string; pellet?: [string, string]; fire?: boolean }
const PLAIN: Look = { edge: '#ff9a2a', mid: '#ffd83a', core: '#fffbe0', pellet: ['#f2a933', '#ffe9a0'] };
const LOOKS: Record<string, Look> = {
  wrench: { edge: '#a9b6d6', mid: '#e3ecfa', core: '#ffffff' },
  heavy_wrench: { edge: '#1fa39c', mid: '#ffd83a', core: '#fffbe0' },
  hammer: { edge: '#3f86c6', mid: '#a5dcf6', core: '#ffffff' },
  shotgun: { ...PLAIN, shell: '#d2323c' },
  sawed_off: { ...PLAIN, shell: '#d2323c' },
  dragon_shotgun: { edge: '#f2442a', mid: '#ffa52e', core: '#fff3b0', shell: '#f2a933', pellet: ['#f2542a', '#ffd83a'], fire: true },
};
const lookOf = (id: string): Look => LOOKS[id] ?? PLAIN;

interface Move { kind: 'swing' | 'shot'; weaponId: string; t: number; aim: number }
interface Impact { x: number; y: number; r: number; t: number; look: Look; seed: number }
export interface Motion { turn: number; kick: number }
const STILL: Motion = { turn: 0, kick: 0 };

const ease = (t: number) => 1 - (1 - t) ** 3;
const part = (t: number, from: number, long: number) => Math.max(0, Math.min(1, (t - from) / long));

export class WeaponFx {
  private moves = new Map<string, Move>();
  private impacts: Impact[] = [];
  private count = 0;

  /** Take the battle's new events and move everything on. */
  update(events: WeaponEvent[], chars: Character[], dt: number): void {
    for (const m of this.moves.values()) m.t += dt;
    for (const [id, m] of this.moves) if (m.t > (m.kind === 'swing' ? SWING_TIME : SHOT_TIME)) this.moves.delete(id);
    for (const i of this.impacts) i.t += dt;
    this.impacts = this.impacts.filter((i) => i.t < IMPACT_TIME);
    for (const e of events) {
      if (e.kind === 'impact') this.impacts.push({ x: e.x, y: e.y, r: e.melee ? 19 : 10, t: e.melee ? -HIT_DELAY : 0, look: lookOf(e.weaponId), seed: this.count++ });
      else { const c = chars.find((o) => o.id === e.charId); if (c) this.moves.set(c.id, { kind: e.kind, weaponId: e.weaponId, t: 0, aim: c.aimAngle }); }
    }
    events.length = 0;
  }

  /** How far the held weapon is turned from the aim (radians, down is positive) and pushed back (character sizes). */
  motion(charId: string, weaponId: string): Motion {
    const m = this.moves.get(charId);
    if (!m || m.weaponId !== weaponId) return STILL;
    if (m.kind === 'swing') return { turn: swingTurn(m.t), kick: 0 };
    const back = m.t < 0.05 ? m.t / 0.05 : 1 - ease(part(m.t, 0.05, 0.3));
    return { turn: -0.22 * back, kick: 0.3 * back };
  }

  /** Arcs, flashes and shells. The canvas is at the shooter's arm, not turned to the aim yet. */
  drawMove(g: G, charId: string, s: number): void {
    const m = this.moves.get(charId);
    if (!m) return;
    const end = weaponEnd(m.weaponId, s), look = lookOf(m.weaponId);
    const at = turnPoint(m.weaponId), paw = pawOn(m.weaponId);
    g.save(); g.translate(at.x * s, at.y * s); g.rotate(-m.aim); g.lineJoin = 'round'; g.lineCap = 'round';
    if (m.kind === 'swing') { g.translate(paw.x * s, paw.y * s); arc(g, m.t, Math.hypot(end.x - paw.x * s, end.y - paw.y * s) + s * 0.25, s, look); }
    else shot(g, m, end, s * (hasHeldArt(m.weaponId) ? 0.72 : 1), look); // flash and smoke to the scale of the guns
    g.restore();
  }

  /** Sparks where something was hit, in the world. */
  drawImpacts(g: G): void {
    for (const i of this.impacts) {
      if (i.t < 0) continue;
      const t = i.t / IMPACT_TIME, r = i.r * (0.55 + 0.45 * ease(Math.min(1, t * 2.5))), fade = 1 - part(t, 0.55, 0.45);
      g.save(); g.translate(i.x, i.y); g.lineJoin = 'round'; g.globalAlpha = fade;
      // chunky sparks thrown outwards
      for (let k = 0; k < 5; k++) {
        const a = k * 2.4 + i.seed, d = i.r * (0.7 + 1.1 * ease(t)), z = i.r * 0.24 * (1 - t * 0.7);
        g.save(); g.rotate(a); g.translate(d, 0);
        g.beginPath(); g.moveTo(z * 1.7, 0); g.lineTo(0, z * 0.75); g.lineTo(-z * 1.7, 0); g.lineTo(0, -z * 0.75); g.closePath();
        paint(g, k % 2 ? i.look.mid : i.look.edge, 2.4); g.restore();
      }
      if (t < 0.7) {
        g.rotate(i.seed);
        star(g, r, 0.52, 8); paint(g, i.look.edge, 3);
        star(g, r * 0.68, 0.55, 8); g.fillStyle = i.look.mid; g.fill();
        star(g, r * 0.36, 0.6, 8); g.fillStyle = i.look.core; g.fill();
      }
      g.restore();
    }
  }
}

/** The battle starts a shot close to the body: its pellets stay hidden until they are out of the barrel. */
export const insideBarrel = (weaponId: string, s: number, travelled: number): boolean => hasHeldArt(weaponId) && travelled < weaponEnd(weaponId, s).x + (0.2 + GRIP.x) * s - (s + 8);

/** One pellet, flying right. */
export function drawPellet(g: G, weaponId: string, small = false): void {
  const look = lookOf(weaponId), [dark, light] = look.pellet ?? PLAIN.pellet!, r = small ? 3 : 4;
  g.lineJoin = 'round';
  if (look.fire) {
    g.beginPath(); g.moveTo(-r * 5, 0); g.quadraticCurveTo(-r * 1.6, -r * 0.5, -r * 0.6, -r * 1.35); g.arc(0, 0, r * 1.35, -2.1, 2.1); g.quadraticCurveTo(-r * 1.6, r * 0.5, -r * 5, 0); g.closePath();
    paint(g, dark, 2.4);
    g.beginPath(); g.moveTo(-r * 2.6, 0); g.lineTo(0, -r * 0.8); g.arc(0, 0, r * 0.8, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fillStyle = light; g.fill();
    return;
  }
  g.beginPath(); g.moveTo(-r * 4, 0); g.lineTo(0, -r * 0.8); g.lineTo(0, r * 0.8); g.closePath(); g.globalAlpha *= 0.75; g.fillStyle = light; g.fill(); g.globalAlpha /= 0.75;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); paint(g, dark, 2.4);
  g.beginPath(); g.arc(-r * 0.2, -r * 0.3, r * 0.45, 0, Math.PI * 2); g.fillStyle = light; g.fill();
}

// ---------------------------------------------------------------- shapes

/** Outline first, colour on top, so the line stays outside the shape. */
function paint(g: G, fill: string, line: number): void { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); g.fillStyle = fill; g.fill(); }

function star(g: G, r: number, inner: number, points: number): void {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = (i * Math.PI) / points, d = i % 2 ? r * inner : r * (i % 4 ? 0.8 : 1); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  g.closePath();
}

function swingTurn(t: number): number {
  if (t < SWING.lift) return RAISED * ease(t / SWING.lift);
  const down = part(t, SWING.lift, SWING.slam);
  if (down < 1) return RAISED + (DOWN - RAISED) * down * down;
  return DOWN * (1 - ease(part(t, SWING.lift + SWING.slam + SWING.hold, SWING.back)));
}

/** The trail behind a swing: thin at the start, thick at the weapon. */
function arc(g: G, t: number, r: number, s: number, look: Look): void {
  if (t < SWING.lift) return;
  const tail = part(t, SWING.lift + SWING.slam * 0.7, SWING.hold + SWING.back), to = t < SWING.lift + SWING.slam ? swingTurn(t) : DOWN, from = RAISED + (DOWN - RAISED) * ease(tail) * 0.95;
  if (to - from < 0.08) return;
  const band = (width: number, a0: number) => {
    const n = 16; g.beginPath();
    for (let i = 0; i <= n; i++) { const a = a0 + ((to - a0) * i) / n; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    for (let i = n; i >= 0; i--) { const a = a0 + ((to - a0) * i) / n, d = r - width * (i / n) ** 0.8; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    g.closePath();
  };
  g.globalAlpha = 1 - part(tail, 0.6, 0.4) * 0.6;
  band(s * 1.15, from); paint(g, look.edge, s * 0.18);
  band(s * 0.72, from + (to - from) * 0.15); g.fillStyle = look.mid; g.fill();
  band(s * 0.3, from + (to - from) * 0.3); g.fillStyle = look.core; g.fill();
}

function shot(g: G, m: Move, end: { x: number; y: number }, s: number, look: Look): void {
  const t = m.t, down = { x: -Math.sin(m.aim), y: Math.cos(m.aim) }; // straight down on the screen, seen from the turned weapon
  // smoke: rings of ink first, then the fills, so the puffs melt into one cloud
  const smoke = part(t, 0.06, SHOT_TIME - 0.06);
  if (smoke > 0 && smoke < 1) {
    const puffs = [0, 1, 2].map((i) => { const go = ease(smoke) * s * (0.7 + i * 0.55); return { x: end.x + go + i * s * 0.2 - down.x * smoke * s, y: end.y + (i % 2 ? 0.28 : -0.12) * s - down.y * smoke * s, r: s * (0.5 - i * 0.07) * Math.sin(Math.PI * Math.min(1, smoke * 0.9 + 0.12)) }; });
    g.globalAlpha = 1 - part(smoke, 0.65, 0.35);
    g.fillStyle = INK; for (const p of puffs) { g.beginPath(); g.arc(p.x, p.y, p.r + s * 0.1, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#d5c8de'; for (const p of puffs) { g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffffff'; for (const p of puffs) { g.beginPath(); g.arc(p.x - p.r * 0.2, p.y - p.r * 0.25, p.r * 0.62, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  }
  // an empty shell hops out of the side
  if (look.shell && t < 0.55) {
    const f = t, x = end.x * 0.42 - s * 4 * f, y = -s * 0.5 - s * 5 * f, fall = s * 24 * f * f;
    g.save(); g.translate(x + down.x * fall, y + down.y * fall); g.rotate(-t * 16);
    g.beginPath(); g.roundRect(-s * 0.3, -s * 0.15, s * 0.6, s * 0.3, s * 0.06); paint(g, look.shell, s * 0.18);
    g.fillStyle = '#ffd83a'; g.fillRect(-s * 0.3, -s * 0.15, s * 0.2, s * 0.3); g.restore();
  }
  // flash, or a breath of fire
  const long = look.fire ? 0.34 : 0.13;
  if (t < long) {
    const grow = ease(Math.min(1, t / (long * 0.35))), shrink = 1 - part(t, long * 0.55, long * 0.45) * 0.75, k = grow * shrink;
    g.save(); g.translate(end.x - s * 0.45, end.y); g.scale(k * (look.fire ? 1.5 : 1), k);
    flame(g, s * 2.3, s * 1.1); paint(g, look.edge, s * 0.17);
    flame(g, s * 1.65, s * 0.72); g.fillStyle = look.mid; g.fill();
    flame(g, s * 1.05, s * 0.36); g.fillStyle = look.core; g.fill();
    g.restore();
  }
}

/** A jagged burst from 0,0 to the right. */
function flame(g: G, long: number, half: number): void {
  const pts: [number, number][] = [[0, -0.22], [0.3, -0.62], [0.38, -1], [0.55, -0.6], [0.86, -0.72], [0.74, -0.28], [1, 0], [0.74, 0.28], [0.86, 0.72], [0.55, 0.6], [0.38, 1], [0.3, 0.62], [0, 0.22]];
  g.beginPath(); for (const [x, y] of pts) g.lineTo(x * long, y * half); g.closePath();
}
