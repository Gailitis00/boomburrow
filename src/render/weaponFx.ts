/**
 * Weapon effects in a fight: swing arcs, throws, recoil, muzzle flash, smoke, flying shells, everything that flies, and impacts.
 * Only pictures: it reads what the battle reports in `weaponEvents` and never changes the fight.
 */
import type { Character } from '../data/types';
import type { WeaponEvent } from '../game/battle';
import { drawSwap, SWAP_TIME, type SwapEvent } from './specials';
import { GRIP, drawHeldArt, drawLoose, drawShotArt, isThrown, shotLength, weaponEnd } from './heldWeapons';

type G = CanvasRenderingContext2D;
const INK = '#2a1a2e';
/** Seconds each part of a swing takes: lift, slam, hold, back to the aim. */
const SWING = { lift: 0.07, slam: 0.09, hold: 0.13, back: 0.16 };
const SWING_TIME = SWING.lift + SWING.slam + SWING.hold + SWING.back;
const RAISED = -1.9, DOWN = 0.45;
/** The sparks of a melee hit wait for the weapon to come down. */
const HIT_DELAY = SWING.lift + SWING.slam;
const SHOT_TIME = 0.8, IMPACT_TIME = 0.34, BLAST_TIME = 0.55, TITAN_TIME = 1.1, PUFF_TIME = 0.45, BEAM_TIME = 0.4;
/** A throw: the arm swings, stays empty, and takes out the next one. */
const THROW = { swing: 0.12, empty: 0.7, grow: 0.2 };
const USE_TIME = 0.8, WRECK_TIME = 1.3;
const THROW_TIME = THROW.empty + THROW.grow;

interface Look { edge: string; mid: string; core: string; shell?: string; pellet?: [string, string]; fire?: boolean; /** smoke: shade and light */ smoke?: [string, string]; /** fire out of the back too */ back?: boolean; /** how long a bullet's streak is, and how wide */ streak?: [number, number]; beam?: boolean }
const SMOKE: [string, string] = ['#d5c8de', '#ffffff'];
const HOT: [string, string] = ['#f2542a', '#ffc23a'];
const PLAIN: Look = { edge: '#ff9a2a', mid: '#ffd83a', core: '#fffbe0', pellet: ['#f2a933', '#ffe9a0'] };
const LOOKS: Record<string, Look> = {
  wrench: { edge: '#a9b6d6', mid: '#e3ecfa', core: '#ffffff' },
  heavy_wrench: { edge: '#1fa39c', mid: '#ffd83a', core: '#fffbe0' },
  hammer: { edge: '#3f86c6', mid: '#a5dcf6', core: '#ffffff' },
  shotgun: { ...PLAIN, shell: '#d2323c' },
  sawed_off: { ...PLAIN, shell: '#d2323c' },
  dragon_shotgun: { edge: '#f2442a', mid: '#ffa52e', core: '#fff3b0', shell: '#f2a933', pellet: ['#f2542a', '#ffd83a'], fire: true },
  hunting_rifle: { ...PLAIN, shell: '#f2a933', streak: [58, 5] },
  sniper: { edge: '#ff4a4a', mid: '#ffb0a0', core: '#ffffff', shell: '#f2a933', streak: [130, 5.5] },
  railgun: { edge: '#1f8fd8', mid: '#7cf4ff', core: '#ffffff', smoke: ['#7cdcf2', '#e6ffff'], beam: true },
  bazooka: { ...PLAIN, back: true },
  plasma_bazooka: { edge: '#a82ae0', mid: '#ff6af0', core: '#ffe6ff', smoke: ['#d06af0', '#ffc8ff'], back: true },
  homing_missile: PLAIN,
  airstrike: PLAIN,
  meteor_shower: { edge: '#f2442a', mid: '#ffa52e', core: '#fff8d8', smoke: ['#4a3a50', '#8a7484'] },
  dynamite: PLAIN,
  oil_barrel: { edge: '#f2442a', mid: '#ff9a2a', core: '#fff3b0', smoke: ['#2f2542', '#5c4c70'] },
  grenade: PLAIN,
  magnet_bomb: { edge: '#2f7ae0', mid: '#7ad0ff', core: '#ffffff', smoke: ['#a9b6d6', '#eef4ff'] },
  swap_ray: { edge: '#7f3fc8', mid: '#5af0dc', core: '#ffffff', smoke: ['#c78aff', '#f0d8ff'] },
  titan_grenade: { edge: '#f2442a', mid: '#ffa52e', core: '#fff8d8', smoke: ['#4a3a50', '#8a7484'] },
  cluster_mortar: PLAIN,
  poison_grenade: { edge: '#3f9a3c', mid: '#a8f03a', core: '#f4ffc0', smoke: ['#8edb2e', '#d8ff7a'] },
  toxic_cluster: { edge: '#3f9a3c', mid: '#a8f03a', core: '#f4ffc0', smoke: ['#8edb2e', '#d8ff7a'] },
  plague_mortar: { edge: '#1f7a64', mid: '#5aff8a', core: '#f0ffd0', smoke: ['#4c3f60', '#5ad89a'] },
  freeze_orb: { edge: '#3f8ede', mid: '#9be6ff', core: '#ffffff', smoke: ['#9bd8ff', '#ffffff'] },
  frost_mortar: { edge: '#3f8ede', mid: '#9be6ff', core: '#ffffff', smoke: ['#9bd8ff', '#ffffff'] },
  shock_orb: { edge: '#e08a2a', mid: '#ffe03a', core: '#ffffff', smoke: ['#ffe07a', '#fffbe0'] },
  storm_orb: { edge: '#7f3fc8', mid: '#ffe03a', core: '#ffffff', smoke: ['#9a66d8', '#e0c0ff'] },
  medkit: { edge: '#ff5d6c', mid: '#ff9aa8', core: '#ffffff' },
  bubble_shield: { edge: '#ff7ac8', mid: '#a5dcff', core: '#ffffff' },
  bunker: { edge: '#a09aac', mid: '#d9d3dc', core: '#ffffff' },
  molotov: { edge: '#f2442a', mid: '#ffa52e', core: '#fff3b0', smoke: ['#ff8a2a', '#ffd83a'] },
};
const lookOf = (id: string): Look => LOOKS[id] ?? PLAIN;

