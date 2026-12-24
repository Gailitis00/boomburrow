/**
 * How the grappling hook looks: the chunky rope and its sag, the iron hook, dust where it sticks, the speed lines,
 * the aim line, and the hanging pose. It only watches the fight and never changes it.
 */
import type { Character } from '../data/types';
import type { TerrainMask } from '../terrain/mask';
import { PIVOT, type Pose } from '../anim/characterAnim';
import { SVG_R } from './svgCritters';
import { aimHook, ropePath } from '../physics/rope';
import { ROPE } from '../physics/ropeSettings';

const INK = '#2a1a2e', ROPE_LIGHT = '#e8b96a', ROPE_DARK = '#b9803f';
interface Pt { x: number; y: number }
interface Puff extends Pt { vx: number; vy: number; r: number; age: number; life: number }
interface Streak extends Pt { ux: number; uy: number; len: number; w: number; age: number }
interface Seen {
  attached: boolean; flying: boolean; since: number;
  /** body turn while hanging and its speed, radians on screen */
  turn: number; turnV: number;
  /** how far the legs trail behind the swing, -1 to 1 */
  legs: number; legsV: number;
  hang: number; streakT: number;
  hook: Pt; back?: Pt & { t: number };
}
const STREAK_LIFE = 0.28, REEL_BACK = 0.18;
/** hands this far from the middle of the body, in body radii */
const REACH = 1.5;

export class RopeView {
  private seen = new Map<string, Seen>();
  private puffs: Puff[] = [];
  private streaks: Streak[] = [];

  private of(c: Character): Seen {
    let s = this.seen.get(c.id);
    if (!s) this.seen.set(c.id, s = { attached: false, flying: false, since: 0, turn: 0, turnV: 0, legs: 0, legsV: 0, hang: 0, streakT: 0, hook: { x: 0, y: 0 } });
    return s;
  }

