/**
 * Mouse and touch targeting for every weapon that is used by clicking a spot (game/targeting.ts says which ones).
 * The mouse carries the marker and a double-click locks it in; near the edge of the screen it moves the camera. On a
 * touch screen a tap puts the marker down and a tap on it confirms. The side can still be changed right after that.
 */
import type { Battle } from '../game/battle';
import type { Camera } from '../render/camera';
import type { Input } from '../core/input';
import type { Character, WeaponSpec } from '../data/types';
import { hitGround, targetSpot, type Dir, type Spot } from '../game/targeting';
import { hudIcon } from './battleHud';
import { h } from './dom';

export interface TargetView {
  /** marker, in world px */
  x: number; y: number; dir: Dir; ok: boolean;
  /** the ground that will be hit */
  ground: { x: number; y: number }[][];
}

/** The camera moves when the mouse is this close to the edge (px), at up to this speed (px/s). */
const EDGE = 44, EDGE_SPEED = 1100;
/** A click right as the weapon comes up was meant for something else. */
const ARM_TIME = 0.2;
/** One turn of the wheel sends many events: a pause this long starts a new one (ms). */
const WHEEL_REST = 130;
/** A tap this close to the marker confirms it (px). */
const TAP = 38;
/** After a single click the hint shows again for this long (s). */
const REMIND = 2.5;

export class Targeting {
  active = false;
  private dir: Dir = 1;
  private t = 0;
  private remind = 0;
  /** touch: where the marker was put down, in the world */
  private placed: { x: number; y: number } | null = null;
  private wheelAt = 0;
  private spot: Spot | null = null;
  private view: TargetView | null = null;
  private sig = '';
  /** the last press on the map belonged to targeting (so it doesn't also open a character's card) */
  tookPress = false;
  private hint = h('div', { class: 'target-hint', hidden: true, role: 'status' });
  private turn = h('button', { class: 'target-turn', hidden: true, 'aria-label': 'Change direction', onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); this.flip(); } }, hudIcon('arrow', 26));

  constructor(host: HTMLElement, private canvas: HTMLCanvasElement, private b: Battle, private cam: Camera, private inp: Input,
    private o: { keys: (a: 'left' | 'right') => string[]; fire: (x: number, y: number, dir: Dir) => void; hintFor: (weaponId: string, touch: boolean, again: boolean) => string | null }) {
    host.append(this.hint, this.turn);
  }

  /** What to draw, or null while there is no marker on the map. */
  get mark(): TargetView | null { return this.active ? this.view : null; }

  private flip(): void { this.dir = this.dir === 1 ? -1 : 1; }

  stop(): void {
    if (!this.active) return;
    this.active = false; this.view = null; this.spot = null; this.placed = null;
    this.canvas.style.cursor = '';
    this.hint.hidden = true; this.turn.hidden = true;
    this.cam.manualT = 0; // back to the player, or on to the strike
  }

  /** Every frame while it is this player's turn and `c` holds such a weapon. */
  frame(c: Character, spec: WeaponSpec, dt: number): void {
    const inp = this.inp;
    if (!this.active) { this.active = true; this.t = 0; this.remind = 0; this.dir = c.facing; this.sig = ''; }
    this.t += dt;

    this.dir = this.steer(this.dir);

    // --- camera: it stays where the player has moved it until targeting ends
    if (!inp.touch) this.edgePan(dt);
    if (this.cam.manualT > 0) this.cam.manualT = 4;

    // --- the spot
    const press = inp.mousePressed && this.t > ARM_TIME, at = this.cam.screenToWorld(inp.mouse.x, inp.mouse.y);
    let fire = press && inp.doublePressed && !inp.touch;
    if (inp.touch && press) {
      const s = this.placed && this.cam.worldToScreen(this.placed.x, this.placed.y);
      if (s && Math.hypot(s.x - inp.mouse.x, s.y - inp.mouse.y) < TAP) fire = true; else this.placed = at;
    }
    this.remind = press && !inp.touch ? REMIND : this.remind - dt;
    if (inp.mousePressed) this.tookPress = true;
    const p = inp.touch ? this.placed : inp.mouse.inside ? at : null;
    this.look(c, spec, p);
    this.canvas.style.cursor = inp.touch ? '' : 'none';
    this.showHint(c.weaponId);
    this.placeTurn();
    if (fire && this.spot?.ok && p) this.o.fire(p.x, p.y, this.dir);
  }

  /** The side after this frame's keys, wheel and right-click. */
  private steer(dir: Dir): Dir {
    const inp = this.inp;
    if (inp.mouse.wheel) { const now = performance.now(), turned = now - this.wheelAt > WHEEL_REST; this.wheelAt = now; if (turned) dir = dir === 1 ? -1 : 1; }
    if (inp.rightClick) dir = dir === 1 ? -1 : 1;
    if (inp.hit(...this.o.keys('left'))) dir = -1;
    if (inp.hit(...this.o.keys('right'))) dir = 1;
    return dir;
  }

  /** Every frame while this player's strike is called but not on its way yet: the new side, if it was changed. */
  afterCall(): Dir | null {
    const now = this.b.strikeDir();
    if (now === null) return null;
    const dir = this.steer(now);
    return dir === now ? null : dir;
  }

  private look(c: Character, spec: WeaponSpec, p: { x: number; y: number } | null): void {
    if (!p) { this.view = null; this.spot = null; this.sig = ''; return; }
    const b = this.b, sig = [p.x.toFixed(1), p.y.toFixed(1), this.dir, c.x | 0, c.y | 0, b.terrain.revision, c.weaponId].join();
    if (sig !== this.sig) {
      this.sig = sig;
      this.spot = targetSpot(b, c, spec, p.x, p.y, this.dir);
      this.view = { x: p.x, y: p.y, dir: this.dir, ok: this.spot.ok, ground: this.spot.ok ? hitGround(b, spec, this.spot) : [] };
    }
  }

  private edgePan(dt: number): void {
    const m = this.inp.mouse, W = this.cam.viewW, H = this.cam.viewH;
    if (!m.inside && !m.outside) return; // over a button
    const push = (v: number, size: number) => (v < EDGE ? -Math.min(1, 1 - v / EDGE) : v > size - EDGE ? Math.min(1, 1 - (size - v) / EDGE) : 0);
    const x = push(m.x, W), y = push(m.y, H);
    if (x || y) this.cam.pan(-x * EDGE_SPEED * dt, -y * EDGE_SPEED * dt);
  }

  private showHint(weaponId: string): void {
    const text = this.o.hintFor(weaponId, this.inp.touch, this.remind > 0);
    this.hint.hidden = !text;
    if (text && this.hint.textContent !== text) this.hint.textContent = text;
  }

  /** Touch: the arrow button hangs under the marker. */
  private placeTurn(): void {
    const s = this.inp.touch && this.placed ? this.cam.worldToScreen(this.placed.x, this.placed.y) : null;
    this.turn.hidden = !s;
    if (!s) return;
    const x = Math.max(30, Math.min(this.cam.viewW - 30, s.x)), below = s.y + 62 < this.cam.viewH - 100;
    this.turn.style.left = `${x}px`; this.turn.style.top = `${Math.max(30, s.y + (below ? 62 : -62))}px`;
    this.turn.classList.toggle('left', this.dir === -1);
  }
}