/** Explosions that throw out pieces of rock. */
const ROCKY: Record<string, { rocks: number; speed: number; size: number }> = { meteor_shower: { rocks: 11, speed: 260, size: 1 }, titan_grenade: { rocks: 24, speed: 420, size: 1.5 } };

interface Move { kind: 'swing' | 'shot' | 'throw' | 'use'; weaponId: string; t: number; aim: number }
interface Impact { x: number; y: number; r: number; t: number; look: Look; seed: number; blast: boolean }
interface Puff { x: number; y: number; r: number; t: number; look: Look }
interface Beam { x0: number; y0: number; x1: number; y1: number; t: number; look: Look }
/** What the effects need to know about something in flight. */
export interface Flying { id: number; weaponId: string; /** the weapon a bomblet came out of */ art?: string; x: number; y: number; vx: number; vy: number; age: number; ox?: number; oy?: number; travelled?: number; /** a Magnet Bomb holding on to the ground */ stuck?: boolean; fuse?: number }
export interface Motion { turn: number; kick: number; /** size of the weapon in the hand: 0 = just thrown */ grow?: number; /** the launcher's rocket is gone */ empty?: boolean }
const STILL: Motion = { turn: 0, kick: 0 };

const lasts = (i: Impact) => (!i.blast ? IMPACT_TIME : i.look === LOOKS.titan_grenade ? TITAN_TIME : BLAST_TIME);
const ease = (t: number) => 1 - (1 - t) ** 3;
const part = (t: number, from: number, long: number) => Math.max(0, Math.min(1, (t - from) / long));

export class WeaponFx {
  private moves = new Map<string, Move>();
  private impacts: Impact[] = [];
  private puffs: Puff[] = [];
  private beams = new Map<number, Beam>();
  /** pieces of a burst oil barrel */
  private wrecks: { x: number; y: number; vx: number; vy: number; a: number; spin: number; t: number; kind: number }[] = [];
  /** where each flying thing last left a puff */
  private tails = new Map<number, { x: number; y: number }>();
  /** rock thrown out by a meteor */
  private rocks: { x: number; y: number; vx: number; vy: number; a: number; spin: number; t: number; size: number }[] = [];
  /** places traded by the Swap Ray */
  private swaps: { e: SwapEvent; t: number }[] = [];
  /** seconds since the start, for things that turn */
  clock = 0;
  private count = 0;

