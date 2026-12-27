/** A ribbon that hangs on a map. Jump at it and you hold on; from there it is a rope like the one of the grappling hook. */
import type { Battle } from './battle';
import type { Character } from '../data/types';
import { ROPE } from '../physics/ropeSettings';

/** how close the middle of the body must come, and seconds before you can grab it again after letting go */
const REACH = 15, AGAIN = 0.5;

/** The ribbon falls when the thing it hangs from is blown away. */
export function ribbonHangs(b: Battle): boolean {
  const r = b.map?.ribbon;
  if (!r) return false;
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y <= 25 && b.isSolid(r.x + x, r.y + y)) return true;
  return false;
}

export function grabRibbon(b: Battle, c: Character): void {
  const r = b.map?.ribbon;
  if (!r || c.ai || c.grounded || c.rope || c.drill || c.climb || c.jetItem) return;
  const y = c.y - c.look.size;
  if (Math.abs(c.x - r.x) > REACH || y < r.y + ROPE.minLength || y > r.y + r.length + 8) return;
  if (c.releasedAt !== undefined && b.clock - c.releasedAt < AGAIN) return;
  if (!ribbonHangs(b)) return;
  c.rope = { state: 'attached', hx: r.x, hy: r.y, hvx: 0, hvy: -1, ox: r.x, oy: r.y, anchors: [{ x: r.x, y: r.y }], length: Math.hypot(c.x - r.x, y - r.y), ribbon: true };
  c.flip = undefined; c.spin = undefined; c.releasedAt = undefined;
  b.sounds.push('rope_creak');
}
