/**
 * Cutout animations for every character drawn on the shared template (viewBox 256 x 256, feet at 128,236).
 * Nothing here knows about a species, a mask or an artifact: each animation only moves, turns and scales the
 * template's groups, so it works on all of them. Drawing is in characterRig.ts, the extra faces in faces.ts.
 *
 *   const cat = createCharacter(look, { x, y, scale });
 *   playWalk(cat); playJump(cat); playBackflip(cat); playDamage(cat, 25); setLowHp(cat, true); playIdle(cat);
 *   updateCharacter(cat, dt);            // every frame
 *   drawCharacterShadow(g, cat); drawAnimatedCharacter(g, cat); drawCharacterEffects(g, cat);
 *
 * Walk and idle are loops, jump and backflip play once on top of them, and damage and low HP are added over
 * whatever else is playing, so any of them can run together.
 * All lengths are in template units, all angles in radians, and "forward" is the way the character faces.
 */
import type { CharacterLook } from '../data/types';
import { PACE } from '../core/pace';

// ---------------------------------------------------------------- template points

/** Bottom centre: the character's x and y are here. */
export const FOOT = { x: 128, y: 236 };
export const PIVOT = {
  body: { x: 128, y: 230 }, middle: { x: 128, y: 150 }, tail: { x: 72, y: 204 },
  handFront: { x: 96, y: 191 }, handBack: { x: 211, y: 190 },
  footNear: { x: 94, y: 224 }, footFar: { x: 172, y: 225 },
};
/** Low HP starts under this share of the full health. */
export const LOW_HP = 0.25;

// ---------------------------------------------------------------- easing

type Ease = (u: number) => number;
const outQuad: Ease = (u) => 1 - (1 - u) * (1 - u);
const inQuad: Ease = (u) => u * u;
/** goes a little too far and comes back */
const outBack: Ease = (u) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
const inOut: Ease = (u) => (1 - Math.cos(Math.PI * u)) / 2;
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

type Key = [time: number, value: number, ease?: Ease];
/** Value of a keyframed track at time t. Each key's easing is used on the way to that key. */
function track(t: number, keys: Key[]): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, ease = inOut] = keys[i], [t0, v0] = keys[i - 1];
    if (t < t1) return lerp(v0, v1, ease((t - t0) / (t1 - t0)));
  }
  return keys[keys.length - 1][1];
}

// ---------------------------------------------------------------- pose

export interface Part { x: number; y: number; r: number }
export type Face = 'normal' | 'blink' | 'hurt' | 'tired' | 'tiredBlink' | 'happy' | 'dizzy';
export interface Pose {
  /** whole character: offset, turn around the body's middle */
  x: number; y: number; spin: number;
  /** body and everything worn on it: stretch, lift and lean, all from the feet */
  sx: number; sy: number; lift: number; lean: number;
  tail: number; handFront: Part; handBack: Part; footNear: Part; footFar: Part;
  /** held item, around the front hand */
  weapon: number;
  /** both hands are busy (on a rope): the held item is put away */
  bareHands?: boolean;
  face: Face;
  /** red laid over the whole character, 0 to 1 */
  red: number;
  /** white laid over it at the moment of a hit, 0 to 1 */
  flash: number;
  /** sweat drop: 0 to 1 through its fall, or -1 for none */
  sweat: number;
  /** seconds, for the parts of a mask that move by themselves (glowing eyes, embers) */
  time: number;
}

const part = (): Part => ({ x: 0, y: 0, r: 0 });
export const restPose = (): Pose => ({
  x: 0, y: 0, spin: 0, sx: 1, sy: 1, lift: 0, lean: 0, tail: 0,
  handFront: part(), handBack: part(), footNear: part(), footFar: part(), weapon: 0,
  face: 'normal', red: 0, flash: 0, sweat: -1, time: 0,
});
const add = (p: Part, x: number, y: number, r: number) => { p.x += x; p.y += y; p.r += r; };
/** Squash or stretch on top of what is there, getting wider as it gets shorter. */
function stretch(p: Pose, sy: number): void { p.sy *= sy; p.sx *= Math.pow(sy, -0.6); }