  /** Take the battle's new events and move everything on. */
  update(events: WeaponEvent[], chars: Character[], dt: number, flying: Flying[] = []): void {
    this.clock += dt;
    for (const s of this.swaps) s.t += dt;
    this.swaps = this.swaps.filter((s) => s.t < SWAP_TIME);
    for (const m of this.moves.values()) m.t += dt;
    for (const [id, m] of this.moves) if (m.t > (m.kind === 'swing' ? SWING_TIME : m.kind === 'throw' ? THROW_TIME : m.kind === 'use' ? USE_TIME : SHOT_TIME)) this.moves.delete(id);
    for (const i of this.impacts) i.t += dt;
    this.impacts = this.impacts.filter((i) => i.t < lasts(i));
    for (const p of this.puffs) p.t += dt;
    this.puffs = this.puffs.filter((p) => p.t < PUFF_TIME);
    for (const w of this.wrecks) { w.t += dt; w.vy += 760 * dt; w.x += w.vx * dt; w.y += w.vy * dt; w.a += w.spin * dt; }
    this.wrecks = this.wrecks.filter((w) => w.t < WRECK_TIME);
    for (const r of this.rocks) { r.t += dt; r.vy += 760 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.spin * dt; }
    this.rocks = this.rocks.filter((r) => r.t < WRECK_TIME);
    this.follow(flying, dt);
    for (const e of events) {
      if (e.kind === 'impact' && e.weaponId === 'oil_barrel') for (let k = 0; k < 8; k++) { const a = -Math.PI * (0.12 + (0.76 * k) / 7), v = 330 + ((k * 137) % 5) * 55; this.wrecks.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: k * 1.3, spin: (k % 2 ? 1 : -1) * (8 + (k % 3) * 4), t: 0, kind: k % 4 }); }
      if (e.kind === 'impact' && ROCKY[e.weaponId]) for (let k = 0, all = ROCKY[e.weaponId].rocks; k < all; k++) { const n = this.count++, a = -Math.PI * (0.08 + (0.84 * k) / (all - 1)), v = ROCKY[e.weaponId].speed + ((n * 137) % 7) * 55; this.rocks.push({ x: e.x, y: e.y - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: n * 1.3, spin: (k % 2 ? 1 : -1) * (5 + (n % 4) * 3), t: 0, size: (4.5 + ((n * 7) % 5) * 1.5) * ROCKY[e.weaponId].size }); }
      if (e.kind === 'impact') this.impacts.push({ x: e.x, y: e.y, r: e.melee ? 19 : e.blast ? e.blast * (ROCKY[e.weaponId] ? 1.05 : 0.72) : lookOf(e.weaponId).beam ? 20 : lookOf(e.weaponId).streak ? 14 : 10, blast: !!e.blast, t: e.melee ? -HIT_DELAY : 0, look: lookOf(e.weaponId), seed: this.count++ });
      else if (e.kind === 'swap') this.swaps.push({ e, t: 0 });
      else { const c = chars.find((o) => o.id === e.charId); if (c) this.moves.set(c.id, { kind: e.kind, weaponId: e.weaponId, t: 0, aim: c.aimAngle }); }
    }
    events.length = 0;
  }

  /** Smoke behind rockets, sparks behind a bottle, the railgun's beam. */
  private follow(flying: Flying[], dt: number): void {
    for (const [id, b] of this.beams) { b.t += dt; if (b.t > BEAM_TIME) this.beams.delete(id); }
    const now = new Set<number>();
    for (const p of flying) {
      const look = LOOKS[p.weaponId];
      if (!look) continue;
      now.add(p.id);
      if (look.beam) {
        const v = Math.hypot(p.vx, p.vy) || 1, off = barrel(p.weaponId, 15);
        if ((p.travelled ?? 0) > off) this.beams.set(p.id, { x0: (p.ox ?? p.x) + (p.vx / v) * off, y0: (p.oy ?? p.y) + (p.vy / v) * off, x1: p.x, y1: p.y, t: 0, look });
        continue;
      }
      if (!TRAILS.has(p.weaponId)) continue;
      const v = Math.hypot(p.vx, p.vy) || 1, back = !ROCKETS.has(p.weaponId) ? 0 : shotLength(p.weaponId) * 0.6;
      if ((p.travelled ?? 0) < back + (isThrown(p.weaponId) ? 8 : barrel(p.weaponId, 15))) continue; // not over the shooter's face
      const x = p.x - (p.vx / v) * back, y = p.y - (p.vy / v) * back;
      const last = this.tails.get(p.id);
      if (!last) { this.tails.set(p.id, { x, y }); continue; }
      const far = Math.hypot(x - last.x, y - last.y), rock = p.weaponId === 'meteor_shower', gap = rock ? 11 : 9;
      if (far < gap) continue;
      if (far < 200) for (let d = gap; d <= far; d += gap) {
        const n = this.count++, off = Math.sin(n * 2.4) * (rock ? 9 : 2.6), big = 0.72 + 0.28 * Math.sin(n * 1.7 + 1); // uneven, so it is smoke and not a string of beads
        this.puffs.push({ x: last.x + ((x - last.x) * d - (y - last.y) * off) / far, y: last.y + ((y - last.y) * d + (x - last.x) * off) / far, r: (rock ? 23 : ROCKETS.has(p.weaponId) ? 8 : 4.5) * big, t: 0, look });
      }
      this.tails.set(p.id, { x, y });
    }
    for (const id of this.tails.keys()) if (!now.has(id)) this.tails.delete(id);
  }

  /** How far the held weapon is turned from the aim (radians, down is positive) and pushed back (character sizes). */
  motion(charId: string, weaponId: string): Motion {
    const m = this.moves.get(charId);
    if (!m || m.weaponId !== weaponId) return STILL;
    if (m.kind === 'swing') return { turn: swingTurn(m.t), kick: 0 };
    if (m.kind === 'use') return { turn: Math.sin(m.t * 26) * 0.16 * (1 - m.t / USE_TIME), kick: 0, grow: 1 + 0.35 * Math.sin(Math.PI * Math.min(1, m.t / 0.45)) };
    if (m.kind === 'throw') return { turn: m.t < THROW.swing ? -1.3 + 1.8 * ease(m.t / THROW.swing) : 0.5 * (1 - ease(part(m.t, THROW.swing + 0.1, 0.25))), kick: 0, grow: ease(part(m.t, THROW.empty, THROW.grow)) };
    const back = m.t < 0.05 ? m.t / 0.05 : 1 - ease(part(m.t, 0.05, 0.3));
    return { turn: -0.22 * back, kick: 0.3 * back, empty: m.t < 0.65 };
  }

  /** Arcs, flashes and shells. The canvas is at the shooter's arm, not turned to the aim yet. */
  drawMove(g: G, charId: string, s: number): void {
    const m = this.moves.get(charId);
    if (!m || m.kind === 'throw') return;
    if (m.kind === 'use') { helpers(g, m, s); return; }
    const end = weaponEnd(m.weaponId, s), look = lookOf(m.weaponId);
    g.save(); g.translate(GRIP.x * s, GRIP.y * s); g.rotate(-m.aim); g.lineJoin = 'round'; g.lineCap = 'round';
    if (m.kind === 'swing') arc(g, m.t, Math.hypot(end.x, end.y) + s * 0.25, s, look);
    else shot(g, m, end, s * 0.72, look); // flash and smoke to the scale of the guns
    g.restore();
  }

  /** Behind what flies: smoke and the railgun's beam. */
  drawTrails(g: G): void {
    // rings of ink first, then the fills, so the puffs melt into one trail
    const size = (p: Puff) => p.r * (0.55 + 0.6 * ease(p.t / PUFF_TIME)) * (1 - part(p.t, PUFF_TIME * 0.55, PUFF_TIME * 0.45));
    g.fillStyle = INK; for (const p of this.puffs) dot(g, p.x, p.y, size(p) + 1.6 * (1 - p.t / PUFF_TIME));
    // a meteor's trail is still fire where it is fresh
    const shades = (p: Puff) => (p.look === LOOKS.meteor_shower && p.t < 0.17 ? HOT : p.look.smoke ?? SMOKE);
    for (const p of this.puffs) { g.fillStyle = shades(p)[0]; dot(g, p.x, p.y, size(p)); }
    for (const p of this.puffs) { g.fillStyle = shades(p)[1]; dot(g, p.x - p.r * 0.12, p.y - p.r * 0.2, size(p) * 0.6); }
    for (const b of this.beams.values()) drawBeam(g, b);
  }

  /** Sparks and explosions where something was hit, in the world. */
  drawImpacts(g: G): void {
    for (const s of this.swaps) drawSwap(g, s.e, s.t);
    for (const w of this.wrecks) drawWreck(g, w);
    for (const r of this.rocks) drawChunk(g, r);
    for (const i of this.impacts) {
      if (i.t < 0) continue;
      const t = i.t / lasts(i), r = i.r * (0.55 + 0.45 * ease(Math.min(1, t * 2.5))), fade = 1 - part(t, 0.55, 0.45);
      g.save(); g.translate(i.x, i.y); g.lineJoin = 'round'; g.globalAlpha = fade;
      if ((i.look === LOOKS.meteor_shower || i.look === LOOKS.titan_grenade) && i.t < 0.14) { // a flash before the fireball
        const f = g.createRadialGradient(0, 0, 4, 0, 0, i.r * 3); f.addColorStop(0, 'rgba(255,250,220,.95)'); f.addColorStop(0.35, 'rgba(255,200,110,.5)'); f.addColorStop(1, 'rgba(255,150,60,0)');
        g.fillStyle = f; dot(g, 0, 0, i.r * 3);
      }
      const line = i.blast ? Math.min(4.5, i.r * 0.11) : 2.4;
      // a blast leaves a ring of round smoke behind
      if (i.blast) {
        const ball = (k: number, extra: number, scale = 1) => { const a = k * 1.047 + i.seed, d = k < 6 ? i.r * (0.35 + 0.4 * ease(t)) : 0, z = i.r * (k < 6 ? 0.36 + (k % 3) * 0.09 : 0.55) * (1 - part(t, 0.45, 0.55) * 0.8); dot(g, Math.cos(a) * d - (scale < 1 ? z * 0.2 : 0), Math.sin(a) * d - i.r * 0.25 * t - (scale < 1 ? z * 0.25 : 0), z * scale + extra); };
        // the Titan's cloud is still fire at first
        const [shade, light] = i.look === LOOKS.titan_grenade && t < 0.42 ? HOT : i.look.smoke ?? SMOKE;
        g.fillStyle = INK; for (let k = 0; k < 7; k++) ball(k, line * 0.6);
        g.fillStyle = shade; for (let k = 0; k < 7; k++) ball(k, 0);
        g.fillStyle = light; for (let k = 0; k < 7; k++) ball(k, 0, 0.55);
      }
      // chunky sparks thrown outwards
      for (let k = 0; k < 5; k++) {
        const a = k * 2.4 + i.seed, d = i.r * (0.7 + (i.blast ? 0.6 : 1.1) * ease(t)), z = i.r * (i.blast ? 0.15 : 0.24) * (1 - t * 0.7);
        g.save(); g.rotate(a); g.translate(d, 0);
        g.beginPath(); g.moveTo(z * 1.7, 0); g.lineTo(0, z * 0.75); g.lineTo(-z * 1.7, 0); g.lineTo(0, -z * 0.75); g.closePath();
        paint(g, k % 2 ? i.look.mid : i.look.edge, line); g.restore();
      }
      if (t < (i.blast ? 0.45 : 0.7)) {
        g.rotate(i.seed);
        if (i.blast) { const k = 1 - part(t, 0.25, 0.2) * 0.6; g.scale(k, k); }
        star(g, r, 0.52, 8); paint(g, i.look.edge, line * 1.25);
        star(g, r * 0.68, 0.55, 8); g.fillStyle = i.look.mid; g.fill();
        star(g, r * 0.36, 0.6, 8); g.fillStyle = i.look.core; g.fill();
      }
      g.restore();
    }
  }
}