  update(chars: Character[], dt: number): void {
    for (const c of chars) {
      const s = this.of(c), attached = c.alive && c.rope?.state === 'attached', flying = c.alive && c.rope?.state === 'flying';
      s.since += dt;
      if (attached && !s.attached) { s.since = 0; this.dust(c.rope!.anchors[0]); s.turn = clampTurn(this.pull(c)) * 0.4; s.turnV = 0; }
      if (s.back && (s.back.t += dt) > REEL_BACK) s.back = undefined;
      if (!c.rope && (s.attached || s.flying) && c.alive) s.back = { ...s.hook, t: 0 };
      if (c.rope) s.hook = { x: c.rope.hx, y: c.rope.hy };
      s.attached = attached; s.flying = flying;

      s.hang = attached ? Math.min(1, s.hang + dt / 0.12) : Math.max(0, s.hang - dt / 0.16);
      if (attached) {
        // the body follows the rope and the legs follow the body, each a little late
        const step = Math.min(dt, 1 / 30);
        s.turnV += ((clampTurn(this.pull(c)) - s.turn) * 260 - s.turnV * 22) * step; s.turn += s.turnV * step;
        const drag = Math.max(-1, Math.min(1, -c.vx / 520));
        s.legsV += ((drag - s.legs) * 90 - s.legsV * 9) * step; s.legs += s.legsV * step;
      }

      // speed lines on the rope and in the flight after it
      const v = Math.hypot(c.vx, c.vy);
      if (c.alive && !c.grounded && (attached || c.releasedAt !== undefined) && v > ROPE.fastSpeed) {
        s.streakT -= dt * (v / ROPE.fastSpeed);
        while (s.streakT <= 0) {
          s.streakT += 0.03;
          const ux = c.vx / v, uy = c.vy / v, side = (Math.random() - 0.5) * 2.4 * c.look.size, back = c.look.size * (0.9 + Math.random());
          this.streaks.push({ x: c.x - uy * side - ux * back, y: c.y - c.look.size + ux * side - uy * back, ux, uy, len: 26 + v * 0.07 * (0.6 + Math.random() * 0.6), w: 3.5 + Math.random() * 3, age: 0 });
        }
      }
    }
    for (const p of this.puffs) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 4 * dt; p.vy *= 1 - 4 * dt; }
    this.puffs = this.puffs.filter((p) => p.age < p.life);
    for (const k of this.streaks) k.age += dt;
    this.streaks = this.streaks.filter((k) => k.age < STREAK_LIFE);
  }

  /** Turn that points the character's head along the rope, 0 = hanging straight down. */
  private pull(c: Character): number {
    const a = c.rope!.anchors[c.rope!.anchors.length - 1];
    return Math.atan2(a.x - c.x, c.y - c.look.size - a.y);
  }

  private dust(at: Pt): void {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random(), v = 30 + Math.random() * 45;
      this.puffs.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + Math.random() * 3.5, age: 0, life: 0.35 + Math.random() * 0.2 });
    }
  }

  /** Both hands on the rope, the body turned along it and the legs trailing the swing. */
  pose(c: Character, p: Pose | undefined): Pose | undefined {
    const s = this.seen.get(c.id);
    if (!p || !s || s.hang <= 0) return p;
    const m = s.hang, f = c.facing;
    const turn = s.turn * f * m; // in the character's own mirrored space
    p.spin += turn;
    p.bareHands = m > 0.5;
    if (c.rope?.state !== 'attached') return p;
    const rope = this.pull(c) * f - turn, reach = REACH * SVG_R;
    // where the rope crosses above the head, seen from the turned body
    const grip = (up: number, dx: number) => ({ x: PIVOT.middle.x + Math.sin(rope) * reach * up + dx, y: PIVOT.middle.y - Math.cos(rope) * reach * up });
    const lo = grip(0.92, -5), hi = grip(1.2, 5), climb = Math.sin(ropeLen(c) * 0.09) * 5;
    p.handFront = { x: lerp(p.handFront.x, lo.x - PIVOT.handFront.x, m), y: lerp(p.handFront.y, lo.y - PIVOT.handFront.y + climb, m), r: 0.5 * m };
    p.handBack = { x: lerp(p.handBack.x, hi.x - PIVOT.handBack.x, m), y: lerp(p.handBack.y, hi.y - PIVOT.handBack.y - climb, m), r: -0.5 * m };
    const trail = s.legs * f * 34 * m;
    p.footNear = { x: p.footNear.x + trail + 5 * m, y: p.footNear.y + (10 - Math.abs(trail) * 0.25) * m, r: -trail * 0.02 };
    p.footFar = { x: p.footFar.x + trail * 0.75 - 7 * m, y: p.footFar.y + (3 - Math.abs(trail) * 0.35) * m, r: -trail * 0.026 };
    p.tail += s.legs * f * 0.35 * m;
    return p;
  }

  // ------------------------------------------------------------------ drawing

  /** Behind the characters. */
  drawBehind(g: CanvasRenderingContext2D, chars: Character[]): void {
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const k of this.streaks) {
      const u = 1 - k.age / STREAK_LIFE;
      g.globalAlpha = u * 0.85;
      // a wedge: thick near the character, thin at the end
      const nx = -k.uy * k.w * 0.5 * u, ny = k.ux * k.w * 0.5 * u;
      g.beginPath(); g.moveTo(k.x + nx, k.y + ny); g.lineTo(k.x - nx, k.y - ny); g.lineTo(k.x - k.ux * k.len, k.y - k.uy * k.len); g.closePath();
      g.strokeStyle = 'rgba(42,26,46,0.75)'; g.lineWidth = 2.4; g.stroke();
      g.fillStyle = '#fff'; g.fill();
    }
    g.globalAlpha = 1;
    for (const c of chars) {
      if (!c.alive) continue;
      const s = this.seen.get(c.id);
      if (c.rope) this.drawRope(g, c, s);
      else if (s?.back) {
        // the loose end whips back to the character
        const u = 1 - s.back.t / REEL_BACK, from = { x: c.x, y: c.y - c.look.size };
        const end = { x: lerp(from.x, s.back.x, u), y: lerp(from.y, s.back.y, u) };
        strokeRope(g, [end, from], 14 * u);
        drawHook(g, end, Math.atan2(end.y - from.y, end.x - from.x), 0);
      }
    }
    g.restore();
  }

  private drawRope(g: CanvasRenderingContext2D, c: Character, s: Seen | undefined): void {
    const r = c.rope!, pts = ropePath(c), body = pts[pts.length - 1], last = pts[pts.length - 2];
    const d = Math.hypot(last.x - body.x, last.y - body.y) || 1;
    if (r.state === 'flying') {
      strokeRope(g, pts, Math.min(16, d * 0.06), 3);
      drawHook(g, pts[0], Math.atan2(r.hvy, r.hvx), 0);
      return;
    }
    // it ends in the hands, not in the belly
    const reach = Math.min(d * 0.8, c.look.size * 0.9);
    pts[pts.length - 1] = { x: body.x + (last.x - body.x) / d * reach, y: body.y + (last.y - body.y) / d * reach };
    const slack = Math.max(0, r.length - d);
    const quiver = s && s.since < 0.35 ? Math.sin(s.since * 60) * 7 * (1 - s.since / 0.35) : 0;
    strokeRope(g, pts, quiver, 1, slack > 1 ? Math.min(90, Math.sqrt(0.375 * d * slack)) : 0);
    for (const b of pts.slice(1, -1)) { g.beginPath(); g.arc(b.x, b.y, 3.4, 0, Math.PI * 2); g.fillStyle = ROPE_DARK; g.fill(); }
    const kick = s && s.since < 0.12 ? (1 - s.since / 0.12) * 4 : 0;
    drawHook(g, pts[0], Math.atan2(r.hvy, r.hvx), 5 - kick);
  }

  /** In front of the characters: the dust where a hook stuck. */
  drawFront(g: CanvasRenderingContext2D): void {
    for (const p of this.puffs) {
      const u = p.age / p.life, r = p.r * (u < 0.3 ? 0.4 + 2 * u : 1.43 * (1 - u));
      if (r < 0.4) continue;
      g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2);
      g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); g.fillStyle = '#f4e8d4'; g.fill();
    }
  }

  /** Dotted line to where the hook will stick: gold in range, red when it would miss. `faint`: the next shot, while hanging. */
  drawAim(g: CanvasRenderingContext2D, t: TerrainMask, c: Character, angle: number, time: number, faint = false): void {
    const from = { x: c.x, y: c.y - c.look.size }, a = aimHook(t, from, angle);
    const len = Math.hypot(a.x - from.x, a.y - from.y) || 1, ux = (a.x - from.x) / len, uy = (a.y - from.y) / len;
    const col = a.hit ? '#ffd86a' : '#ff4a4a';
    g.save(); g.globalAlpha = faint ? 0.35 : 1;
    const start = c.look.size + 14 + (faint ? 0 : (time * 40) % 18);
    // one path for all dots: outline first, then colour
    g.beginPath();
    for (let d = start; d < len - 8; d += 18) { const x = from.x + ux * d, y = from.y + uy * d; g.moveTo(x + 3, y); g.arc(x, y, 3, 0, Math.PI * 2); }
    g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke(); g.fillStyle = col; g.fill();
    g.translate(a.x, a.y);
    const mark = () => {
      g.beginPath();
      if (a.hit) { const r = 9 + Math.sin(time * 7) * 1.2; g.arc(0, 0, r, 0, Math.PI * 2); g.moveTo(3, 0); g.arc(0, 0, 3, 0, Math.PI * 2); }
      else { g.moveTo(-7, -7); g.lineTo(7, 7); g.moveTo(7, -7); g.lineTo(-7, 7); }
      g.stroke();
    };
    g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 7; mark(); g.strokeStyle = col; g.lineWidth = 3.4; mark();
    g.restore();
  }
}

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** hanging is upright enough to read, even when the rope is level or the character is above the hook */
const clampTurn = (a: number) => Math.max(-1.25, Math.min(1.25, a));
const ropeLen = (c: Character) => c.rope?.length ?? 0;

