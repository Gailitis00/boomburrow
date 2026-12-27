/** Spilled ink on a map: you speed up slowly on it, and glide on when you stop walking or land with speed. */
import type { Battle } from './battle';
import type { Character } from '../data/types';
import { walk } from '../physics/character';
import { PHYS } from '../physics/constants';

/** px/s and px/s²: top speed, speeding up, and slowing down on the ink and next to it */
const SLIP = { top: 125, push: 240, onInk: 55, offInk: 420, landing: 0.8, fastest: 220 };

export function onInk(b: Battle, c: Character): boolean {
  const f = b.map?.inkFloor;
  return !!f && c.grounded && !c.climb && c.x >= f.x0 && c.x <= f.x1 && Math.abs(c.y - f.y) < 4;
}

/** Came down on the ink with `vx`: keeps most of it. */
export function landOnInk(b: Battle, c: Character, vx: number): void {
  if (Math.abs(vx) > 20 && onInk(b, c)) c.slide = Math.max(-SLIP.fastest, Math.min(SLIP.fastest, vx * SLIP.landing));
}

/** One tick; `dir` = the direction being walked in, 0 = none. */
export function stepSlide(b: Battle, c: Character, dir: -1 | 0 | 1, dt: number): void {
  const ink = onInk(b, c);
  if (!c.grounded || (!ink && (!c.slide || dir))) { c.slide = undefined; return; }
  let v = c.slide ?? 0;
  if (dir) v = Math.abs(v) < SLIP.top || Math.sign(v) !== dir ? Math.max(-SLIP.top, Math.min(SLIP.top, v + dir * SLIP.push * dt)) : v;
  else v = Math.sign(v) * Math.max(0, Math.abs(v) - (ink ? SLIP.onInk : SLIP.offInk) * dt);
  if (Math.abs(v) < 1) { c.slide = undefined; return; }
  const facing = c.facing, way = v > 0 ? 1 : -1;
  const moved = walk(c, b.terrain, way, (dt * Math.abs(v)) / (PHYS.WALK_SPEED * c.stats.mobility));
  c.facing = dir || facing;
  c.slide = moved && c.grounded ? v : undefined;
}
