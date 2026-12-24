/** The character on the victory and defeat screens: poses for the shared template, and the stars around a dizzy head. */
import { restPose, type Pose } from './characterAnim';
import { outBack, part } from './timeline';

const INK = '#2a1a2e';
/** how long the character takes to come up from behind the window, seconds */
const RISE = 0.42;
/** how far down it starts, template units */
const DEPTH = 215;

/** Pops up, jumps twice, then keeps cheering. `t`: seconds since it appeared. */
export function victoryPose(t: number): Pose {
  const p = restPose();
  p.face = 'happy';
  p.y = DEPTH * (1 - outBack(part(t, 0, RISE)));
  const beat = 0.62, n = Math.floor(Math.max(0, t - RISE) / beat), u = t < RISE ? 0 : ((t - RISE) % beat) / beat;
  const height = t < RISE ? 0 : n < 2 ? 30 : 9;
  // on the ground for the first fifth of every beat
  const air = Math.max(0, (u - 0.2) / 0.8), hop = 4 * air * (1 - air), crouch = u < 0.2 ? Math.sin((u / 0.2) * Math.PI) : 0;
  p.y -= hop * height;
  p.sy = 1 - crouch * (height > 20 ? 0.13 : 0.05) + hop * (height > 20 ? 0.07 : 0.02); p.sx = p.sy ** -0.6;
  const wave = Math.sin(t * 10.1), up = part(t, RISE * 0.4, 0.3);
  p.lean = Math.sin(t * 5.07) * 0.045;
  p.handFront = { x: -44 * up, y: (-56 - hop * 12) * up, r: 0 };
  p.handBack = { x: -5 * up, y: (-54 - hop * 14 + wave * 5) * up, r: wave * 0.3 };
  p.weapon = (-1.32 + wave * 0.07) * up;
  p.footNear = { x: 5 * hop, y: -9 * hop, r: 0.3 * hop }; p.footFar = { x: -4 * hop, y: -11 * hop, r: 0.3 * hop };
  p.tail = -0.2 * hop + wave * 0.08;
  return p;
}

/** Comes up slowly and sways on its feet. */
export function dizzyPose(t: number): Pose {
  const p = restPose(), u = part(t, 0, 0.8);
  p.face = 'dizzy'; p.bareHands = true;
  p.y = DEPTH * (1 - (1 - (1 - u) ** 3));
  const a = t * 2.6;
  p.lean = Math.sin(a) * 0.15; p.x = Math.sin(a) * 7;
  p.sy = 0.95 + Math.cos(a * 2) * 0.025; p.sx = p.sy ** -0.6;
  p.handFront = { x: -6 + Math.cos(a) * 9, y: 8 + Math.sin(a * 2) * 6, r: Math.sin(a) * 0.4 };
  p.handBack = { x: -8 + Math.cos(a + 1) * 7, y: 8 - Math.sin(a * 2) * 6, r: -Math.sin(a) * 0.4 };
  // one foot, then the other, comes off the ground
  p.footNear = { x: 0, y: -Math.max(0, Math.sin(a)) * 9, r: Math.max(0, Math.sin(a)) * 0.25 };
  p.footFar = { x: 0, y: -Math.max(0, -Math.sin(a)) * 9, r: -Math.max(0, -Math.sin(a)) * 0.25 };
  p.tail = Math.sin(a - 0.8) * 0.2;
  return p;
}

/** Stars on a ring over the head, on a canvas in template units. `behind`: the ones on the far side, drawn before the character. */
export function drawDizzyStars(g: CanvasRenderingContext2D, t: number, pose: Pose, behind: boolean): void {
  const tilt = pose.lean * 1.4, show = part(t, 0.55, 0.3);
  if (show <= 0) return;
  g.save(); g.translate(128 + pose.x + pose.lean * 150, 62 + pose.y); g.rotate(tilt); g.lineJoin = 'round';
  for (let i = 0; i < 4; i++) {
    const a = t * 3.4 + (i * Math.PI) / 2;
    if (Math.sin(a) < 0 !== behind) continue;
    const size = (15 + 5 * Math.sin(a)) * show;
    g.save(); g.translate(Math.cos(a) * 84, Math.sin(a) * 20); g.rotate(Math.sin(t * 4 + i) * 0.4);
    g.beginPath();
    for (let k = 0; k < 10; k++) { const r = k % 2 ? size * 0.5 : size, q = -Math.PI / 2 + (k * Math.PI) / 5; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
    g.closePath(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.fillStyle = i % 2 ? '#fff3b0' : '#ffd23f'; g.fill();
    g.restore();
  }
  g.restore();
}