/** The battle starts a shot close to the body: its pellets stay hidden until they are out of the barrel. */
export const insideBarrel = (weaponId: string, s: number, travelled: number): boolean => !isThrown(weaponId) && travelled < barrel(weaponId, s);
const barrel = (weaponId: string, s: number) => weaponEnd(weaponId, s).x + (0.2 + GRIP.x) * s - (s + 8);

const TRAILS = new Set(['meteor_shower', 'bazooka', 'plasma_bazooka', 'homing_missile', 'molotov', 'cluster_mortar', 'toxic_cluster', 'plague_mortar', 'freeze_orb', 'frost_mortar', 'shock_orb', 'storm_orb']);
/** These carry their own fire; everything else that is thrown leaves small puffs. */
const ROCKETS = new Set(['bazooka', 'plasma_bazooka', 'homing_missile']);

/** Three bombers in a wedge, the first with its bomb bay at (x, y). `climb`: seconds since they turned for home. */
export function drawPlanes(g: G, x: number, y: number, dir: 1 | -1, climb: number, time: number): void {
  for (const [back, up, size] of [[122, -46, 25], [92, 30, 25], [0, 0, 34]]) {
    g.save(); g.translate(x - dir * back, y - 26 + up - climb ** 2 * 70 + Math.sin(time * 5 + back) * 2.5); g.scale(dir, 1); g.rotate(-0.06 - Math.min(1, climb) * 0.25);
    drawHeldArt(g, 'airstrike', size); g.restore();
  }
}