/** A 2D transform, as in canvas: [a, b, c, d, e, f]. */
export type Mat = [number, number, number, number, number, number];
const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
/** Move by (x, y), turn by r and scale, around a pivot. */
function around(p: { x: number; y: number }, x: number, y: number, r: number, sx = 1, sy = 1): Mat {
  const c = Math.cos(r), s = Math.sin(r);
  const a = c * sx, b = s * sx, cc = -s * sy, d = c * sy;
  return [a, b, cc, d, p.x + x - a * p.x - cc * p.y, p.y + y - b * p.x - d * p.y];
}

export type Bone = 'root' | 'body' | 'tail' | 'handFront' | 'handBack' | 'footNear' | 'footFar' | 'weapon';
/** Where each group goes. Masks have no bone of their own: they are drawn with the body's, so they cannot slip. */
export function poseBones(p: Pose): Record<Bone, Mat> {
  const root = around(PIVOT.middle, p.x, p.y, p.spin);
  const body = mul(root, around(PIVOT.body, 0, p.lift, p.lean, p.sx, p.sy));
  const on = (parent: Mat, pivot: { x: number; y: number }, q: Part) => mul(parent, around(pivot, q.x, q.y, q.r));
  // the feet are planted, but spread a little when the body is squashed wide
  const foot = (pivot: { x: number; y: number }, q: Part) => on(root, pivot, { ...q, x: q.x + (pivot.x - FOOT.x) * (p.sx - 1) * 0.6 });
  const handFront = on(body, PIVOT.handFront, p.handFront);
  return {
    root, body, handFront,
    tail: on(body, PIVOT.tail, { x: 0, y: 0, r: p.tail }),
    handBack: on(body, PIVOT.handBack, p.handBack),
    footNear: foot(PIVOT.footNear, p.footNear), footFar: foot(PIVOT.footFar, p.footFar),
    weapon: mul(handFront, around(PIVOT.handFront, 0, 0, p.weapon)),
  };
}

// ---------------------------------------------------------------- character

export type Effect =
  | { kind: 'dust'; x: number; y: number; vx: number; vy: number; size: number; age: number; life: number }
  | { kind: 'number'; x: number; y: number; text: string; age: number; life: number };

interface Action {
  kind: 'jump' | 'backflip'; t: number; fromSy: number;
  /** set when the game's own physics moves and turns the character: it stays in the air until land() */
  live?: boolean;
  /** the game is still holding it on the ground, knees bent */
  crouching?: boolean;
  /** how hard the landing is, 1 = after a normal jump */
  force?: number;
  /** how much of the action shows, 0 to 1 (a fall fades in, and hovering fades it out) */
  mix: number;
}
export interface AnimatedCharacter {
  look: CharacterLook;
  /** the feet, in the canvas's own units */
  x: number; y: number;
  /** canvas units per template unit */
  scale: number;
  facing: 1 | -1;
  walking: boolean; lowHp: boolean;
  /** walk cycles per normal walk cycle, and whether steps raise dust */
  pace: number; dusty: boolean;
  /** how much of the walk and low-HP loops is mixed in, 0 to 1 */
  walkMix: number; lowMix: number;
  walkPhase: number; breathPhase: number; steps: number;
  /** seconds since it was created, and since low HP began */
  time: number; lowTime: number;
  blinkAt: number; seed: number;
  action?: Action;
  /** follow-through: the body leans into a start and rocks back after a stop, on a spring */
  sway: number; swaySpeed: number; swayTo: number;
  /** seconds since it turned round */
  turned: number;
  hit?: { t: number; push: 1 | -1 };
  effects: Effect[];
}