/**
 * Points run from the hook to the hands. `wave` px of ripple on the last stretch (`bumps` half waves), `sag` px of
 * droop in its middle.
 */
function strokeRope(g: CanvasRenderingContext2D, pts: Pt[], wave: number, bumps = 1, sag = 0): void {
  const a = pts[pts.length - 2], b = pts[pts.length - 1], d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d;
  const path = new Path2D();
  path.moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1, -1)) path.lineTo(p.x, p.y);
  if (Math.abs(wave) < 0.3 && sag < 0.5) path.lineTo(b.x, b.y);
  else for (let i = 1; i <= 24; i++) {
    const u = i / 24, w = Math.sin(u * Math.PI * bumps) * wave;
    path.lineTo(lerp(a.x, b.x, u) + nx * w, lerp(a.y, b.y, u) + ny * w + 4 * u * (1 - u) * sag);
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = 8; g.stroke(path);
  g.strokeStyle = ROPE_LIGHT; g.lineWidth = 4.4; g.stroke(path);
  // the twist of the strands
  g.lineCap = 'butt'; g.setLineDash([3, 6]); g.strokeStyle = ROPE_DARK; g.lineWidth = 4.4; g.stroke(path); g.setLineDash([]); g.lineCap = 'round';
}

/** The iron hook with its point at `at`, flying towards `angle`; `sunk` px of it are in the ground. */
function drawHook(g: CanvasRenderingContext2D, at: Pt, angle: number, sunk: number): void {
  g.save(); g.translate(at.x, at.y); g.rotate(angle); g.translate(sunk, 0);
  const claws = new Path2D();
  for (const s of [-1, 1]) { claws.moveTo(1, 0); claws.quadraticCurveTo(0, s * 9, -10, s * 11); }
  claws.moveTo(-18, 0); claws.lineTo(3, 0);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = 8.5; g.stroke(claws);
  g.strokeStyle = '#8d97a8'; g.lineWidth = 4.2; g.stroke(claws);
  g.translate(-0.8, -0.9); g.strokeStyle = '#dfe6ee'; g.lineWidth = 1.4; g.stroke(claws); g.translate(0.8, 0.9);
  g.beginPath(); g.arc(-18, 0, 3.6, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 5.5; g.stroke(); g.strokeStyle = '#8d97a8'; g.lineWidth = 2; g.stroke();
  g.restore();
}