/** Something in flight, drawn in the world (pellets: drawPellet). */
export function drawFlying(g: G, p: Flying): void {
  const id = p.weaponId || p.art || '', look = LOOKS[id], turn = Math.atan2(p.vy, p.vx);
  if (!look) return;
  if (look.beam) return;
  g.save(); g.translate(p.x, p.y); g.lineJoin = 'round';
  if (id === 'meteor_shower') {
    const t = p.age * 9 + p.id;
    g.save(); g.rotate(turn);
    const glow = g.createRadialGradient(-10, 0, 8, -10, 0, 92); glow.addColorStop(0, 'rgba(255,150,50,.55)'); glow.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = glow; dot(g, -10, 0, 92);
    comet(g, 32, 104, t); paint(g, look.edge, 6); comet(g, 27, 72, t + 1.3); g.fillStyle = look.mid; g.fill(); comet(g, 24.5, 46, t + 2.6); g.fillStyle = '#fff0a0'; g.fill();
    g.restore();
    g.rotate((p.vx < 0 ? -1 : 1) * p.age * 3); drawShotArt(g, id);
  } else if (look.streak) {
    const [long, wide] = look.streak, l = Math.min(long, Math.max(0, (p.travelled ?? long) - barrel(p.weaponId, 15)) + 8);
    g.rotate(turn);
    const streak = (len: number, w: number) => { g.beginPath(); g.moveTo(-len, 0); g.lineTo(-w, -w / 2); g.quadraticCurveTo(w * 1.6, -w / 2, w * 1.9, 0); g.quadraticCurveTo(w * 1.6, w / 2, -w, w / 2); g.closePath(); };
    streak(l, wide); paint(g, look.edge, 2.6); streak(l * 0.7, wide * 0.5); g.fillStyle = look.core; g.fill();
  } else if (!p.weaponId) { // a bomblet
    g.rotate(id === 'frost_mortar' ? turn : p.age * 9); drawShotArt(g, id);
  } else if (id === 'dynamite') { // stands on the ground, shaking more and more
    const hurry = Math.min(1, p.age / 3);
    g.translate(0, 3); g.rotate(Math.sin(p.age * (20 + 40 * hurry)) * 0.12 * hurry); drawLoose(g, id, 15, 0.5);
  } else if (id === 'magnet_bomb' && p.stuck) { // poles up, humming harder and harder, sparks jumping between them
    const go = 1 - Math.min(1, p.fuse ?? 1), glow = g.createRadialGradient(0, -6, 2, 0, -6, 38 + go * 14);
    glow.addColorStop(0, 'rgba(200,240,255,.95)'); glow.addColorStop(0.4, 'rgba(80,170,255,.6)'); glow.addColorStop(1, 'rgba(60,140,255,0)');
    g.fillStyle = glow; dot(g, 0, -6, 38 + go * 14);
    g.translate(Math.sin(p.age * 90) * (0.6 + go * 1.4), -8); g.rotate(-Math.PI / 2); drawLoose(g, id, 14.5 * (1 + go * 0.12));
    g.beginPath(); g.moveTo(13, -9); for (let i = 1; i < 5; i++) g.lineTo(13 + ((Math.floor(p.age * 30) * 7 + i * 5) % 9) - 3, -9 + i * 3.6); g.lineTo(13, 9);
    g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 4.6; g.stroke(); g.strokeStyle = '#e6faff'; g.lineWidth = 2; g.stroke();
  } else if (!ROCKETS.has(id) && id !== 'airstrike') {
    // a bouncing grenade rolls with its speed, the beaked mask looks where it is going, the cloud floats, the rest tumble
    if (id === 'plague_mortar') { g.rotate(turn); if (p.vx < 0) g.scale(1, -1); } else if (id === 'cluster_mortar') g.rotate(turn); else if (id === 'storm_orb') g.rotate(Math.sin(p.age * 14) * 0.22); else g.rotate(id.endsWith('grenade') ? p.x / 9 : (p.vx < 0 ? -1 : 1) * p.age * (id === 'molotov' ? 11 : 7));
    drawLoose(g, id, id === 'titan_grenade' ? 17 : 13.5);
  } else {
    g.rotate(turn);
    if (p.vx < 0 && p.weaponId !== 'airstrike') g.scale(1, -1); // faces and eyes stay the right way up
    if (p.weaponId === 'bazooka' || p.weaponId === 'homing_missile') {
      const k = 1 + 0.22 * Math.sin(p.age * 70), half = shotLength(p.weaponId) / 2;
      g.save(); g.translate(-half + 4, 0); g.scale(-k, 1);
      flame(g, 17, 6.5); paint(g, look.edge, 2.6); flame(g, 11, 4); g.fillStyle = look.mid; g.fill(); g.restore();
    }
    drawShotArt(g, p.weaponId);
  }
  g.restore();
}

