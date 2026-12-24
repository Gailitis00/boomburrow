/**
 * Co-op lockstep: both browsers run the whole fight from the same seed, tick by tick (PHYS.DT).
 * Only the player whose turn it is produces input; it is sent to the other browser as a list of
 * changes tagged with the tick number, and the other browser plays the same ticks with it.
 * Bot and boss turns need no input, so both browsers just run them.
 */

/** One tick of a player's controls. */
export interface TickInput {
  held: string[];
  pressed: string[];
  released: string[];
  cmds: TickCmd[];
}
export type TickCmd = { c: 'select'; id: string } | { c: 'skip' } | { c: 'strike'; x: number } | { c: 'aim'; a: number } | { c: 'place'; x: number; y: number };

/** Wire form of one tick that changed something: [tick, held (null = unchanged), pressed, released, cmds]. */
export type TickEv = [number, string[] | null, string[], string[], TickCmd[]];

export const EMPTY_INPUT: TickInput = { held: [], pressed: [], released: [], cmds: [] };

/** How many ticks of history to keep (for resync replays). */
const KEEP = 120 * 30;

/** The other player's inputs as they arrive. */
export class RemoteTicks {
  /** every tick below this has arrived */
  upto = 0;
  /** when `upto` last moved (a stalled sender means: play what we have, no buffering) */
  grewAt = 0;
  private edges = new Map<number, TickEv>();
  /** [tick, held] whenever the held keys changed, in tick order */
  private heldAt: [number, string[]][] = [[0, []]];

  feed(upto: number, ev: TickEv[]): void {
    for (const e of ev) {
      if (e[1]) { this.heldAt.push([e[0], e[1]]); }
      if (e[2].length || e[3].length || e[4].length) this.edges.set(e[0], e);
    }
    if (upto > this.upto) { this.upto = upto; this.grewAt = typeof performance !== 'undefined' ? performance.now() : 0; }
    // prune old history
    const old = this.upto - KEEP;
    if (old > 0) {
      for (const k of this.edges.keys()) if (k < old) this.edges.delete(k);
      while (this.heldAt.length > 1 && this.heldAt[1][0] <= old) this.heldAt.shift();
    }
  }

  /** The input for `tick`, or null if it has not arrived yet. */
  get(tick: number): TickInput | null {
    if (tick >= this.upto) return null;
    let held: string[] = [];
    for (let i = this.heldAt.length - 1; i >= 0; i--) if (this.heldAt[i][0] <= tick) { held = this.heldAt[i][1]; break; }
    const e = this.edges.get(tick);
    return { held, pressed: e?.[2] ?? [], released: e?.[3] ?? [], cmds: e?.[4] ?? [] };
  }
}

/** This player's inputs: a log (for resync replays) and the changes still to send. */
export class LocalTicks {
  private log = new Map<number, TickInput>();
  private lastHeld = '';
  private out: TickEv[] = [];

  record(tick: number, inp: TickInput): void {
    this.log.set(tick, inp);
    const sig = inp.held.join(',');
    const heldChanged = sig !== this.lastHeld;
    this.lastHeld = sig;
    if (heldChanged || inp.pressed.length || inp.released.length || inp.cmds.length) this.out.push([tick, heldChanged ? inp.held : null, inp.pressed, inp.released, inp.cmds]);
    this.log.delete(tick - KEEP);
  }
  get(tick: number): TickInput | undefined { return this.log.get(tick); }
  /** Changes since the last call. */
  take(): TickEv[] { const o = this.out; this.out = []; return o; }
  get pending(): boolean { return this.out.length > 0; }
}

/** A control-input view of one tick, in the shape the battle screen's control code reads. */
export class TickControl {
  mousePressed = false;
  dblClick: { x: number; y: number } | null = null;
  mouse = { x: 0, y: 0 };
  constructor(private t: TickInput) {}
  down(...c: string[]): boolean { return c.some((x) => this.t.held.includes(x)); }
  hit(...c: string[]): boolean { return c.some((x) => this.t.pressed.includes(x)); }
  up(...c: string[]): boolean { return c.some((x) => this.t.released.includes(x)); }
}