export function createCharacter(look: CharacterLook, at: { x: number; y: number; scale: number; facing?: 1 | -1; seed?: number }): AnimatedCharacter {
  const seed = at.seed ?? 1;
  return {
    look, x: at.x, y: at.y, scale: at.scale, facing: at.facing ?? 1, walking: false, lowHp: false, pace: 1, dusty: true, walkMix: 0, lowMix: 0,
    walkPhase: 0, breathPhase: noise(seed) * 6, steps: 0, time: 0, lowTime: 0, blinkAt: 1 + noise(seed + 1) * 2, seed, sway: 0, swaySpeed: 0, swayTo: 0, turned: 9, effects: [],
  };
}

/** Repeatable 0 to 1 "random" number, so nothing here touches the game's own dice. */
function noise(i: number): number { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
const nextNoise = (c: AnimatedCharacter) => noise(c.seed++);

// ---------------------------------------------------------------- what the game calls

/** Stand still and breathe. */
export function playIdle(c: AnimatedCharacter): void { c.walking = false; }
/** Walk on the spot until playIdle. Move the character's x yourself, at walkSpeed() for feet that don't slide. */
export function playWalk(c: AnimatedCharacter): void { if (!c.walking) { c.walking = true; if (c.walkMix < 0.05) c.walkPhase = 0; } }
/** Returns false if the character is already in the air. */
export function playJump(c: AnimatedCharacter): boolean { return startAction(c, 'jump'); }
/** One full turn backwards. The character lands (and its x ends up) FLIP_BACK units behind where it started. */
export function playBackflip(c: AnimatedCharacter): boolean { return startAction(c, 'backflip'); }
/** `push` is the direction the hit throws the character in on screen: 1 right, -1 left. Left out, it is thrown backwards. */
export function playDamage(c: AnimatedCharacter, amount: number, push: 1 | -1 = c.facing === 1 ? -1 : 1): void {
  playHit(c, push);
  c.effects.push({ kind: 'number', x: c.x + push * 10 * c.scale, y: c.y - 205 * c.scale + poseOf(c).y * c.scale, text: String(Math.round(amount)), age: 0, life: PACE.numbers.gone });
}
/** The same without the number, for a game that shows its own. */
export function playHit(c: AnimatedCharacter, push: 1 | -1): void { c.hit = { t: 0, push }; }
export function setLowHp(c: AnimatedCharacter, low: boolean): void { if (low && !c.lowHp) c.lowTime = 0; c.lowHp = low; }
export const inAir = (c: AnimatedCharacter): boolean => !!c.action && c.action.t < ACTIONS[c.action.kind].land;
/** Template units per second that the feet cover while walking. */
export const walkSpeed = (c: AnimatedCharacter): number => 4 * stride(c) * c.pace / cycle(c);

function startAction(c: AnimatedCharacter, kind: Action['kind']): boolean {
  if (inAir(c)) return false;
  c.action = { kind, t: 0, fromSy: c.action ? actionStretch(c.action) : 1, mix: 1 };
  return true;
}

// The same animations for a character that the game's physics moves. It crouches while the physics holds it on the
// ground (when thrown there is no crouch), and the landing plays when the ground is really reached.

/** Knees bent, waiting for takeOff. */
export function crouch(c: AnimatedCharacter, kind: Action['kind']): void {
  c.action = { kind, live: true, crouching: true, fromSy: c.action ? actionStretch(c.action) : 1, t: 0, mix: 1 };
}

/** Left the ground: by jumping, or (`fall`) by dropping off a ledge or being thrown. */
export function takeOff(c: AnimatedCharacter, how: 'jump' | 'backflip' | 'fall'): void {
  const kind = how === 'backflip' ? how : 'jump', { launch, land } = ACTIONS[kind];
  if (c.action?.crouching && how !== 'fall') { Object.assign(c.action, { kind, crouching: false, t: launch }); dust(c, 4, 0.7, 0, 0); return; }
  c.action = { kind, live: true, fromSy: 1, t: how === 'fall' ? lerp(launch, land, 0.6) : launch - 0.04, mix: how === 'fall' ? 0 : 1 };
}
/** Follow a backflip that the physics turns: `done` is 0 at the launch and 1 when it is upright again, before the landing. */
export function followFlip(c: AnimatedCharacter, done: number): void {
  const { launch, land } = ACTIONS.backflip;
  if (c.action?.live && c.action.kind === 'backflip') c.action.t = lerp(launch, land - 0.05, clamp01(done));
}
/** Touched the ground after takeOff. `soft` leaves out the squash and the dust; `force` is 1 after a normal jump. */
export function land(c: AnimatedCharacter, soft = false, force = 1): void {
  const a = c.action;
  if (!a?.live || !inAir(c)) return;
  if (soft) { c.action = undefined; return; }
  a.t = ACTIONS[a.kind].land; a.mix = Math.max(a.mix, 0.6); a.force = Math.min(1.35, Math.max(0.5, force));
  dust(c, Math.round(7 * a.force), a.force, 0, 0);
}
/** Stop a live action, for example when a rope is caught in the air. */
export function cancelAction(c: AnimatedCharacter): void { c.action = undefined; }

// ---------------------------------------------------------------- timings

export const FLIP_BACK = 60;
/** crouch until `launch`, in the air until `land`, settled at `end` */
export const ACTIONS = {
  jump: timing(PACE.jump.crouch, 0.5, 92),
  backflip: timing(PACE.jump.flipCrouch, 0.66, 128),
};
function timing(launch: number, air: number, height: number) {
  return { launch, land: launch + air, end: launch + air + PACE.jump.squash + PACE.jump.recover, height };
}
const HIT_END = Math.max(PACE.hit.face, PACE.hit.shake);
const SWEAT_EVERY = 2.6, SWEAT_FALL = 1.1, WOBBLE_EVERY = 5.2, WOBBLE = 1.1;

/** one walk cycle is two steps; low HP makes it slower and shorter */
const cycle = (c: AnimatedCharacter) => PACE.walk.cycle * lerp(1, 1.72, c.lowMix);
const stride = (c: AnimatedCharacter) => lerp(18, 11, c.lowMix);

/** Height of the body over the action: squash, stretch, squash, small overshoot. */
function actionStretch(a: Action): number {
  const { launch, land, end } = ACTIONS[a.kind];
  const flip = a.kind === 'backflip', f = a.force ?? 1, down = 1 - (flip ? 0.27 : 0.23) * f, settle = land + PACE.jump.squash;
  return track(a.t, [
    [0, a.fromSy], [launch, flip ? 0.77 : 0.82, outQuad], [launch + 0.07, flip ? 1.24 : 1.22, outQuad],
    [lerp(launch, land, 0.5), flip ? 0.96 : 1.05], [land - 0.05, flip ? 1.2 : 1.13, inQuad],
    [land + PACE.jump.squash * 0.45, down, outQuad], [settle, down + 0.03], [end, 1, outBack],
  ]);
}

// ---------------------------------------------------------------- the animations

/** seconds the squeeze of a turn lasts */
const TURN = 0.1;

function idle(p: Pose, c: AnimatedCharacter): void {
  const low = c.lowMix, still = 1 - c.walkMix;
  const breath = Math.sin(c.breathPhase); // -1 out, 1 in
  p.sy *= 1 + breath * lerp(0.016, 0.05, low) * still;
  p.sx *= 1 - breath * lerp(0.009, 0.03, low) * still;
  // turning round: a quick squeeze
  if (c.turned < TURN) p.sx *= 1 - 0.3 * (1 - c.turned / TURN) ** 2;
  p.lean += c.sway; p.tail -= c.sway * 1.8; p.weapon += c.sway * 0.5;
  const lagged = Math.sin(c.breathPhase - 0.7);
  add(p.handFront, 0, -lagged * lerp(1.2, 2.5, low) * still + low * 4, 0);
  add(p.handBack, 0, -lagged * lerp(1.2, 2.5, low) * still + low * 4, 0);
  p.tail += Math.sin(c.time * lerp(1.9, 1.1, low)) * lerp(0.09, 0.05, low) * still - low * 0.06;
}

function walk(p: Pose, c: AnimatedCharacter): void {
  const w = c.walkMix, low = c.lowMix, a = c.walkPhase, len = stride(c) * w;
  const lift = lerp(16, 8, low) * w;
  // a foot swings forward in the air during the first half of its cycle and slides back on the ground in the second
  const foot = (q: Part, ph: number) => add(q, -Math.cos(ph) * len, -Math.max(0, Math.sin(ph)) * lift, (Math.sin(ph) > 0 ? -Math.sin(2 * ph) * 0.28 : 0) * w);
  foot(p.footNear, a); foot(p.footFar, a + Math.PI);
  // each hand goes against the foot on its own side
  add(p.handFront, Math.cos(a) * len * 0.75, -Math.abs(Math.cos(a)) * 3 * w, -Math.cos(a) * 0.22 * w);
  add(p.handBack, -Math.cos(a) * len * 0.6, -Math.abs(Math.cos(a)) * 3 * w, Math.cos(a) * 0.22 * w);
  p.weapon += Math.cos(a - 0.6) * 0.07 * w;
  // twice per cycle: down as the feet land, up as they pass. The body keeps its shape
  const up = -Math.cos(2 * a);
  p.lift -= (up + 1) * lerp(3.2, 2, low) * w;
  p.lean += lerp(0.07, 0.1, low) * w + Math.sin(a) * lerp(0.012, 0.035, low) * w;
  p.tail += Math.sin(a - 0.8) * lerp(0.17, 0.08, low) * w;
}

function inAirAction(into: Pose, a: Action, low: number): void {
  // worked out on its own, then mixed in
  const p = restPose(), m = a.mix;
  actionPose(p, a, low);
  into.sx *= lerp(1, p.sx, m); into.sy *= lerp(1, p.sy, m);
  into.lean += p.lean * m; into.tail += p.tail * m; into.weapon += p.weapon * m;
  for (const k of ['handFront', 'handBack', 'footNear', 'footFar'] as const) add(into[k], p[k].x * m, p[k].y * m, p[k].r * m);
  if (!a.live) { into.x += p.x; into.y += p.y; into.spin += p.spin; }
}

function actionPose(p: Pose, a: Action, low: number): void {
  const { launch, land, end, height } = ACTIONS[a.kind];
  const flip = a.kind === 'backflip', t = a.t;
  stretch(p, actionStretch(a));
  const u = clamp01((t - launch) / (land - launch));
  p.y -= 4 * u * (1 - u) * height * lerp(1, 0.75, low);
  // knees come up after the launch and reach for the ground before the landing
  const tuck = track(t, [[launch, 0], [lerp(launch, land, 0.3), 1], [lerp(launch, land, 0.62), 1], [land - 0.03, 0]]);
  const hang = track(t, [[launch, 0], [launch + 0.07, 1, outQuad], [lerp(launch, land, 0.35), 0]]);
  add(p.footNear, tuck * 9, -tuck * 17 + hang * 5, hang * 0.5 - tuck * 0.35);
  add(p.footFar, -tuck * 7, -tuck * 19 + hang * 5, hang * 0.5 - tuck * 0.25);
  // hands: down in the crouch, thrown up at the launch, floating down again, dropped by the landing
  const hands = track(t, [[0, 0], [launch, 6, outQuad], [launch + 0.12, -20, outQuad], [land - 0.05, -13], [land + 0.05, 6, outQuad], [end, 0, outBack]]);
  add(p.handFront, flip ? tuck * 9 : 0, hands, hands * 0.018);
  add(p.handBack, flip ? -tuck * 14 : 0, hands, -hands * 0.018);
  p.weapon += hands * 0.006;
  p.tail += track(t, [[0, 0], [launch, -0.12, outQuad], [launch + 0.12, -0.32, outQuad], [land - 0.05, 0.28], [land + 0.06, -0.15, outQuad], [end, 0, outBack]]);
  if (flip) {
    // leans in before the throw, turns once, and is upright again just before the feet touch
    p.lean += track(t, [[0, 0], [launch, 0.13, outQuad], [launch + 0.1, 0], [land, 0], [land + 0.06, 0.06, outQuad], [end, 0]]);
    p.spin -= Math.PI * 2 * track(t, [[launch, 0], [land - 0.05, 1]]);
    if (t < land) p.x -= FLIP_BACK * track(t, [[launch, 0], [land, 1, (v) => lerp(v, outQuad(v), 0.5)]]);
  } else p.lean += track(t, [[0, 0], [launch, 0.05, outQuad], [launch + 0.1, -0.06], [land, 0.04], [end, 0]]);
}

function damage(p: Pose, t: number, push: number): void {
  const S = PACE.hit.shake, E = HIT_END, left = clamp01(1 - t / S);
  p.x += push * track(t, [[0, 0], [S * 0.35, 20, outQuad], [S, 0]]) + Math.sin(t * 110) * 6 * left;
  stretch(p, track(t, [[0, 1], [S * 0.35, 0.8, outQuad], [S, 1.06], [E, 1]]));
  p.lean += push * track(t, [[0, 0], [S * 0.4, 0.17, outQuad], [S * 1.4, -0.04], [E, 0]]);
  const flail = track(t, [[0, 0], [S * 0.4, 1, outQuad], [E, 0]]);
  add(p.handFront, -8 * flail, -14 * flail, -0.4 * flail);
  add(p.handBack, 6 * flail, -14 * flail, 0.4 * flail);
  p.tail += 0.25 * flail;
  if (t < PACE.hit.face) p.face = 'hurt';
  if (t < PACE.hit.flash) p.flash = 0.85 * (1 - (t / PACE.hit.flash) ** 2);
}

function lowHealth(p: Pose, c: AnimatedCharacter): void {
  const w = c.lowMix, t = c.lowTime;
  p.lean += 0.025 * w;
  p.red = Math.max(p.red, (0.12 + 0.09 * Math.sin(t * 4.2)) * w);
  // now and then it nearly tips over, and catches itself
  const wt = (t + WOBBLE_EVERY - 1.6) % WOBBLE_EVERY;
  if (wt < WOBBLE && !c.action) {
    const sway = Math.sin(wt / WOBBLE * Math.PI * 3) * Math.sin(wt / WOBBLE * Math.PI) * w;
    p.lean += sway * 0.12;
    add(p.handFront, -sway * 3, -Math.abs(sway) * 8, -sway * 0.3);
    add(p.handBack, -sway * 3, -Math.abs(sway) * 8, -sway * 0.3);
    p.tail -= sway * 0.15;
  }
  const st = (t + SWEAT_EVERY - 0.7) % SWEAT_EVERY;
  if (st < SWEAT_FALL && c.lowHp && !inAir(c)) p.sweat = st / SWEAT_FALL;
}

/** The character's pose right now: every animation that is playing, added together. */
export function poseOf(c: AnimatedCharacter): Pose {
  const p = restPose();
  const blinking = c.time >= c.blinkAt;
  idle(p, c);
  if (c.walkMix > 0) walk(p, c);
  if (c.lowMix > 0) lowHealth(p, c);
  p.face = c.lowMix > 0.5 ? (blinking ? 'tiredBlink' : 'tired') : blinking ? 'blink' : 'normal';
  if (c.action) inAirAction(p, c.action, c.lowMix);
  if (c.hit) damage(p, c.hit.t, c.hit.push * c.facing);
  p.time = c.time;
  return p;
}

// ---------------------------------------------------------------- time

/** Move `v` towards `to`, reaching it in `secs` from a full step away. */
const toward = (v: number, to: number, dt: number, secs: number) => (v < to ? Math.min(to, v + dt / secs) : Math.max(to, v - dt / secs));

/** `hovering`: a live action's character is flying or gliding rather than jumping or falling. */
export function updateCharacter(c: AnimatedCharacter, dt: number, hovering = false): void {
  c.time += dt;
  if (c.lowMix > 0) c.lowTime += dt;
  c.lowMix = toward(c.lowMix, c.lowHp ? 1 : 0, dt, 0.35);
  c.walkMix = toward(c.walkMix, c.walking && !c.action ? 1 : 0, dt, 0.07);
  c.breathPhase += dt * Math.PI * 2 / (PACE.idle.breath * lerp(1, 1.4, c.lowMix));
  c.turned += dt;
  // in small steps, so the spring is the same at any frame rate
  for (let left = dt; left > 0; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    c.swaySpeed += ((c.swayTo - c.sway) * 700 - c.swaySpeed * 26) * h; c.sway += c.swaySpeed * h;
  }

  if (c.time > c.blinkAt + PACE.idle.blink * lerp(1, 2.2, c.lowMix)) c.blinkAt = c.time + lerp(PACE.idle.blinkMin, PACE.idle.blinkMax, nextNoise(c));

  if (c.walkMix > 0) {
    const before = Math.floor(c.walkPhase / Math.PI);
    c.walkPhase += dt * Math.PI * 2 * c.pace / cycle(c);
    // a foot lands every half cycle; every third one kicks up dust
    if (Math.floor(c.walkPhase / Math.PI) > before && c.walkMix > 0.6 && c.dusty && ++c.steps % 3 === 0) dust(c, 2, 0.55, c.steps % 2 ? 8 : -50, -1);
  }
  if (c.action) {
    const a = c.action, { land, end } = ACTIONS[a.kind], was = a.t;
    a.t += dt * (a.live && was < land ? 1 : lerp(1, 0.88, c.lowMix));
    if (a.live && was < land) {
      a.t = Math.min(a.t, a.crouching ? ACTIONS[a.kind].launch : land - 0.05); // hold the reach for the ground until it comes
      a.mix = toward(a.mix, hovering ? 0 : 1, dt, 0.15);
    } else if (was < land && a.t >= land) {
      if (a.kind === 'backflip') c.x -= FLIP_BACK * c.scale * c.facing;
      dust(c, a.kind === 'backflip' ? 9 : 7, 1, 0, 0);
    }
    if (a.t >= end) c.action = undefined;
  }
  if (c.hit && (c.hit.t += dt) >= HIT_END) c.hit = undefined;

  for (const e of c.effects) {
    e.age += dt;
    if (e.kind === 'number') continue;
    e.x += e.vx * dt; e.y += e.vy * dt;
    const slow = Math.exp(-dt * 5); e.vx *= slow; e.vy *= slow;
  }
  c.effects = c.effects.filter((e) => e.age < e.life);
}

/** `dir` -1: thrown behind the character; 0: to both sides. `at` is measured forward from the middle. */
function dust(c: AnimatedCharacter, n: number, size: number, at: number, dir: -1 | 0): void {
  for (let i = 0; i < n; i++) {
    const side = dir || (i % 2 ? 1 : -1);
    const speed = (dir ? 60 : 150) * (0.5 + nextNoise(c));
    c.effects.push({
      kind: 'dust', x: c.x + (at + side * (dir ? 6 : 45) * nextNoise(c)) * c.scale * c.facing, y: c.y - 4 * c.scale,
      vx: side * speed * c.scale * c.facing, vy: -(15 + 55 * nextNoise(c)) * c.scale,
      size: size * (9 + 8 * nextNoise(c)), age: 0, life: 0.38 + 0.25 * nextNoise(c),
    });
  }
}