/** Fire wrapped around something flying right: round in front, licking tongues behind. */
function comet(g: G, r: number, long: number, t: number): void {
  const lick = (i: number) => -long * (0.62 + 0.3 * Math.sin(t * (1 + i * 0.17) + i * 2.1)) * (i === 2 ? 1.1 : i % 2 ? 0.9 : 0.72);
  g.beginPath(); g.moveTo(0, -r); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  for (let i = 0; i < 5; i++) { // from the bottom tongue to the top one
    const y = r * (1 - i * 0.5), next = r * (0.75 - i * 0.5), x = lick(i);
    g.quadraticCurveTo(x * 0.45, y * 0.98, x, y * 0.72);
    if (i < 4) g.quadraticCurveTo(x * 0.62, y * 0.62, -r * 0.95, next * 0.8); else g.quadraticCurveTo(x * 0.4, -r, 0, -r);
  }
  g.closePath();
}

/** A chunk of rock, still glowing on one side for a moment. */
function drawChunk(g: G, r: { x: number; y: number; a: number; t: number; size: number }): void {
  g.save(); g.translate(r.x, r.y); g.rotate(r.a); g.lineJoin = 'round'; g.globalAlpha = 1 - part(r.t, WRECK_TIME - 0.3, 0.3);
  const z = r.size;
  g.beginPath(); for (const [x, y] of [[-1, -0.3], [-0.3, -1], [0.7, -0.75], [1.05, 0.2], [0.3, 1], [-0.75, 0.7]]) g.lineTo(x * z, y * z);
  g.closePath(); paint(g, '#5b4666', 3.6);
  g.fillStyle = r.t < 0.55 ? '#ff9a2a' : '#3a2c4c'; g.beginPath(); g.moveTo(0.1 * z, z * 0.85); g.lineTo(0.95 * z, 0.2 * z); g.lineTo(0.2 * z, 0.05 * z); g.closePath(); g.fill();
  g.fillStyle = '#a88fae'; g.beginPath(); g.moveTo(-0.8 * z, -0.25 * z); g.lineTo(-0.25 * z, -0.8 * z); g.lineTo(0.1 * z, -0.6 * z); g.lineTo(-0.5 * z, 0); g.closePath(); g.fill();
  g.restore();
}

