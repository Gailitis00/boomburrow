/**
 * A sequence of animations on one clock. Every step draws itself from its progress (0 to 1) alone,
 * so the whole sequence can jump to its end at any moment.
 */
export type Ease = (u: number) => number;
export const linear: Ease = (u) => u;
export const outCubic: Ease = (u) => 1 - (1 - u) ** 3;
export const inOutSine: Ease = (u) => (1 - Math.cos(Math.PI * u)) / 2;
export const inQuad: Ease = (u) => u * u;
/** Goes a little too far, then settles. */
export const outBack: Ease = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
/** Progress of `t` through a part that starts at `from` and lasts `secs`. */
export const part = (t: number, from: number, secs: number): number => Math.min(1, Math.max(0, (t - from) / secs));

interface Step { at: number; secs: number; ease: Ease; draw: (u: number) => void; done: boolean }
interface Cue { at: number; run: () => void }

export class Timeline {
  t = 0;
  private steps: Step[] = [];
  private cues: Cue[] = [];
  private onEnd: (() => void)[] = [];
  private over = false;

  /** `draw(0)` runs at once, so things start hidden. */
  add(at: number, secs: number, ease: Ease, draw: (u: number) => void): void {
    draw(ease(0));
    this.steps.push({ at, secs, ease, draw, done: false });
  }
  /** Sounds and other things that only happen while it plays: skipping leaves them out. */
  cue(at: number, run: () => void): void { this.cues.push({ at, run }); }
  /** Runs once, when everything is in its place, skipped or not. */
  end(run: () => void): void { this.onEnd.push(run); }

  get finished(): boolean { return this.over; }
  get length(): number { return this.steps.reduce((n, s) => Math.max(n, s.at + s.secs), 0); }

  advance(dt: number): void {
    this.t += dt;
    if (this.over) return;
    for (const s of this.steps) {
      if (s.done || this.t < s.at) continue;
      const u = part(this.t, s.at, s.secs);
      s.draw(s.ease(u)); s.done = u >= 1;
    }
    const due = this.cues.filter((c) => c.at <= this.t);
    this.cues = this.cues.filter((c) => c.at > this.t);
    for (const c of due) c.run();
    if (this.t >= this.length && !this.cues.length) this.finish();
  }

  /** Everything to its last frame. */
  skip(): void {
    if (this.over) return;
    this.cues = [];
    for (const s of this.steps) if (!s.done) { s.draw(s.ease(1)); s.done = true; }
    this.finish();
  }

  private finish(): void { this.over = true; for (const f of this.onEnd) f(); }
}
