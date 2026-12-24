/**
 * Procedural characters: seven playable races, bosses and minions, plus masks and held
 * artifacts. Everything is painted in code. Each character is drawn to an offscreen
 * layer and then lit as ONE object (key light, shadow side, rim light), so masks,
 * artifacts and fur share the same lighting and read as part of the body, not stickers.
 */
import { SVG_R, drawSvgGear, drawSvgLayer, drawSvgMaskAlone, hasSvgGear, hasSvgMask, isSvgSpecies, lookReady, svgReady } from './svgCritters';
import type { Character, CharacterLook } from '../data/types';
import { getItem } from '../data/items';
import { climbRotation } from '../physics/character';
import { drawIcon } from './icons';
import { drawHeldArt, pawOn, turnPoint, hasHeldArt, isLevel } from './heldWeapons';
import { drawWornJetpack, type Motion, type WeaponFx } from './weaponFx';
import { FOOT, poseBones } from '../anim/characterAnim';
import type { Pose } from '../anim/characterAnim';
import { drawLook } from '../anim/characterRig';

export interface CritterPose { facing: 1 | -1; aim?: number; weaponColor?: string; weaponKind?: string; t: number; hurt?: number; frozen?: boolean; blink?: boolean; scarf?: string; /** a weapon is in the front paw: hide the artifact */ holding?: boolean; /** from the character animations; still pictures have none */ anim?: Pose }

const ink = 'rgba(20,13,9,0.92)';

export function shade(hexColor: string, amt: number): string {
  const n = parseInt(hexColor.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function lit(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, base: string): CanvasGradient {
  const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.05, cx, cy, r * 1.15);
  gr.addColorStop(0, shade(base, 38));
  gr.addColorStop(0.5, base);
  gr.addColorStop(1, shade(base, -60));
  return gr;
}

/** Deterministic hash noise for fur/scale texture (stable between frames). */
function hn(i: number): number { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/** Short fur strokes following the body curvature, clipped to the body. */
function furTexture(g: CanvasRenderingContext2D, s: number, cy: number, base: string, n = 70, len = 0.16) {
  g.lineWidth = Math.max(0.6, s * 0.035); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = hn(i) * Math.PI * 2, r = Math.sqrt(hn(i + 99)) * s * 0.95;
    const x = Math.cos(a) * r, y = cy + Math.sin(a) * r;
    const dir = Math.atan2(y - cy, x) + 0.4;
    g.strokeStyle = hn(i + 7) < 0.5 ? shade(base, 26) : shade(base, -30);
    g.globalAlpha = 0.45;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(dir) * s * len, y + Math.sin(dir) * s * len); g.stroke();
  }
  g.globalAlpha = 1;
}