/** An ember on the ground: a glowing coal with a small flame. `last` = its last turn. */
export function drawEmber(g: G, x: number, y: number, time: number, last: boolean): void {
  const k = last ? 0.75 : 1, h = (17 + Math.sin(time * 9 + x) * 4) * k, sway = Math.sin(time * 7 + x * 0.3) * 3;
  g.save(); g.translate(x, y); g.lineJoin = 'round';
  const glow = g.createRadialGradient(0, -5, 1, 0, -5, 26); glow.addColorStop(0, 'rgba(255,160,60,.55)'); glow.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = glow; dot(g, 0, -5, 26);
  const lick = (w: number, hh: number) => { g.beginPath(); g.moveTo(-w, -3); g.quadraticCurveTo(-w * 1.1, -hh * 0.55, sway, -hh); g.quadraticCurveTo(w * 1.2, -hh * 0.5, w, -3); g.closePath(); };
  lick(7 * k, h + 3); paint(g, '#f2542a', 3); lick(4 * k, h * 0.62); g.fillStyle = '#ffd83a'; g.fill();
  g.beginPath(); for (const [px, py] of [[-10, 1], [-7, -6], [1, -7], [9, -4], [10, 1]]) g.lineTo(px * k, py * k);
  g.closePath(); paint(g, '#4b3a58', 3);
  g.strokeStyle = '#ff9a2e'; g.lineWidth = 2; g.beginPath(); g.moveTo(-5 * k, -3 * k); g.lineTo(0, -1 * k); g.lineTo(5 * k, -4 * k); g.stroke();
  g.restore();
}

/** Crackling light from the muzzle to wherever the shot has got to. */
function drawBeam(g: G, b: Beam): void {
  const long = Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
  if (long < 4) return;
  const k = 1 - ease(b.t / BEAM_TIME) * 0.85;
  g.save(); g.translate(b.x0, b.y0); g.rotate(Math.atan2(b.y1 - b.y0, b.x1 - b.x0)); g.lineJoin = 'round'; g.lineCap = 'round'; g.globalAlpha = 1 - part(b.t / BEAM_TIME, 0.6, 0.4);
  const step = 26, n = Math.min(400, Math.floor(long / step));
  g.beginPath(); g.moveTo(0, 0); g.lineTo(long, 0);
  g.strokeStyle = INK; g.lineWidth = 11 * k; g.stroke(); g.strokeStyle = b.look.edge; g.lineWidth = 7.5 * k; g.stroke();
  const zig = () => { g.beginPath(); g.moveTo(0, 0); for (let i = 1; i < n; i++) g.lineTo(i * step, (i % 2 ? -1 : 1) * (5 + ((i * 7) % 5)) * k); g.lineTo(long, 0); };
  zig(); g.strokeStyle = INK; g.lineWidth = 6 * k; g.stroke(); g.strokeStyle = b.look.mid; g.lineWidth = 3.4 * k; g.stroke();
  g.beginPath(); g.moveTo(0, 0); g.lineTo(long, 0); g.strokeStyle = b.look.core; g.lineWidth = 3 * k; g.stroke();
  g.restore();
}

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

/** Bent steel, a rib, the lid or a scrap of the red band. */
function drawWreck(g: G, w: { x: number; y: number; a: number; t: number; kind: number }): void {
  g.save(); g.translate(w.x, w.y); g.rotate(w.a); g.lineJoin = 'round'; g.globalAlpha = 1 - part(w.t, WRECK_TIME - 0.3, 0.3);
  g.beginPath();
  if (w.kind === 3) g.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
  else for (const [x, y] of [[[-7, -5], [5, -7], [8, 2], [1, 6], [-3, 3], [-8, 5]], [[-10, -2], [0, -4], [10, -1], [9, 3], [0, 1], [-9, 3]], [[-6, -6], [6, -4], [4, 6], [-1, 3], [-6, 5]]][w.kind]) g.lineTo(x, y);
  g.closePath(); paint(g, ['#6d7499', '#a9b3cf', '#d2323c', '#8d95b8'][w.kind], 4);
  g.fillStyle = ['#b8c0dc', '#eef2fb', '#ff8a72', '#4d5378'][w.kind]; g.beginPath(); g.ellipse(-1, -1.5, 3.6, 1.6, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}

function dot(g: G, x: number, y: number, r: number): void { if (r <= 0) return; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }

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
    const [shade, light] = look.smoke ?? SMOKE;
    g.fillStyle = shade; for (const p of puffs) { g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = light; for (const p of puffs) { g.beginPath(); g.arc(p.x - p.r * 0.2, p.y - p.r * 0.25, p.r * 0.62, 0, Math.PI * 2); g.fill(); }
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
    const burst = (x: number, sx: number, sy: number) => {
      g.save(); g.translate(x, end.y); g.scale(sx * k, sy * k);
      flame(g, s * 2.3, s * 1.1); paint(g, look.edge, s * 0.17);
      flame(g, s * 1.65, s * 0.72); g.fillStyle = look.mid; g.fill();
      flame(g, s * 1.05, s * 0.36); g.fillStyle = look.core; g.fill();
      g.restore();
    };
    burst(end.x - s * 0.45, look.fire ? 1.5 : 1, 1);
    if (look.back) burst(-end.x * 0.75, -1, 0.9);
  }
}