function eye(g: CanvasRenderingContext2D, x: number, y: number, r: number, iris = '#4a3418', slit = false) {
  // socket shadow
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath(); g.ellipse(x, y + r * 0.05, r * 1.15, r * 0.85, -0.1, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f1ead8';
  g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x, y - r * 0.95, x + r, y - r * 0.15); g.quadraticCurveTo(x, y + r * 0.75, x - r, y); g.fill();
  const ig = g.createRadialGradient(x + r * 0.2, y - r * 0.2, r * 0.05, x + r * 0.25, y - r * 0.1, r * 0.5);
  ig.addColorStop(0, shade(iris.length === 7 ? iris : '#4a3418', 60)); ig.addColorStop(1, iris);
  g.fillStyle = ig; g.beginPath(); g.arc(x + r * 0.25, y - r * 0.1, r * 0.45, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#050403';
  g.beginPath();
  if (slit) g.ellipse(x + r * 0.27, y - r * 0.1, r * 0.1, r * 0.38, 0, 0, Math.PI * 2);
  else g.arc(x + r * 0.3, y - r * 0.1, r * 0.22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(x + r * 0.1, y - r * 0.3, r * 0.12, 0, Math.PI * 2); g.fill();
  // upper lid line + brow
  g.strokeStyle = ink; g.lineWidth = Math.max(1, r * 0.18);
  g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x, y - r * 0.95, x + r, y - r * 0.15); g.stroke();
  g.lineWidth = Math.max(1.3, r * 0.3);
  g.beginPath(); g.moveTo(x - r * 1.05, y - r * 0.95); g.lineTo(x + r * 0.9, y - r * 0.6); g.stroke();
}

function closedEyes(g: CanvasRenderingContext2D, s: number, by: number, hurt: boolean) {
  g.strokeStyle = ink; g.lineWidth = Math.max(1.4, s * 0.09);
  for (const ex of [0.05, 0.5]) {
    g.beginPath();
    if (hurt) { g.moveTo(ex * s - s * 0.14, by - s * 0.38); g.lineTo(ex * s + s * 0.14, by - s * 0.26); }
    else { g.moveTo(ex * s - s * 0.16, by - s * 0.3); g.quadraticCurveTo(ex * s, by - s * 0.24, ex * s + s * 0.16, by - s * 0.3); }
    g.stroke();
  }
}

function boots(g: CanvasRenderingContext2D, s: number, col: string) {
  for (const fx of [-0.42, 0.4]) {
    const gr = g.createLinearGradient(0, -s * 0.3, 0, 0); gr.addColorStop(0, shade(col, 25)); gr.addColorStop(1, shade(col, -25));
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(fx * s + s * 0.08, -s * 0.13, s * 0.36, s * 0.17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.ellipse(fx * s + s * 0.04, -s * 0.2, s * 0.2, s * 0.05, 0, Math.PI, 0); g.stroke(); g.strokeStyle = ink;
  }
}

/** Soldier kit shared by the playable races: bandolier, belt with pouch, buckle. */
function soldierKit(g: CanvasRenderingContext2D, s: number, by: number) {
  g.save();
  g.strokeStyle = '#3a2a1c'; g.lineWidth = s * 0.2;
  g.beginPath(); g.moveTo(-s * 0.62, by - s * 0.52); g.quadraticCurveTo(0, by + s * 0.05, s * 0.55, by + s * 0.75); g.stroke();
  g.strokeStyle = 'rgba(255,230,190,0.18)'; g.lineWidth = s * 0.05;
  g.beginPath(); g.moveTo(-s * 0.62, by - s * 0.58); g.quadraticCurveTo(0, by - s * 0.02, s * 0.55, by + s * 0.68); g.stroke();
  for (let k = 0.2; k < 0.9; k += 0.2) {
    const x = -s * 0.62 + s * 1.17 * k, y = by - s * 0.52 + s * 1.27 * k - Math.sin(k * Math.PI) * s * 0.28;
    const bg = g.createLinearGradient(x, y - s * 0.1, x, y + s * 0.1); bg.addColorStop(0, '#f0d080'); bg.addColorStop(1, '#8a6a20');
    g.fillStyle = bg; roundRect(g, x - s * 0.05, y - s * 0.11, s * 0.1, s * 0.2, s * 0.03); g.fill();
  }
  const belt = g.createLinearGradient(0, by + s * 0.52, 0, by + s * 0.74); belt.addColorStop(0, '#4a3826'); belt.addColorStop(1, '#22180e');
  g.fillStyle = belt; g.beginPath(); g.ellipse(0, by + s * 0.62, s * 0.95, s * 0.14, 0, 0, Math.PI); g.lineTo(-s * 0.95, by + s * 0.5); g.ellipse(0, by + s * 0.5, s * 0.95, s * 0.1, 0, Math.PI, 0, true); g.fill();
  g.fillStyle = '#5a4430'; roundRect(g, -s * 0.78, by + s * 0.48, s * 0.4, s * 0.34, s * 0.06); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(-s * 0.76, by + s * 0.5, s * 0.36, s * 0.05);
  const bk = g.createLinearGradient(0, by + s * 0.5, 0, by + s * 0.7); bk.addColorStop(0, '#f8e090'); bk.addColorStop(1, '#9a7420');
  g.fillStyle = bk; roundRect(g, -s * 0.09, by + s * 0.52, s * 0.18, s * 0.15, s * 0.03); g.fill();
  g.restore();
}


function pointedEars(g: CanvasRenderingContext2D, s: number, by: number, body: string, tall = 1, tuft = false) {
  for (const [ex, rot] of [[-0.5, -0.35], [0.3, 0.25]] as const) {
    g.fillStyle = lit(g, ex * s, by - s * 0.95, s * 0.45, body);
    g.beginPath();
    g.moveTo(ex * s - s * 0.3, by - s * 0.68);
    g.lineTo(ex * s + Math.sin(rot) * s * 0.6, by - s * (0.85 + 0.6 * tall));
    g.lineTo(ex * s + s * 0.32, by - s * 0.7);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(120,60,60,0.55)';
    g.beginPath(); g.moveTo(ex * s - s * 0.13, by - s * 0.76); g.lineTo(ex * s + Math.sin(rot) * s * 0.45, by - s * (0.85 + 0.42 * tall)); g.lineTo(ex * s + s * 0.17, by - s * 0.78); g.closePath(); g.fill();
    if (tuft) { g.strokeStyle = shade(body, -40); g.lineWidth = 1.2; g.beginPath(); g.moveTo(ex * s + Math.sin(rot) * s * 0.6, by - s * (0.85 + 0.6 * tall)); g.lineTo(ex * s + Math.sin(rot) * s * 0.75, by - s * (1.0 + 0.6 * tall)); g.stroke(); g.strokeStyle = ink; }
  }
}

function tail(g: CanvasRenderingContext2D, s: number, body: string, t: number, kind: 'fluffy' | 'thin' | 'spiked' | 'feather' | 'none') {
  if (kind === 'none') return;
  g.fillStyle = lit(g, -s * 1.4, -s * 1.3, s, shade(body, -12));
  if (kind === 'feather') {
    for (let i = -1; i <= 1; i++) { g.save(); g.translate(-s * 0.75, -s * 0.6); g.rotate(-2.4 + i * 0.22 + Math.sin(t * 2) * 0.03); g.beginPath(); g.ellipse(s * 0.55, 0, s * 0.6, s * 0.14, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore(); }
    return;
  }
  const w = kind === 'thin' ? 0.12 : kind === 'spiked' ? 0.22 : 0.3;
  const sw = Math.sin(t * 2) * 2;
  g.beginPath();
  g.moveTo(-s * 0.75, -s * 0.55);
  g.bezierCurveTo(-s * 1.9, -s * 0.5 + sw, -s * 1.9, -s * 1.9, -s * 1.35, -s * 2.1);
  g.bezierCurveTo(-s * (1.35 + w), -s * 1.6, -s * (1.3 + w), -s * (0.95 - w), -s * 0.6, -s * (0.85 - w * 0.3));
  g.fill(); g.stroke();
  if (kind === 'spiked') {
    g.fillStyle = shade(body, -40);
    for (let i = 0; i < 4; i++) { const tt = 0.2 + i * 0.2; const x = -s * (0.9 + tt * 0.8), y = -s * (0.6 + tt * 1.3); g.beginPath(); g.moveTo(x - s * 0.08, y); g.lineTo(x - s * 0.28, y - s * 0.12); g.lineTo(x - s * 0.02, y - s * 0.14); g.closePath(); g.fill(); }
    g.fillStyle = '#c8a050'; g.beginPath(); g.moveTo(-s * 1.35, -s * 2.1); g.lineTo(-s * 1.55, -s * 2.4); g.lineTo(-s * 1.15, -s * 2.2); g.closePath(); g.fill(); g.stroke();
  }
  if (kind === 'thin') { g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const y = -s * (0.8 + i * 0.32); g.beginPath(); g.moveTo(-s * 1.75 + i * 0.05 * s, y); g.lineTo(-s * 1.5 + i * 0.05 * s, y - s * 0.06); g.stroke(); } g.strokeStyle = ink; }
}

/** The core: draws a character with feet at (0,0), facing right (caller flips). */
function paintCritter(g: CanvasRenderingContext2D, look: CharacterLook, pose: CritterPose): void {
  const s = look.size;
  const bob = Math.sin(pose.t * 3.2) * 0.7;
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.lineWidth = Math.max(1.2, s * 0.1);
  g.strokeStyle = ink;
  const sp = look.species;
  const by = -s + bob;
  const hurt = (pose.hurt ?? 0) > 0;

  if (sp === 'drone') return paintDrone(g, look, pose);
  if (pose.anim && paintAnimated(g, look, pose, pose.anim, s)) return;
  if (svgReady(look)) return paintSvgCritter(g, look, pose, s, by, bob);
  // template-SVG animals: while a new colour or mask is still loading (a few frames), draw nothing rather than the old art
  if (isSvgSpecies(sp)) return;
  if (pose.anim) {
    // drawn in one piece, so only the movement of the whole body shows
    const k = s / SVG_R, still = { ...pose, anim: undefined };
    g.save(); g.scale(k, k); g.translate(-FOOT.x, -FOOT.y); g.transform(...poseBones(pose.anim).body); g.translate(FOOT.x, FOOT.y); g.scale(1 / k, 1 / k);
    paintCritter(g, look, still);
    g.restore(); return;
  }

  // ---- behind the body: tails, wings
  const tailKind = sp === 'felid' ? 'thin' : sp === 'wyrmling' ? 'spiked' : sp === 'corvid' ? 'feather' : sp === 'bogling' || sp === 'stoneborn' || sp === 'mech' || sp === 'shadow' ? 'none' : sp === 'delver' ? 'thin' : 'fluffy';
  tail(g, s, look.body, pose.t, tailKind);
  if (sp === 'wyrmling') {
    for (const [d, a] of [[-1, 0], [-0.6, 0.25]] as const) {
      g.save(); g.translate(-s * 0.3, by - s * 0.4); g.rotate(-0.6 + a + Math.sin(pose.t * 3) * 0.08);
      g.fillStyle = shade(look.body, -25);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(-s * 0.4 * -d, -s * 1.3); g.quadraticCurveTo(-s * 0.9, -s * 1.0, -s * 1.3, -s * 0.9); g.quadraticCurveTo(-s * 1.0, -s * 0.6, -s * 1.2, -s * 0.3); g.quadraticCurveTo(-s * 0.8, -s * 0.2, -s * 0.9, 0); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; for (const tt of [0.3, 0.6]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(-s * 1.3 * tt - s * 0.2, -s * 1.1 * (1 - tt) - s * 0.2); g.stroke(); }
      g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.1);
      g.restore();
    }
  }

  // ---- feet
  if (sp === 'bogling') {
    g.fillStyle = shade(look.body, -15);
    for (const fx of [-0.55, 0.45]) { g.beginPath(); g.moveTo(fx * s - s * 0.3, 0); g.lineTo(fx * s - s * 0.15, -s * 0.22); g.lineTo(fx * s + s * 0.25, -s * 0.22); g.lineTo(fx * s + s * 0.42, 0); g.quadraticCurveTo(fx * s + s * 0.25, -s * 0.06, fx * s + s * 0.15, 0); g.quadraticCurveTo(fx * s, -s * 0.06, fx * s - s * 0.08, 0); g.closePath(); g.fill(); g.stroke(); }
  } else if (sp === 'stoneborn') {
    g.fillStyle = '#5a5650'; for (const fx of [-0.45, 0.4]) { g.beginPath(); g.moveTo(fx * s - s * 0.32, 0); g.lineTo(fx * s - s * 0.26, -s * 0.3); g.lineTo(fx * s + s * 0.3, -s * 0.32); g.lineTo(fx * s + s * 0.38, 0); g.closePath(); g.fill(); g.stroke(); }
  } else if (sp === 'corvid' || sp === 'wyrmling') {
    g.strokeStyle = sp === 'corvid' ? '#3a3020' : '#4a2a1e'; g.lineWidth = s * 0.1;
    for (const fx of [-0.4, 0.35]) { g.beginPath(); g.moveTo(fx * s, -s * 0.3); g.lineTo(fx * s, -s * 0.05); g.moveTo(fx * s - s * 0.2, 0); g.lineTo(fx * s, -s * 0.05); g.lineTo(fx * s + s * 0.25, 0); g.stroke(); }
    g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.1);
  } else boots(g, s, sp === 'mech' ? '#3c4148' : '#2e231c');

  // ---- empty back paw sits behind the body (only a paw holding an artifact comes to the front)
  if (sp !== 'mech' && sp !== 'shadow' && !(look.artifact && !pose.holding)) paw(g, look, -s * 0.86, by + s * 0.32, s, 0.4);

  // ---- body silhouette
  if (sp === 'mech') return paintMech(g, look, pose, by);
  if (sp === 'stoneborn') {
    const body = new Path2D();
    const pts: [number, number][] = [[-0.95, 0.15], [-0.85, -0.6], [-0.45, -1.0], [0.2, -1.05], [0.8, -0.75], [1.0, -0.1], [0.85, 0.6], [0.2, 0.95], [-0.6, 0.85]];
    pts.forEach(([x, y], i) => (i ? body.lineTo(x * s, by + y * s) : body.moveTo(x * s, by + y * s)));
    body.closePath();
    g.fillStyle = lit(g, 0, by, s, look.body); g.fill(body); g.stroke(body);
    g.save(); g.clip(body);
    // facets + cracks + moss
    for (let i = 0; i < 7; i++) { g.fillStyle = hn(i) < 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.18)'; g.beginPath(); const x = (hn(i + 3) - 0.5) * 1.6 * s, y = by + (hn(i + 5) - 0.5) * 1.6 * s; g.moveTo(x, y); g.lineTo(x + s * 0.5, y - s * 0.15); g.lineTo(x + s * 0.35, y + s * 0.4); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(20,16,12,0.55)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-s * 0.3, by - s * 0.9); g.lineTo(-s * 0.15, by - s * 0.4); g.lineTo(-s * 0.4, by + s * 0.1); g.moveTo(s * 0.5, by + s * 0.2); g.lineTo(s * 0.2, by + s * 0.6); g.stroke();
    g.fillStyle = '#5a7a3a'; g.beginPath(); g.ellipse(-s * 0.4, by - s * 0.95, s * 0.45, s * 0.16, -0.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7a9a4a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-s * 0.7 + i * s * 0.15, by - s * 0.92 + (i % 2) * 2, s * 0.06, 0, Math.PI * 2); g.fill(); }
    g.restore();
    // glowing eyes in a brow ridge
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(s * 0.3, by - s * 0.32, s * 0.55, s * 0.18, 0, 0, Math.PI * 2); g.fill();
    if (!pose.blink && !hurt) {
      g.save(); g.shadowColor = '#ffb030'; g.shadowBlur = s * 0.6; g.fillStyle = '#ffcf5a';
      for (const ex of [0.08, 0.52]) { g.beginPath(); g.ellipse(ex * s, by - s * 0.32, s * 0.11, s * 0.07, 0, 0, Math.PI * 2); g.fill(); }
      g.restore();
    } else closedEyes(g, s, by, hurt);
    g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.1);
    g.beginPath(); g.moveTo(s * 0.45, by + s * 0.15); g.lineTo(s * 0.8, by + s * 0.1); g.stroke();
  } else if (sp === 'bogling') {
    g.fillStyle = lit(g, 0, by + s * 0.1, s, look.body);
    g.beginPath(); g.ellipse(0, by + s * 0.12, s * 1.08, s * 0.9, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.save(); g.beginPath(); g.ellipse(0, by + s * 0.12, s * 1.08, s * 0.9, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = shade(look.body, -35); for (let i = 0; i < 9; i++) { g.globalAlpha = 0.6; g.beginPath(); g.ellipse((hn(i) - 0.6) * 1.6 * s, by + (hn(i + 1) - 0.7) * 1.2 * s, s * (0.08 + hn(i + 2) * 0.1), s * (0.06 + hn(i + 3) * 0.08), 0, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    g.fillStyle = look.belly; g.globalAlpha = 0.9; g.beginPath(); g.ellipse(s * 0.25, by + s * 0.65, s * 0.75, s * 0.45, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.restore();
    // bulging eyes on top of the head
    for (const ex of [-0.05, 0.55]) {
      g.fillStyle = lit(g, ex * s, by - s * 0.62, s * 0.32, look.body); g.beginPath(); g.arc(ex * s, by - s * 0.62, s * 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    if (pose.blink || hurt) closedEyes(g, s, by - s * 0.32, hurt);
    else { eye(g, -s * 0.02, by - s * 0.64, s * 0.2, '#b88a20'); eye(g, s * 0.56, by - s * 0.64, s * 0.19, '#b88a20'); }
    g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.09);
    g.beginPath(); g.moveTo(s * 0.0, by - s * 0.05); g.quadraticCurveTo(s * 0.5, by + s * 0.18, s * 1.0, by - s * 0.12); g.stroke();
    g.fillStyle = '#1a1a10'; for (const nx of [0.82, 0.92]) { g.beginPath(); g.arc(nx * s, by - s * 0.3, s * 0.035, 0, Math.PI * 2); g.fill(); }
  } else {
    // round-bodied races and bosses
    const ry = sp === 'shadow' ? 1.1 : sp === 'delver' ? 0.95 : 1;
    const rx = sp === 'delver' ? 1.05 : 0.98;
    const body = new Path2D(); body.ellipse(0, by, s * rx, s * ry, 0, 0, Math.PI * 2);
    g.fillStyle = lit(g, 0, by, s, look.body); g.fill(body); g.stroke(body);
    g.save(); g.clip(body);
    if (sp === 'wyrmling') {
      // scales
      for (let row = 0; row < 7; row++) for (let col = 0; col < 8; col++) {
        const x = -s + col * s * 0.28 + (row % 2) * s * 0.14, y = by - s + row * s * 0.3;
        g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, s * 0.14, 0.2, Math.PI - 0.2); g.stroke();
        g.strokeStyle = 'rgba(255,220,180,0.12)'; g.beginPath(); g.arc(x, y - 1, s * 0.12, Math.PI + 0.6, -0.6); g.stroke();
      }
      g.fillStyle = look.belly; for (let i = 0; i < 4; i++) { const gr = g.createLinearGradient(0, by + s * (0.0 + i * 0.22), 0, by + s * (0.2 + i * 0.22)); gr.addColorStop(0, shade(look.belly, 20)); gr.addColorStop(1, shade(look.belly, -30)); g.fillStyle = gr; roundRect(g, s * 0.0, by + s * (-0.05 + i * 0.24), s * 0.7, s * 0.2, s * 0.08); g.fill(); }
    } else if (sp === 'corvid') {
      for (let i = 0; i < 26; i++) { const x = (hn(i) - 0.5) * 1.8 * s, y = by + (hn(i + 40) - 0.5) * 1.8 * s; g.fillStyle = hn(i + 9) < 0.5 ? 'rgba(120,140,200,0.18)' : 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y, s * 0.16, s * 0.08, 0.6, 0, Math.PI * 2); g.fill(); }
      // folded wing
      g.fillStyle = lit(g, -s * 0.3, by + s * 0.1, s * 0.7, shade(look.body, -10));
      g.beginPath(); g.moveTo(-s * 0.7, by - s * 0.3); g.quadraticCurveTo(-s * 0.1, by - s * 0.2, s * 0.1, by + s * 0.4); g.quadraticCurveTo(-s * 0.4, by + s * 0.95, -s * 1.0, by + s * 0.7); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(160,170,220,0.3)'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-s * (0.6 - i * 0.1), by - s * 0.15 + i * s * 0.1); g.quadraticCurveTo(-s * 0.4, by + s * 0.5, -s * (0.95 - i * 0.05), by + s * 0.7); g.stroke(); }
    } else if (sp !== 'shadow') {
      furTexture(g, s, by, look.body, sp === 'delver' ? 110 : 80, sp === 'delver' ? 0.1 : 0.16);
      g.fillStyle = look.belly; g.globalAlpha = 0.85;
      g.beginPath(); g.ellipse(s * 0.3, by + s * 0.32, s * 0.45, s * 0.48, 0.2, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      if (sp === 'felid') { g.strokeStyle = shade(look.body, -40); g.lineWidth = s * 0.09; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-s * (0.9 - i * 0.18), by - s * 0.7 + i * s * 0.05); g.quadraticCurveTo(-s * (0.6 - i * 0.18), by - s * 0.3, -s * (0.75 - i * 0.18), by + s * 0.1); g.stroke(); } }
    }
    // ambient occlusion at the bottom of the body
    const ao = g.createLinearGradient(0, by + s * 0.4, 0, by + s * ry); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = ao; g.fillRect(-s * 1.1, by + s * 0.4, s * 2.2, s);
    g.restore();
    g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.1);

    // soldier kit for playable races and grunts
    if (['burrower', 'grunt', 'felid', 'delver', 'wyrmling', 'corvid'].includes(sp)) soldierKit(g, s, by);

    // ears / horns / crests
    if (sp === 'burrower' || sp === 'grunt') pointedEars(g, s, by, look.body, 1);
    else if (sp === 'felid') pointedEars(g, s, by, look.body, 1.25, true);
    else if (sp === 'wyrmling') {
      for (const [hx, d] of [[-0.45, -1], [0.15, 1]] as const) {
        const hg = g.createLinearGradient(hx * s, by - s * 0.8, hx * s, by - s * 1.6); hg.addColorStop(0, '#d8c090'); hg.addColorStop(1, '#6a5030');
        g.fillStyle = hg; g.beginPath(); g.moveTo(hx * s - s * 0.12, by - s * 0.78); g.quadraticCurveTo(hx * s - s * 0.35 * d * -1, by - s * 1.3, hx * s - s * 0.35, by - s * 1.6); g.quadraticCurveTo(hx * s - s * 0.05, by - s * 1.2, hx * s + s * 0.14, by - s * 0.82); g.closePath(); g.fill(); g.stroke();
      }
      g.fillStyle = shade(look.body, -30); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-s * (0.95 - i * 0.12), by - s * (0.55 + i * 0.1)); g.lineTo(-s * (1.15 - i * 0.12), by - s * (0.75 + i * 0.12)); g.lineTo(-s * (0.85 - i * 0.12), by - s * (0.68 + i * 0.1)); g.fill(); }
    } else if (sp === 'corvid') {
      g.fillStyle = shade(look.body, -15); for (let i = 0; i < 3; i++) { g.save(); g.translate(-s * 0.2 + i * s * 0.12, by - s * 0.9); g.rotate(-0.6 + i * 0.25); g.beginPath(); g.ellipse(0, -s * 0.2, s * 0.06, s * 0.25, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    }

    // no scarves: they clashed with masks and artifacts

    // ---- faces
    if (sp === 'shadow') {
      g.fillStyle = lit(g, 0, by - s * 0.6, s, shade(look.body, -15));
      g.beginPath(); g.moveTo(-s * 1.08, by + s * 0.3); g.quadraticCurveTo(-s * 0.2, by - s * 2.5, s * 1.08, by + s * 0.25); g.quadraticCurveTo(s * 0.2, by - s * 0.5, -s * 1.08, by + s * 0.3); g.fill(); g.stroke();
      g.fillStyle = '#0a0612'; g.beginPath(); g.ellipse(s * 0.35, by - s * 0.3, s * 0.55, s * 0.42, 0, 0, Math.PI * 2); g.fill();
      g.save(); g.fillStyle = '#d8a0ff'; g.shadowColor = '#c08aff'; g.shadowBlur = 12;
      g.beginPath(); g.ellipse(s * 0.15, by - s * 0.32, s * 0.13, s * 0.06, -0.25, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(s * 0.58, by - s * 0.32, s * 0.13, s * 0.06, 0.25, 0, Math.PI * 2); g.fill();
      g.restore();
    } else if (sp === 'corvid') {
      const bg = g.createLinearGradient(s * 0.5, by - s * 0.2, s * 1.4, by); bg.addColorStop(0, '#5a5040'); bg.addColorStop(1, '#1a1612');
      g.fillStyle = bg; g.beginPath(); g.moveTo(s * 0.55, by - s * 0.3); g.quadraticCurveTo(s * 1.2, by - s * 0.25, s * 1.45, by + s * 0.02); g.quadraticCurveTo(s * 1.1, by + s * 0.12, s * 0.55, by + s * 0.12); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(s * 0.65, by - s * 0.22); g.quadraticCurveTo(s * 1.1, by - s * 0.2, s * 1.35, by - s * 0.02); g.stroke(); g.strokeStyle = ink;
      if (pose.blink || hurt) closedEyes(g, s, by, hurt); else { eye(g, s * 0.02, by - s * 0.32, s * 0.2, '#c8a020'); eye(g, s * 0.45, by - s * 0.34, s * 0.18, '#c8a020'); }
    } else {
      // muzzle / snout
      if (sp === 'wyrmling') {
        g.fillStyle = lit(g, s * 0.7, by, s * 0.5, shade(look.body, 8));
        g.beginPath(); g.ellipse(s * 0.72, by + s * 0.02, s * 0.48, s * 0.3, 0.05, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#1a0a06'; for (const nx of [1.0, 1.1]) { g.beginPath(); g.ellipse(nx * s, by - s * 0.08, s * 0.04, s * 0.025, 0.3, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#f0e6d0'; for (const tx of [0.6, 0.85]) { g.beginPath(); g.moveTo(tx * s, by + s * 0.2); g.lineTo(tx * s + s * 0.05, by + s * 0.34); g.lineTo(tx * s + s * 0.1, by + s * 0.2); g.fill(); }
      } else if (sp === 'delver') {
        g.fillStyle = shade(look.belly, -10); g.beginPath(); g.ellipse(s * 0.62, by - s * 0.02, s * 0.36, s * 0.26, 0, 0, Math.PI * 2); g.fill();
        // star nose
        g.fillStyle = '#e07a8a';
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.beginPath(); g.ellipse(s * 0.98 + Math.cos(a) * s * 0.1, by - s * 0.06 + Math.sin(a) * s * 0.1, s * 0.07, s * 0.035, a, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#b84a5a'; g.beginPath(); g.arc(s * 0.98, by - s * 0.06, s * 0.06, 0, Math.PI * 2); g.fill();
      } else {
        g.fillStyle = shade(look.belly, -10);
        g.beginPath(); g.ellipse(s * 0.62, by - s * 0.02, s * 0.36, s * 0.26, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = sp === 'felid' ? '#c87a8a' : '#1c120c'; g.beginPath(); g.moveTo(s * 0.84, by - s * 0.16); g.lineTo(s * 1.0, by - s * 0.16); g.lineTo(s * 0.92, by - s * 0.05); g.closePath(); g.fill();
      }
      // eyes
      if (pose.blink || hurt) closedEyes(g, s, by, hurt);
      else if (sp === 'delver') { g.fillStyle = '#0a0808'; for (const ex of [0.15, 0.5]) { g.beginPath(); g.arc(ex * s, by - s * 0.3, s * 0.06, 0, Math.PI * 2); g.fill(); } g.fillStyle = 'rgba(255,255,255,0.7)'; for (const ex of [0.14, 0.49]) { g.beginPath(); g.arc(ex * s, by - s * 0.32, s * 0.02, 0, Math.PI * 2); g.fill(); } }
      else if (sp === 'felid') { eye(g, s * 0.02, by - s * 0.3, s * 0.22, '#6aa030', true); eye(g, s * 0.48, by - s * 0.3, s * 0.2, '#6aa030', true); }
      else if (sp === 'wyrmling') { eye(g, s * 0.0, by - s * 0.34, s * 0.2, '#e0a020', true); eye(g, s * 0.42, by - s * 0.36, s * 0.18, '#e0a020', true); }
      else { eye(g, s * 0.02, by - s * 0.3, s * 0.22); eye(g, s * 0.48, by - s * 0.3, s * 0.2); }
      g.strokeStyle = ink; g.lineWidth = Math.max(1, s * 0.08);
      if (sp !== 'wyrmling') { g.beginPath(); g.moveTo(s * 0.55, by + s * 0.12); g.quadraticCurveTo(s * 0.72, by + s * 0.08, s * 0.86, by + s * 0.04); g.stroke(); }
      if (sp === 'burrower' || sp === 'felid' || sp === 'grunt') {
        g.strokeStyle = 'rgba(30,20,10,0.45)'; g.lineWidth = 0.8;
        for (const dy of [-0.05, 0.05]) { g.beginPath(); g.moveTo(s * 0.8, by + dy * s); g.lineTo(s * 1.4, by + dy * s * 3 - s * 0.05); g.stroke(); }
      }
      if (sp === 'delver') {
        // big digging claws
        for (const [cx, cy] of [[0.55, 0.55], [-0.3, 0.65]] as const) {
          g.fillStyle = lit(g, cx * s, by + cy * s, s * 0.3, shade(look.belly, -20)); g.beginPath(); g.ellipse(cx * s, by + cy * s, s * 0.3, s * 0.2, 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = '#e8e0d0'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(cx * s + s * (0.15 + i * 0.04), by + cy * s - s * 0.12 + i * s * 0.08); g.lineTo(cx * s + s * (0.42 + i * 0.03), by + cy * s - s * 0.08 + i * s * 0.1); g.lineTo(cx * s + s * (0.18 + i * 0.04), by + cy * s - s * 0.04 + i * s * 0.08); g.fill(); }
        }
      }
    }
    // boss extras
    paintBossExtras(g, look, pose, s, by);
  }

  paintGear(g, look, pose, s, by, () => paw(g, look, s * 0.62, by + s * 0.5, s, -0.3));
}

/** A template character in an animated pose. False while its pictures load. */
function paintAnimated(g: CanvasRenderingContext2D, look: CharacterLook, pose: CritterPose, anim: Pose, s: number): boolean {
  const k = s / SVG_R;
  g.save(); g.scale(k, k); g.translate(-FOOT.x, -FOOT.y);
  const drawn = drawLook(g, look, anim, pose.holding, () => {
    g.translate(FOOT.x, FOOT.y); g.scale(1 / k, 1 / k);
    paintBossExtras(g, look, pose, s, -s);
  });
  g.restore();
  if (drawn && pose.frozen) paintIce(g, s, -s);
  return drawn;
}

/** The cat and the rat, from their SVG layers (see svgCritters.ts). */
function paintSvgCritter(g: CanvasRenderingContext2D, look: CharacterLook, pose: CritterPose, s: number, by: number, bob: number): void {
  const o = { bob, tailWag: Math.sin(pose.t * 2.4) * 0.12 };
  drawSvgLayer(g, 'tail', look, s, o);
  // the back paw always sits behind the body; the front paw holds the artifact
  drawSvgLayer(g, 'hand_back', look, s, o);
  drawSvgLayer(g, 'base', look, s, o);
  paintBossExtras(g, look, pose, s, by);
  g.lineWidth = Math.max(1.2, s * 0.1); g.strokeStyle = ink;
  // the near (front) paw, at SVG 96,190, holds the artifact; the eyes sit a little further forward than on the old drawings
  const hand = { x: s * (96 - 128) / 82, y: bob + s * (190 - 236) / 82, paw: () => drawSvgLayer(g, 'hand_front', look, s, o) };
  // a template mask is already part of the drawing (between the body and the eyes)
  const gearLook = hasSvgMask(look.mask) ? { ...look, mask: undefined } : look;
  paintGear(g, gearLook, pose, s, by, () => drawSvgLayer(g, 'hand_front', look, s, o), { hand, maskDx: s * 0.12 });
}

/** Worn mask, the artifact in the back paw, the resting front paw, and the frozen overlay. */
function paintGear(g: CanvasRenderingContext2D, look: CharacterLook, pose: CritterPose, s: number, by: number, frontPaw: () => void, felid?: { hand: { x: number; y: number; paw: () => void }; maskDx: number }): void {
  const sp = look.species;
  // the mask goes on first, then both arms over it, so paws are never hidden by a face guard
  if (look.mask) { g.save(); g.translate(felid?.maskDx ?? 0, 0); drawMask(g, look.mask, s, by); g.restore(); }
  if (sp !== 'shadow') {
    // back arm: holds the artifact unless a weapon is out
    if (look.artifact && !pose.holding) paintArtifact(g, look, s, by, felid?.hand);
    // front arm: rests on the belly; when a weapon is out the weapon drawing adds the gripping paw
    if (!pose.holding && !(felid && look.artifact)) frontPaw(); // an SVG character's front paw already holds the artifact
  }
  if (pose.frozen) paintIce(g, s, by);
}

function paintIce(g: CanvasRenderingContext2D, s: number, by: number): void {
  const fg = g.createLinearGradient(-s, by - s, s, by + s); fg.addColorStop(0, 'rgba(220,245,255,0.6)'); fg.addColorStop(1, 'rgba(120,200,240,0.4)');
  g.fillStyle = fg; g.strokeStyle = 'rgba(230,250,255,0.9)';
  roundRect(g, -s * 1.2, by - s * 1.3, s * 2.4, s * 2.5, 4); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.moveTo(-s * 0.9, by - s); g.lineTo(-s * 0.4, by - s * 0.4); g.stroke();
}

export function pawColor(look: CharacterLook): string {
  return look.species === 'burrower' ? '#e2918f' : look.species === 'bogling' ? '#e2923f' : look.species === 'delver' ? '#e79a88' : look.species === 'felid' ? shade(look.body, -32) : look.species === 'stoneborn' || look.species === 'corvid' || look.species === 'wyrmling' ? look.body : shade(look.body, -8);
}

/** A small paw with two finger lines, centred at (x, y). */
export function paw(g: CanvasRenderingContext2D, look: CharacterLook, x: number, y: number, s: number, rot = 0, color = pawColor(look)): void {
  g.save();
  g.translate(x, y); g.rotate(rot);
  g.fillStyle = lit(g, 0, 0, s * 0.24, color);
  g.strokeStyle = ink; g.lineWidth = Math.max(1, s * 0.08);
  g.beginPath(); g.ellipse(0, 0, s * 0.24, s * 0.18, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1;
  for (const fx of [-0.08, 0.04]) { g.beginPath(); g.moveTo(fx * s, -s * 0.12); g.lineTo(fx * s + s * 0.02, s * 0.02); g.stroke(); }
  g.restore();
}

function paintArtifact(g: CanvasRenderingContext2D, look: CharacterLook, s: number, by: number, hand?: { x: number; y: number; paw: () => void }) {
  const art = getItem(look.artifact!);
  if (!art) { hand?.paw(); return; }
  const hx = hand ? hand.x : -s * 0.8, hy = hand ? hand.y : by + s * 0.4;
  const drawPaw = () => { if (hand) hand.paw(); else paw(g, look, hx, hy, s); };
  // held in the back paw: icon first, then fingers over it. Shields are big and go in front of the paw.
  if (art.icon === 'core' || art.icon === 'core_titan') {
    drawPaw();
    // template shields are drawn whole at the wearer's scale, grip on the front paw, bottom at the feet
    if (hand && hasSvgGear(art.id)) { drawSvgGear(g, art.id, s, hand.y - s * (190 - 236) / 82); return; }
    g.save();
    // SVG characters: the shield's bottom edge rests at the feet
    // (a little smaller there, so it does not hide the eyes)
    g.translate(hx - s * (hand ? 0.95 : 1.05), hand ? -s * 1.67 : hy - s * 1.15);
    drawIcon(g, art.icon, art.color, s * (hand ? 1.8 : 2.1));
    g.restore();
    return;
  }
  g.save();
  g.translate(hx - s * 0.6, hy - s * (hand ? 0.85 : 1.05));
  g.shadowColor = art.color; g.shadowBlur = s * 0.5;
  drawIcon(g, art.icon, art.color, s * 1.2);
  g.restore();
  drawPaw();
}

function paintDrone(g: CanvasRenderingContext2D, look: CharacterLook, pose: CritterPose) {
  const s = look.size, bob = Math.sin(pose.t * 3.2) * 0.7;
  const y0 = -s * 1.1 + bob * 2;
  g.fillStyle = '#3a3f46';
  g.fillRect(-s * 0.08, y0 - s * 1.35, s * 0.16, s * 0.5);
  g.fillStyle = 'rgba(200,220,255,0.35)';
  g.beginPath(); g.ellipse(0, y0 - s * 1.4, s * (1.1 + Math.sin(pose.t * 50) * 0.15), s * 0.14, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = lit(g, 0, y0, s, look.body);
  g.beginPath(); g.arc(0, y0, s, 0, Math.PI * 2); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(0, y0, s * 0.72, 0.3, Math.PI - 0.3); g.stroke();
  for (const [x, y] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) { g.fillStyle = '#5a6068'; g.beginPath(); g.arc(x * s, y0 + y * s, 1.6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#141a20'; g.beginPath(); g.ellipse(s * 0.3, y0 - s * 0.1, s * 0.5, s * 0.32, 0, 0, Math.PI * 2); g.fill();
  g.save(); g.fillStyle = '#ff3a2a'; g.shadowColor = '#ff3a2a'; g.shadowBlur = 8;
  g.beginPath(); g.arc(s * 0.45, y0 - s * 0.1, s * 0.14, 0, Math.PI * 2); g.fill(); g.restore();
}

function paintMech(g: CanvasRenderingContext2D, look: CharacterLook, pose: CritterPose, by: number) {
  const s = look.size;
  const gr = g.createLinearGradient(-s, by - s, s, by + s);
  gr.addColorStop(0, shade(look.body, 35)); gr.addColorStop(0.5, look.body); gr.addColorStop(1, shade(look.body, -60));
  g.fillStyle = gr;
  roundRect(g, -s, by - s * 0.95, s * 2, s * 1.85, s * 0.25); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s * 0.85, by - s * 0.85); g.lineTo(s * 0.85, by - s * 0.85); g.stroke(); g.strokeStyle = ink;
  g.fillStyle = shade(look.body, -35); roundRect(g, -s * 0.6, by - s * 0.1, s * 1.2, s * 0.75, 3); g.fill(); g.stroke();
  g.fillStyle = '#c87a2a'; for (let i = 0; i < 3; i++) g.fillRect(-s * 0.45 + i * s * 0.32, by + s * 0.05, s * 0.18, s * 0.45);
  g.fillStyle = '#5a6068';
  for (const [x, y] of [[-0.8, -0.75], [0.8, -0.75], [-0.8, 0.7], [0.8, 0.7]]) { g.beginPath(); g.arc(x * s, by + y * s, 1.8, 0, Math.PI * 2); g.fill(); }
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(-s * 0.3, by - s * 0.95); g.lineTo(-s * 0.4, by - s * 1.55); g.stroke();
  g.fillStyle = Math.sin(pose.t * 5) > 0 ? '#ff3a2a' : '#6a1a10'; g.beginPath(); g.arc(-s * 0.4, by - s * 1.6, 2.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#10161c'; roundRect(g, -s * 0.15, by - s * 0.7, s * 1.05, s * 0.42, 4); g.fill();
  g.save(); g.fillStyle = '#ff5a2a'; g.shadowColor = '#ff5a2a'; g.shadowBlur = 10;
  g.fillRect(s * 0.1 + Math.sin(pose.t * 1.5) * s * 0.25, by - s * 0.6, s * 0.34, s * 0.2); g.restore();
}

function paintBossExtras(g: CanvasRenderingContext2D, look: CharacterLook, _pose: CritterPose, s: number, by: number) {
  const sp = look.species;
  g.strokeStyle = ink; g.lineWidth = 1.6;
  if (sp === 'scientist') {
    g.fillStyle = '#e8e8e0';
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(-s * 0.75 + i * s * 0.22, by - s * 0.92 - (i % 2) * 3, s * 0.2, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#222'; g.lineWidth = 2.4; g.fillStyle = 'rgba(80,200,255,0.35)';
    g.beginPath(); g.arc(s * 0.05, by - s * 0.3, s * 0.28, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(s * 0.52, by - s * 0.3, s * 0.26, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#f2f2ee'; g.strokeStyle = ink; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-s * 0.95, by + s * 0.05); g.lineTo(-s * 0.7, by + s * 0.98); g.lineTo(s * 0.1, by + s * 0.98); g.lineTo(-s * 0.1, by - s * 0.1); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#5aff6a'; roundRect(g, -s * 0.55, by + s * 0.35, s * 0.18, s * 0.38, 2); g.fill(); g.stroke();
  } else if (sp === 'shaman') {
    const cols = ['#b8402a', '#d8a030', '#3a7ab8', '#5a9a3a', '#8a3a8a'];
    for (let i = 0; i < 5; i++) {
      g.fillStyle = cols[i]; g.save(); g.translate(-s * 0.1, by - s * 0.82); g.rotate(-0.9 + i * 0.4);
      g.beginPath(); g.ellipse(0, -s * 0.75, s * 0.13, s * 0.6, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.moveTo(0, -s * 0.2); g.lineTo(0, -s * 1.3); g.stroke(); g.strokeStyle = ink; g.restore();
    }
    g.fillStyle = '#c8b078'; g.beginPath(); g.ellipse(-s * 0.1, by - s * 0.78, s * 0.75, s * 0.17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#e8e0c8'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-s * 0.5 + i * s * 0.3, by + s * 0.2); g.lineTo(-s * 0.42 + i * s * 0.3, by + s * 0.45); g.lineTo(-s * 0.34 + i * s * 0.3, by + s * 0.2); g.fill(); }
    g.strokeStyle = '#5a3a1c'; g.lineWidth = 3; g.beginPath(); g.moveTo(-s * 1.1, by + s * 1); g.lineTo(-s * 1.2, by - s * 1.8); g.stroke();
    g.save(); g.fillStyle = '#7affc8'; g.shadowColor = '#7affc8'; g.shadowBlur = 10; g.beginPath(); g.arc(-s * 1.2, by - s * 1.9, s * 0.18, 0, Math.PI * 2); g.fill(); g.restore();
  } else if (sp === 'grunt') {
    g.fillStyle = '#f0e8d8'; g.beginPath(); g.moveTo(s * 0.55, by + s * 0.12); g.lineTo(s * 0.62, by + s * 0.35); g.lineTo(s * 0.7, by + s * 0.1); g.fill();
  }
}

// ------------------------------------------------------------------ masks
/** Head-gear, drawn on the head with contact shadows so it sits on the head instead of floating over it. */
export function drawMask(g: CanvasRenderingContext2D, maskId: string, s: number, by: number, tint?: string): void {
  // item icons pass their own colour: other masks that share this icon keep their old drawing
  if ((!tint || tint === getItem(maskId)?.color) && drawSvgMaskAlone(g, maskId, s, by + s)) return;
  const it = getItem(maskId);
  const tc = tint ?? it?.color ?? '#888888';
  g.save();
  g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.09);
  g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = s * 0.18; g.shadowOffsetY = s * 0.06;
  const metal = (x0: number, y0: number, x1: number, y1: number, base: string) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, shade(base, 55)); gr.addColorStop(0.45, base); gr.addColorStop(1, shade(base, -65)); return gr; };
  const noShadow = () => { g.shadowColor = 'transparent'; };
  switch (it?.icon) {
    case 'mask_gas': {
      g.fillStyle = metal(s * 0.2, by - s * 0.3, s * 0.9, by + s * 0.4, '#5d6b4a');
      g.beginPath(); g.ellipse(s * 0.5, by + s * 0.05, s * 0.45, s * 0.36, 0, 0, Math.PI * 2); g.fill(); g.stroke(); noShadow();
      g.strokeStyle = '#2a3020'; g.lineWidth = s * 0.12; g.beginPath(); g.ellipse(0, by - s * 0.05, s * 0.98, s * 0.28, 0, Math.PI * 0.05, Math.PI * 0.95, true); g.stroke();
      g.fillStyle = metal(s * 0.6, by + s * 0.05, s * 1.0, by + s * 0.45, '#3a4430');
      g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.08);
      g.beginPath(); g.arc(s * 0.82, by + s * 0.25, s * 0.24, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(s * 0.82, by + s * 0.25, s * (0.06 + i * 0.04), 0, Math.PI * 2); g.stroke(); }
      for (const ex of [0.05, 0.5]) { const lg = g.createRadialGradient(ex * s - s * 0.05, by - s * 0.38, 1, ex * s, by - s * 0.3, s * 0.2); lg.addColorStop(0, '#e8f0d8'); lg.addColorStop(1, '#3a5040'); g.fillStyle = lg; g.strokeStyle = '#2a2a20'; g.lineWidth = s * 0.07; g.beginPath(); g.arc(ex * s, by - s * 0.3, s * 0.18, 0, Math.PI * 2); g.fill(); g.stroke(); }
      break;
    }
    case 'mask_plague': {
      g.fillStyle = metal(-s, by - s, s, by + s * 0.3, '#3c3a34');
      g.beginPath(); g.ellipse(0, by - s * 0.45, s * 1.02, s * 0.62, 0, Math.PI * 0.95, Math.PI * 0.05); g.lineTo(s * 0.7, by + s * 0.1); g.lineTo(-s * 0.9, by + s * 0.05); g.closePath(); g.fill(); g.stroke(); noShadow();
      const bk = g.createLinearGradient(s * 0.3, by - s * 0.2, s * 1.6, by + s * 0.3); bk.addColorStop(0, '#6a5a44'); bk.addColorStop(1, '#2a2218');
      g.fillStyle = bk; g.beginPath(); g.moveTo(s * 0.3, by - s * 0.2); g.quadraticCurveTo(s * 1.3, by - s * 0.05, s * 1.7, by + s * 0.45); g.quadraticCurveTo(s * 1.1, by + s * 0.3, s * 0.35, by + s * 0.25); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(s * (0.5 + i * 0.25), by - s * 0.13 + i * s * 0.06); g.lineTo(s * (0.5 + i * 0.25), by + s * 0.26 + i * s * 0.03); g.stroke(); }
      for (const ex of [0.02, 0.48]) { const lg = g.createRadialGradient(ex * s - 2, by - s * 0.38, 1, ex * s, by - s * 0.32, s * 0.2); lg.addColorStop(0, '#fff2c0'); lg.addColorStop(1, '#8a4a10'); g.fillStyle = lg; g.strokeStyle = '#8a7a50'; g.lineWidth = s * 0.08; g.beginPath(); g.arc(ex * s, by - s * 0.32, s * 0.19, 0, Math.PI * 2); g.fill(); g.stroke(); }
      g.fillStyle = '#c8b080'; for (const x of [-0.7, -0.4]) { g.beginPath(); g.arc(x * s, by - s * 0.5, s * 0.06, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'mask_medic': {
      g.fillStyle = metal(0, by - s * 1.2, 0, by - s * 0.6, '#f2f0ea');
      g.beginPath(); g.ellipse(0, by - s * 0.78, s * 0.9, s * 0.42, 0, Math.PI, 0); g.lineTo(s * 0.98, by - s * 0.66); g.quadraticCurveTo(0, by - s * 0.56, -s * 0.98, by - s * 0.66); g.closePath(); g.fill(); g.stroke(); noShadow();
      g.fillStyle = '#c8302a'; roundRect(g, -s * 0.09, by - s * 1.12, s * 0.18, s * 0.42, 2); g.fill(); roundRect(g, -s * 0.22, by - s * 1.0, s * 0.44, s * 0.17, 2); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s * 0.9, by - s * 0.7); g.quadraticCurveTo(0, by - s * 0.62, s * 0.9, by - s * 0.7); g.stroke();
      break;
    }
    case 'mask_visor': {
      g.fillStyle = metal(0, by - s * 0.6, 0, by - s * 0.1, '#30383e');
      roundRect(g, -s * 0.95, by - s * 0.5, s * 1.95, s * 0.36, s * 0.12); g.fill(); g.stroke(); noShadow();
      const vg = g.createLinearGradient(0, by - s * 0.55, 0, by - s * 0.15); vg.addColorStop(0, 'rgba(160,240,255,0.95)'); vg.addColorStop(1, 'rgba(20,120,180,0.9)');
      g.fillStyle = vg; roundRect(g, -s * 0.2, by - s * 0.55, s * 1.15, s * 0.36, s * 0.14); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(-s * 0.05, by - s * 0.5, s * 0.5, s * 0.05);
      g.fillStyle = '#ff5a3a'; g.beginPath(); g.arc(-s * 0.6, by - s * 0.32, s * 0.06, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'mask_horn': case 'mask_warlord': {
      const war = it?.icon === 'mask_warlord';
      g.fillStyle = metal(-s, by - s * 1.2, s, by, war ? '#7a6e5e' : '#8e98a2');
      g.beginPath(); g.ellipse(0, by - s * 0.5, s * 1.02, s * 0.66, 0, Math.PI, 0); g.lineTo(s * 1.02, by - s * 0.35); g.lineTo(-s * 1.02, by - s * 0.35); g.closePath(); g.fill(); g.stroke(); noShadow();
      // brow band + rivets
      g.fillStyle = metal(0, by - s * 0.5, 0, by - s * 0.3, war ? '#5a4a36' : '#6a727c'); g.fillRect(-s * 1.0, by - s * 0.5, s * 2.0, s * 0.16);
      g.fillStyle = '#e8dcb8'; for (let i = -4; i <= 4; i++) { g.beginPath(); g.arc(i * s * 0.22, by - s * 0.42, s * 0.04, 0, Math.PI * 2); g.fill(); }
      if (war) {
        g.fillStyle = '#8a2a22'; g.beginPath(); g.moveTo(-s * 0.2, by - s * 1.1); g.quadraticCurveTo(-s * 0.9, by - s * 1.7, -s * 1.4, by - s * 1.1); g.quadraticCurveTo(-s * 0.8, by - s * 1.3, -s * 0.1, by - s * 0.95); g.fill(); g.stroke();
        g.fillStyle = '#d8b050'; g.beginPath(); g.moveTo(s * 0.35, by - s * 0.3); g.lineTo(s * 0.55, by + s * 0.25); g.lineTo(s * 0.75, by - s * 0.3); g.closePath(); g.fill(); g.stroke(); // nose guard
      }
      for (const d of [-1, 1]) {
        const hg = g.createLinearGradient(d * s * 0.6, by - s * 0.8, d * s * 1.3, by - s * 1.8); hg.addColorStop(0, '#f4ead0'); hg.addColorStop(1, '#8a7a5a');
        g.fillStyle = hg; g.beginPath(); g.moveTo(d * s * 0.7, by - s * 0.8); g.quadraticCurveTo(d * s * 1.55, by - s * 1.15, d * s * 1.25, by - s * 1.85); g.quadraticCurveTo(d * s * 1.15, by - s * 1.2, d * s * 0.42, by - s * 1.02); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(d * s * (0.65 + i * 0.15), by - s * (0.85 + i * 0.12)); g.lineTo(d * s * (0.5 + i * 0.17), by - s * (1.0 + i * 0.1)); g.stroke(); }
        g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.09);
      }
      break;
    }
    case 'mask_goggles': {
      g.strokeStyle = '#3a2a1c'; g.lineWidth = s * 0.16; g.beginPath(); g.ellipse(0, by - s * 0.4, s * 0.99, s * 0.2, 0, Math.PI, Math.PI * 2.0); g.stroke(); noShadow();
      for (const ex of [0.02, 0.5]) {
        g.fillStyle = metal(ex * s - s * 0.3, by - s * 0.6, ex * s + s * 0.3, by, '#a88a3a'); g.strokeStyle = ink; g.lineWidth = 1.2;
        g.beginPath(); g.arc(ex * s, by - s * 0.32, s * 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
        const gr = g.createRadialGradient(ex * s - s * 0.08, by - s * 0.4, 1, ex * s, by - s * 0.32, s * 0.22); gr.addColorStop(0, '#f4fdff'); gr.addColorStop(1, tc);
        g.fillStyle = gr; g.beginPath(); g.arc(ex * s, by - s * 0.32, s * 0.21, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(ex * s - s * 0.07, by - s * 0.4, s * 0.06, s * 0.03, -0.6, 0, Math.PI * 2); g.fill();
      }
      break;
    }
    case 'mask_feathers': {
      const cols = [shade(tc, -50), tc, '#3a6aa0', tc, shade(tc, -50)];
      for (let i = 0; i < 5; i++) {
        g.save(); g.translate(0, by - s * 0.8); g.rotate(-0.8 + i * 0.4);
        const fg = g.createLinearGradient(-s * 0.12, 0, s * 0.12, 0); fg.addColorStop(0, shade(cols[i], 30)); fg.addColorStop(1, shade(cols[i], -40));
        g.fillStyle = fg; g.beginPath(); g.ellipse(0, -s * 0.55, s * 0.13, s * 0.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -s * 0.1); g.lineTo(0, -s * 1.0); g.stroke();
        g.restore();
      }
      noShadow();
      g.fillStyle = metal(0, by - s * 0.95, 0, by - s * 0.6, '#c8b078'); g.beginPath(); g.ellipse(0, by - s * 0.78, s * 0.82, s * 0.17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#3a6aa0'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.arc(i * s * 0.2, by - s * 0.78, s * 0.04, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'mask_mech': {
      g.fillStyle = metal(0, by - s, 0, by + s * 0.3, '#b8c0c8'); roundRect(g, -s * 0.4, by - s * 0.72, s * 1.4, s * 0.9, s * 0.15); g.fill(); g.stroke(); noShadow();
      g.fillStyle = '#20262c'; roundRect(g, -s * 0.15, by - s * 0.5, s * 1.0, s * 0.22, 3); g.fill();
      g.save(); g.fillStyle = tc; g.shadowColor = tc; g.shadowBlur = 8; g.fillRect(-s * 0.05, by - s * 0.45, s * 0.85, s * 0.12); g.restore();
      g.fillStyle = '#5a6068'; for (const [x, y] of [[-0.3, -0.62], [0.9, -0.62], [-0.3, 0.05], [0.9, 0.05]]) { g.beginPath(); g.arc(x * s, by + y * s, s * 0.05, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(s * (0.1 + i * 0.2), by - s * 0.15); g.lineTo(s * (0.1 + i * 0.2), by + s * 0.1); g.stroke(); }
      break;
    }
    case 'mask_hood': {
      const hg = g.createLinearGradient(-s, by - s * 1.5, s, by + s * 0.2); hg.addColorStop(0, tc); hg.addColorStop(1, shade(tc, -90));
      g.fillStyle = hg;
      g.beginPath(); g.moveTo(-s * 1.08, by + s * 0.25); g.quadraticCurveTo(-s * 0.4, by - s * 2.2, s * 1.0, by - s * 0.65); g.quadraticCurveTo(s * 0.3, by - s * 0.98, -s * 0.5, by + s * 0.1); g.closePath(); g.fill(); g.stroke(); noShadow();
      g.strokeStyle = 'rgba(160,130,220,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s * 0.9, by + s * 0.15); g.quadraticCurveTo(-s * 0.35, by - s * 1.8, s * 0.85, by - s * 0.66); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.4)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-s * (0.6 - i * 0.2), by - s * (0.2 + i * 0.3)); g.quadraticCurveTo(-s * (0.2 - i * 0.2), by - s * (0.9 + i * 0.2), s * (0.3 + i * 0.1), by - s * (0.75 + i * 0.05)); g.stroke(); }
      break;
    }
    case 'mask_samurai': {
      // samurai helmet fitted to the head: iron dome, neck guard behind, silver brow blade,
      // an eye slit right where the eyes are, and a smooth blue steel face guard below it
      const iron = '#3a3f4a';
      // neck guard: three snug plates hanging behind the head
      for (let i = 2; i >= 0; i--) {
        const y0 = by - s * 0.5 + i * s * 0.32;
        g.fillStyle = metal(-s * 1.1, y0, -s * 0.4, y0 + s * 0.34, shade(iron, -i * 6));
        g.beginPath(); g.moveTo(-s * 0.45, y0); g.lineTo(-s * (0.98 + i * 0.07), y0 + s * 0.05); g.lineTo(-s * (1.02 + i * 0.07), y0 + s * 0.36); g.lineTo(-s * 0.42, y0 + s * 0.33); g.closePath(); g.fill(); g.stroke();
        g.save(); noShadow(); g.fillStyle = '#a8b0ba';
        for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(-s * (0.6 + k * 0.25), y0 + s * 0.19, s * 0.04, 0, Math.PI * 2); g.fill(); }
        g.restore();
      }
      // iron dome down to the brow
      g.fillStyle = metal(-s, by - s * 1.15, s, by - s * 0.45, iron);
      g.beginPath(); g.ellipse(0, by - s * 0.48, s * 1.02, s * 0.68, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); noShadow();
      g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1;
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * s * 0.3, by - s * 1.12 + Math.abs(i) * s * 0.1); g.quadraticCurveTo(i * s * 0.36, by - s * 0.8, i * s * 0.36, by - s * 0.52); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.ellipse(-s * 0.3, by - s * 0.92, s * 0.32, s * 0.1, -0.35, 0, Math.PI * 2); g.fill();
      // smooth blue steel face guard under the eyes
      const blue = '#2f6f90';
      const fg = g.createLinearGradient(0, by - s * 0.12, 0, by + s * 0.62);
      fg.addColorStop(0, shade(blue, 55)); fg.addColorStop(0.35, blue); fg.addColorStop(1, shade(blue, -60));
      g.fillStyle = fg; g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.08);
      g.beginPath(); g.moveTo(-s * 0.42, by - s * 0.1); g.quadraticCurveTo(s * 0.35, by - s * 0.16, s * 1.02, by - s * 0.08);
      g.quadraticCurveTo(s * 1.1, by + s * 0.32, s * 0.7, by + s * 0.6); g.quadraticCurveTo(s * 0.1, by + s * 0.72, -s * 0.42, by + s * 0.42); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = Math.max(1, s * 0.05);
      for (const t of [0.16, 0.36]) { g.beginPath(); g.moveTo(-s * 0.38, by + t * s); g.quadraticCurveTo(s * 0.35, by + (t - 0.05) * s, s * (1.03 - t * 0.3), by + t * s); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.ellipse(s * 0.45, by - s * 0.03, s * 0.35, s * 0.045, -0.04, 0, Math.PI * 2); g.fill();
      // silver brow blade across the forehead, its tip sweeping forward over the eyes
      g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.08);
      g.fillStyle = metal(0, by - s * 0.9, 0, by - s * 0.45, '#c8d0da');
      g.beginPath(); g.moveTo(-s * 1.08, by - s * 0.5); g.quadraticCurveTo(-s * 0.2, by - s * 0.62, s * 0.5, by - s * 0.62);
      g.quadraticCurveTo(s * 1.0, by - s * 0.7, s * 1.38, by - s * 0.92); g.quadraticCurveTo(s * 1.22, by - s * 0.58, s * 0.5, by - s * 0.5);
      g.quadraticCurveTo(-s * 0.2, by - s * 0.48, -s * 1.08, by - s * 0.4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = shade(tc, -20); g.beginPath(); g.moveTo(s * 0.12, by - s * 0.6); g.lineTo(s * 0.24, by - s * 0.76); g.lineTo(s * 0.36, by - s * 0.6); g.lineTo(s * 0.24, by - s * 0.5); g.closePath(); g.fill(); g.stroke();
      break;
    }
    case 'mask_panama': {
      // woven straw brim + crown with a dark band
      const straw = (x0: number, y0: number, x1: number, y1: number) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#f6ead0'); gr.addColorStop(0.5, '#e2cc98'); gr.addColorStop(1, '#a88a58'); return gr; };
      g.fillStyle = straw(0, by - s * 0.95, 0, by - s * 0.6);
      g.beginPath(); g.ellipse(0, by - s * 0.72, s * 1.45, s * 0.24, -0.04, 0, Math.PI * 2); g.fill(); g.stroke(); noShadow();
      g.fillStyle = straw(0, by - s * 1.5, 0, by - s * 0.75);
      g.beginPath(); g.moveTo(-s * 0.72, by - s * 0.78); g.quadraticCurveTo(-s * 0.78, by - s * 1.42, -s * 0.2, by - s * 1.46); g.quadraticCurveTo(0, by - s * 1.36, s * 0.2, by - s * 1.46);
      g.quadraticCurveTo(s * 0.78, by - s * 1.42, s * 0.72, by - s * 0.78); g.quadraticCurveTo(0, by - s * 0.68, -s * 0.72, by - s * 0.78); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#3a2a1e'; g.beginPath(); g.moveTo(-s * 0.74, by - s * 0.98); g.quadraticCurveTo(0, by - s * 0.86, s * 0.74, by - s * 0.98); g.lineTo(s * 0.73, by - s * 0.82); g.quadraticCurveTo(0, by - s * 0.7, -s * 0.73, by - s * 0.82); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(120,90,50,0.35)'; g.lineWidth = 1;
      for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(i * s * 0.24, by - s * 0.86); g.lineTo(i * s * 0.27, by - s * 0.58); g.stroke(); }
      break;
    }
    case 'mask_crown': {
      g.fillStyle = metal(0, by - s * 1.5, 0, by - s * 0.75, '#c8a038');
      g.beginPath();
      g.moveTo(-s * 0.65, by - s * 0.78); g.lineTo(-s * 0.75, by - s * 1.4); g.lineTo(-s * 0.33, by - s * 1.05); g.lineTo(0, by - s * 1.6); g.lineTo(s * 0.33, by - s * 1.05); g.lineTo(s * 0.75, by - s * 1.4); g.lineTo(s * 0.65, by - s * 0.78);
      g.quadraticCurveTo(0, by - s * 0.66, -s * 0.65, by - s * 0.78); g.closePath(); g.fill(); g.stroke(); noShadow();
      g.fillStyle = metal(0, by - s * 0.95, 0, by - s * 0.75, '#8a6a20'); g.beginPath(); g.moveTo(-s * 0.66, by - s * 0.92); g.quadraticCurveTo(0, by - s * 0.8, s * 0.66, by - s * 0.92); g.lineTo(s * 0.65, by - s * 0.78); g.quadraticCurveTo(0, by - s * 0.66, -s * 0.65, by - s * 0.78); g.fill();
      for (const [x, c] of [[-0.4, '#3ac8e8'], [0, '#e83a4a'], [0.4, '#3ac8e8']] as const) { const gg = g.createRadialGradient(x * s - 1, by - s * 0.88, 0.5, x * s, by - s * 0.85, s * 0.09); gg.addColorStop(0, '#ffffff'); gg.addColorStop(1, c); g.fillStyle = gg; g.beginPath(); g.arc(x * s, by - s * 0.85, s * 0.08, 0, Math.PI * 2); g.fill(); }
      break;
    }
  }
  g.restore();
}

// ------------------------------------------------------------------ unified lighting pass
let layer: HTMLCanvasElement | null = null;

/**
 * Draw a critter with feet at the current origin. The figure is painted to an
 * offscreen layer at screen resolution and then lit as one object.
 */
export function drawCritterBody(g: CanvasRenderingContext2D, look: CharacterLook, pose: CritterPose): void {
  const m = g.getTransform();
  const sc = Math.max(0.2, Math.hypot(m.a, m.b));
  const s = look.size;
  const W = Math.ceil(s * 7 * sc), H = Math.ceil(s * 7 * sc);
  if (typeof document === 'undefined' || W > 2048 || H > 2048) { paintCritter(g, look, pose); return; }
  if (!layer) layer = document.createElement('canvas');
  if (layer.width < W + 2 || layer.height < H + 2) { layer.width = Math.max(W + 2, layer.width); layer.height = Math.max(H + 2, layer.height); }
  const lg = layer.getContext('2d')!;
  lg.setTransform(1, 0, 0, 1, 0, 0);
  // clear the whole layer: stale pixels from an earlier, larger figure would bleed in at the edges as a faint box
  lg.clearRect(0, 0, layer.width, layer.height);
  const fx = W / 2, fy = H * 0.72;
  lg.setTransform(sc, 0, 0, sc, fx, fy);
  paintCritter(lg, look, pose);
  // one key light for the whole figure: highlight upper-left (in world space), shade lower-right
  const flip = Math.sign(m.a) || 1;
  lg.globalCompositeOperation = 'source-atop';
  if (pose.anim && pose.anim.red > 0) { lg.fillStyle = `rgba(255,42,36,${pose.anim.red})`; lg.fillRect(-s * 4, -s * 6, s * 8, s * 9); }
  const lx = -s * 0.7 * flip, ly = -s * 2.0;
  const light = lg.createRadialGradient(lx, ly, s * 0.2, lx, ly, s * 3.2);
  light.addColorStop(0, 'rgba(255,245,220,0.16)'); light.addColorStop(0.45, 'rgba(255,245,220,0)'); light.addColorStop(0.75, 'rgba(10,15,35,0.12)'); light.addColorStop(1, 'rgba(10,15,35,0.32)');
  lg.fillStyle = light; lg.fillRect(-s * 4, -s * 5, s * 8, s * 7);
  lg.globalCompositeOperation = 'source-over';
  g.save();
  g.scale(1 / sc, 1 / sc);
  // copy with a 2px transparent margin so filtering never samples outside the cleared area
  g.drawImage(layer, 0, 0, W + 2, H + 2, -fx, -fy, W + 2, H + 2);
  g.restore();
}

/** Weapon held at the aim angle (critter-local, facing right). */
/** The weapon in the hand: missing right after it was thrown, then a new one pops up. */
function drawHeld(g: CanvasRenderingContext2D, id: string, s: number, move?: Motion): boolean {
  const grow = move?.grow ?? 1;
  if (grow <= 0) return true;
  g.save(); g.scale(grow, grow);
  const drawn = drawHeldArt(g, id, s, move?.empty);
  g.restore(); return drawn;
}

export function drawHeldWeapon(g: CanvasRenderingContext2D, kind: string, color: string, s: number, aim: number, look?: CharacterLook, use?: { itemId: string; charId: string; fx?: WeaponFx; empty?: boolean }): void {
  g.save();
  g.translate(s * 0.2, -s * 0.9);
  if (use?.fx) use.fx.drawMove(g, use.charId, s);
  if (use) { const at = turnPoint(use.itemId); g.translate(at.x * s, at.y * s); }
  if (!use || !isLevel(use.itemId)) g.rotate(-aim);
  const move = use?.fx?.motion(use.charId, use.itemId);
  if (move) { const p = pawOn(use!.itemId); g.translate(s * p.x, s * p.y); g.rotate(move.turn); g.translate(-s * (p.x + move.kick), -s * p.y); }
  // the weapon's own picture, held at its grip point
  if (use && hasHeldArt(use.itemId) && drawHeld(g, use.itemId, s, use.empty ? { turn: 0, kick: 0, empty: true } : move)) {
    if (look && look.species !== 'mech' && look.species !== 'shadow') {
      g.fillStyle = lit(g, 0, 0, s * 0.32, look.species === 'felid' ? look.body : pawColor(look)); g.strokeStyle = ink; g.lineWidth = s * 0.11;
      g.beginPath(); g.ellipse(0, s * 0.04, s * 0.31, s * 0.27, 0, 0, Math.PI * 2); g.stroke(); g.fill();
    }
    g.restore(); return;
  }
  g.strokeStyle = ink; g.lineWidth = 1.2;
  const metal = (y0: number, y1: number, base: string) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, shade(base, 60)); gr.addColorStop(0.4, base); gr.addColorStop(1, shade(base, -60)); return gr; };
  const wood = (y0: number, y1: number) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#a87a4a'); gr.addColorStop(1, '#4a2e18'); return gr; };
  switch (kind) {
    case 'grapple':
      g.fillStyle = metal(-3, 3, '#4a4f56'); roundRect(g, -2, -3, s * 1.3, 6, 2); g.fill(); g.stroke();
      g.fillStyle = metal(-6, 6, '#b8bec6'); g.beginPath(); g.moveTo(s * 1.3, -6); g.lineTo(s * 1.65, 0); g.lineTo(s * 1.3, 6); g.closePath(); g.fill(); g.stroke(); break;
    case 'melee':
      g.fillStyle = wood(-2, 3); roundRect(g, 0, -2, s * 0.9, 5, 2); g.fill(); g.stroke();
      g.fillStyle = metal(-3, 3, '#9aa2aa'); roundRect(g, s * 0.8, -2.5, s * 0.65, 5, 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(s * 1.5, 0, 5.5, 0.6, Math.PI * 2 - 0.6); g.lineTo(s * 1.5, 0); g.fill(); g.stroke(); break;
    case 'pellets': case 'bullet':
      g.fillStyle = wood(-2, 7); roundRect(g, -7, -2, 12, 8, 3); g.fill(); g.stroke();
      g.fillStyle = metal(-3, 3, '#4a5058'); roundRect(g, 0, -3, s * 1.8, 6, 2); g.fill(); g.stroke();
      g.fillStyle = shade(color, 0); g.fillRect(s * 0.4, 2, s * 0.6, 3);
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(2, -2.5, s * 1.6, 1.2); break;
    case 'rocket': case 'homing':
      g.fillStyle = metal(-5, 5, color); roundRect(g, -s * 0.6, -5, s * 2, 10, 4); g.fill(); g.stroke();
      g.fillStyle = '#222'; g.fillRect(s * 1.3, -6, 4, 12);
      g.fillStyle = metal(-2, 6, '#3a3a3a'); g.fillRect(-s * 0.05, 4, 4, 6);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(-s * 0.5, -4, s * 1.8, 1.5); break;
    case 'hammer': {
      g.fillStyle = wood(-2, 3); roundRect(g, -2, -2.5, s * 1.25, 5, 2); g.fill(); g.stroke();
      g.fillStyle = metal(-9, 9, '#8a929c'); roundRect(g, s * 1.05, -9, s * 0.55, 18, 2); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(s * 1.08, -8, s * 0.5, 2);
      g.fillStyle = '#5a3a20'; g.fillRect(s * 0.95, -3.5, 3, 7); break;
    }
    case 'dynamite': {
      for (const dy of [-4, 0, 4]) { g.fillStyle = metal(dy - 2, dy + 2, '#c8302a'); roundRect(g, s * 0.2, dy - 2, s * 0.9, 4, 1.5); g.fill(); g.stroke(); }
      g.fillStyle = '#3a2a1a'; g.fillRect(s * 0.55, -6, 3, 12);
      g.strokeStyle = '#3a2a1a'; g.beginPath(); g.moveTo(s * 1.1, 0); g.quadraticCurveTo(s * 1.35, -5, s * 1.45, -2); g.stroke(); break;
    }
    case 'molotov': {
      g.fillStyle = 'rgba(120,170,90,0.9)'; roundRect(g, s * 0.2, -5, s * 0.7, 10, 3); g.fill(); g.stroke();
      g.fillStyle = '#c8a030'; g.fillRect(s * 0.25, -1, s * 0.6, 5);
      g.fillStyle = '#6a8a5a'; g.fillRect(s * 0.9, -2.5, s * 0.3, 5);
      g.fillStyle = '#e8dcc0'; g.fillRect(s * 1.18, -2, s * 0.25, 4);
      g.fillStyle = '#ffb030'; g.beginPath(); g.arc(s * 1.5, 0, 3, 0, Math.PI * 2); g.fill(); break;
    }
    case 'drill': {
      g.fillStyle = metal(-6, 6, '#d8a030'); roundRect(g, -4, -6, s * 0.95, 12, 3); g.fill(); g.stroke();
      g.fillStyle = metal(-5, 5, '#8a929c'); g.beginPath(); g.moveTo(s * 0.9, -5); g.lineTo(s * 1.75, 0); g.lineTo(s * 0.9, 5); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.45)'; for (let i = 0; i < 4; i++) { const x = s * (1.0 + i * 0.18); g.beginPath(); g.moveTo(x, -4 + i); g.lineTo(x + s * 0.1, 4 - i); g.stroke(); }
      break;
    }
    case 'grenade': case 'mortar': {
      const gr = g.createRadialGradient(s * 0.55, -2, 1, s * 0.6, 0, 6); gr.addColorStop(0, shade(color, 50)); gr.addColorStop(1, shade(color, -50));
      g.fillStyle = gr; g.beginPath(); g.arc(s * 0.6, 0, 6, 0, Math.PI * 2); g.fill(); g.stroke(); break;
    }
    default: {
      const gr = g.createRadialGradient(s * 0.45, -2, 1, s * 0.5, 0, 6); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, color);
      g.fillStyle = gr; g.beginPath(); g.arc(s * 0.5, 0, 5, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
  // the front paw grips the weapon, drawn over it so it reads as holding
  if (look && look.species !== 'mech' && look.species !== 'shadow') paw(g, look, s * 0.28, s * 0.08, s);
  g.restore();
}

export function drawCharacter(g: CanvasRenderingContext2D, c: Character, t: number, active: boolean, anim?: Pose, fx?: WeaponFx): void {
  const it = getItem(c.weaponId);
  const s = c.look.size;
  g.save();
  g.translate(c.x, c.y);
  // Felid climbing mode: turn the whole body so its feet point at the surface (walls, ceilings)
  if (c.climb) { g.translate(0, -s); g.rotate(climbRotation(c)); g.translate(0, s); }
  g.scale(c.facing, 1);
  if (c.cling && c.grounded) { g.translate(0, -s * 0.2); g.rotate(-Math.PI / 2 * 0.85); } // felid on a wall: feet to the wall
  if (c.spin !== undefined) { g.translate(0, -s); g.rotate(-c.spin); g.translate(0, s); } // backflip
  const blink = Math.sin(t * 1.3 + c.x) > 0.985;
  const look = c.artifact && c.look.artifact !== c.artifact ? (c.look = { ...c.look, artifact: c.artifact }) : c.look;
  const worn = c.jetFuel > 0; // the jetpack is on the back, not in the hand
  if (worn) drawWornJetpack(g, s, active && !c.grounded, t);
  const holding = !!(active && it?.weapon && !(worn && it.id === 'jetpack') && c.look.species !== 'drone' && c.spin === undefined && c.rope?.state !== 'attached');
  drawCritterBody(g, look, { facing: c.facing, t: t + c.x * 0.01, hurt: c.hurtT, frozen: c.statuses.some((st) => st.id === 'frozen'), blink, holding, anim });
  if (holding) {
    if (anim) {
      // the gun goes where the body goes, but keeps pointing exactly where the player aims
      const m = poseBones(anim).body, k = s / SVG_R, hx = FOOT.x + 0.2 * SVG_R, hy = FOOT.y - 0.9 * SVG_R;
      g.translate((m[0] * hx + m[2] * hy + m[4] - hx) * k, (m[1] * hx + m[3] * hy + m[5] - hy) * k);
    }
    // a running drill shakes and points where it digs
    const aim = c.drill ? (c.facing === 1 ? -c.drill.angle : c.drill.angle - Math.PI) + Math.sin(t * 90) * 0.05 : c.aimAngle;
    drawHeldWeapon(g, it!.weapon!.kind, it!.color, s, aim, look, { itemId: it!.id, charId: c.id, fx, empty: !!c.rope });
  }
  g.restore();
}

/** Render a portrait (for UI) to a data URL. */
const portraitCache = new Map<string, string>();
/** Portraits handed out before their SVG art had loaded: swapped in every <img> once it has. */
const portraitPending = new Map<string, { look: CharacterLook; size: number; zoom: number; tries: number }>();
let pendingTimer = 0;
let pendingSeq = 0;

function renderPortrait(look: CharacterLook, size: number, zoom: number): string {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d')!;
  const sc = (size * zoom) / look.size;
  g.translate(size / 2, size * 0.86);
  g.scale(sc, sc);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(0, 0, look.size * 1.1, look.size * 0.18, 0, 0, Math.PI * 2); g.fill();
  drawCritterBody(g, look, { facing: 1, t: 0 });
  return c.toDataURL();
}

function flushPortraits(): void {
  pendingTimer = 0;
  for (const [stand, p] of portraitPending) {
    if (!lookReady(p.look) && --p.tries > 0) continue;
    portraitPending.delete(stand);
    const url = renderPortrait(p.look, p.size, p.zoom);
    portraitCache.set(JSON.stringify(p.look) + p.size + ':' + p.zoom, url);
    document.querySelectorAll('img').forEach((im) => { if (im.getAttribute('src') === stand) im.src = url; });
  }
  if (portraitPending.size) pendingTimer = window.setTimeout(flushPortraits, 120);
}

export function portraitURL(look: CharacterLook, size = 64, zoom = 0.3): string {
  const key = JSON.stringify(look) + size + ':' + zoom;
  const hit = portraitCache.get(key);
  if (hit) return hit;
  const url = renderPortrait(look, size, zoom);
  if (lookReady(look)) { portraitCache.set(key, url); return url; }
  // still loading: a stand-in (shadow only) with its own tag, replaced in place as soon as the art is in
  const stand = `${url}#p${++pendingSeq}`;
  portraitPending.set(stand, { look, size, zoom, tries: 60 });
  if (!pendingTimer) pendingTimer = window.setTimeout(flushPortraits, 120);
  return stand;
}