/** Something good happens: plus signs, bubbles or stones pop up around the user. */
function helpers(g: G, m: Move, s: number): void {
  const look = lookOf(m.weaponId), t = m.t / USE_TIME;
  g.save(); g.lineJoin = 'round'; g.globalAlpha = 1 - part(t, 0.7, 0.3);
  for (let i = 0; i < 7; i++) {
    const go = part(t, i * 0.05, 0.65), a = i * 0.9 + 0.3, d = s * (0.7 + 1.5 * ease(go)), z = s * (0.24 + (i % 3) * 0.08) * Math.sin(Math.PI * Math.min(1, go * 0.85 + 0.1));
    if (go <= 0) continue;
    g.save(); g.translate(-s * 0.2 + Math.cos(a) * d, -Math.sin(a) * d * 0.9 - s * 0.6 * go + (m.weaponId === 'bunker' ? s * 1.6 * go * go : 0));
    g.beginPath();
    if (m.weaponId === 'medkit') { const w = z * 0.42; for (const [x, y] of [[-w, -z], [w, -z], [w, -w], [z, -w], [z, w], [w, w], [w, z], [-w, z], [-w, w], [-z, w], [-z, -w], [-w, -w]]) g.lineTo(x, y); g.closePath(); }
    else if (m.weaponId === 'bunker') { g.rotate(a + t * 5); g.roundRect(-z, -z * 0.8, z * 2, z * 1.6, z * 0.4); }
    else g.arc(0, 0, z, 0, Math.PI * 2);
    paint(g, i % 2 ? look.edge : look.mid, s * 0.16);
    g.fillStyle = look.core; dot(g, -z * 0.3, -z * 0.35, z * (m.weaponId === 'medkit' ? 0 : 0.28)); g.restore();
  }
  g.restore();
}

/** Round puffs drifting inside a poison cloud. See-through, so whoever stands in it stays visible. */
export function drawGas(g: G, x: number, y: number, r: number, time: number, thin: boolean): void {
  const n = Math.max(5, Math.round(r / 11)), alpha = g.globalAlpha;
  g.globalAlpha = alpha * (thin ? 0.3 : 0.6);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = r * 0.82 * Math.sqrt((i + 0.6) / n), z = (7 + (i % 3) * 3) * (0.9 + 0.12 * Math.sin(time * 1.7 + i));
    const px = x + Math.cos(a) * d + Math.sin(time * 0.6 + i * 2) * 5, py = y + Math.sin(a) * d * 0.9 + Math.cos(time * 0.8 + i) * 4;
    g.beginPath(); g.arc(px, py, z, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); g.fillStyle = '#8edb2e'; g.fill();
    g.fillStyle = '#d8ff7a'; dot(g, px - z * 0.25, py - z * 0.3, z * 0.5);
  }
  g.globalAlpha = alpha;
}

/** The Bubble Shield around someone: soap with a pink rim. */
export function drawBubble(g: G, r: number, time: number): void {
  g.save(); g.scale(1 + Math.sin(time * 3) * 0.025, 1 - Math.sin(time * 3) * 0.025);
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = 'rgba(165,220,255,0.24)'; g.fill();
  g.strokeStyle = INK; g.lineWidth = 4.4; g.stroke();
  const rim = g.createLinearGradient(-r, -r, r, r); rim.addColorStop(0, '#d8f4ff'); rim.addColorStop(0.5, '#8ac8ff'); rim.addColorStop(1, '#ff9ad8');
  g.strokeStyle = rim; g.lineWidth = 2.4; g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r * 0.78, 3.5, 4.4); g.stroke();
  g.fillStyle = '#fff'; dot(g, r * 0.5, r * 0.52, 1.8); g.restore();
}

/** The jetpack on someone's back; the canvas is at their feet, facing right. */
export function drawWornJetpack(g: G, s: number, flying: boolean, time: number): void {
  g.save(); g.translate(-s * 0.85, -s * 1.02); g.rotate(-0.12); g.lineJoin = 'round';
  if (flying) for (const x of [-0.24, 0.24]) {
    g.save(); g.translate(x * s, s * 0.42); g.rotate(Math.PI / 2); g.scale(1 + 0.2 * Math.sin(time * 60 + x * 9), 1);
    flame(g, s * 1.15, s * 0.36); paint(g, '#ff5a22', s * 0.14); flame(g, s * 0.7, s * 0.2); g.fillStyle = '#ffd83a'; g.fill(); g.restore();
  }
  drawLoose(g, 'jetpack', s * 0.95); g.restore();
}

/** A jagged burst from 0,0 to the right. */
function flame(g: G, long: number, half: number): void {
  const pts: [number, number][] = [[0, -0.22], [0.3, -0.62], [0.38, -1], [0.55, -0.6], [0.86, -0.72], [0.74, -0.28], [1, 0], [0.74, 0.28], [0.86, 0.72], [0.55, 0.6], [0.38, 1], [0.3, 0.62], [0, 0.22]];
  g.beginPath(); for (const [x, y] of pts) g.lineTo(x * long, y * half); g.closePath();
}
