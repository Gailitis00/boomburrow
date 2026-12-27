/**
 * Airstrike: the marker blinks for a moment, then the planes cross the map from the chosen side and drop the bombs.
 * battle.raids is plain data, so co-op saves and compares it with everything else.
 */
import type { Battle } from './battle';
import type { Dir } from './targeting';
import { BOMB_GAP, skyFloor } from './targeting';
import { stepBody } from '../physics/ballistics';
import { PHYS } from '../physics/constants';

export interface AirRaid {
  ownerId: string; weaponId: string;
  x: number; y: number; dir: Dir;
  /** seconds since the call, and when the planes set off */
  t: number; delay: number;
  count: number; dropped: number;
  damage: number; radius: number; windFactor: number;
  /** the pilots allow for the wind (bots call theirs without, so they miss a little) */
  exact: boolean;
}

/** From the click to the planes. */
export const RAID_DELAY = 1;
/** The planes need this long to get to the first drop. */
const APPROACH = 0.9;
const DROP_EVERY = 0.1, SPEED = 520;
/** The first bomb is let go this far before the target: they fly on a little as they fall. */
const AHEAD = 150;
/** Height of the planes, just above the map. */
export const PLANE_Y = -60;
/** They are out of sight this long after the last bomb. */
const LEAVE = 1.5;

const lastDrop = (r: AirRaid) => r.delay + APPROACH + (r.count - 1) * DROP_EVERY;
export const raidDropping = (r: AirRaid): boolean => r.dropped < r.count;

/** Where the leading plane is (null before it sets off): in fast, steady over the target, and away. */
export function planeAt(r: AirRaid): number | null {
  if (r.t < r.delay) return null;
  const t = r.t - r.delay - APPROACH, over = r.t - lastDrop(r);
  return r.x + r.dir * (-AHEAD + SPEED * t - (t < 0 ? 520 * t * t : 0) + (over > 0 ? 520 * over * over : 0));
}

/** Seconds since they turned for home. */
export const planesClimb = (r: AirRaid): number => Math.max(0, r.t - lastDrop(r) - 0.15);

export function updateRaids(b: Battle, dt: number, drop: (r: AirRaid, x: number, y: number, vx: number, vy: number) => void): void {
  for (const r of b.raids) {
    const before = r.t;
    r.t += dt;
    if (before < r.delay && r.t >= r.delay) b.sounds.push('planes');
    while (raidDropping(r) && r.t >= r.delay + APPROACH + r.dropped * DROP_EVERY) {
      const i = r.dropped++, from = planeAt(r)!, to = r.x + r.dir * (i - (r.count - 1) / 2) * BOMB_GAP;
      const { time, drift } = fall(b, r, skyFloor(b, to) - PLANE_Y);
      // the distance a sideways push covers in that time, with the drag of the air
      const reach = (1 - Math.exp(-PHYS.DRAG * time)) / PHYS.DRAG;
      drop(r, from, PLANE_Y, (to - from - (r.exact ? drift : -b.wind * 30 * reach)) / reach, VY);
    }
  }
  b.raids = b.raids.filter((r) => r.t < lastDrop(r) + LEAVE);
}

const VY = 260;
/** How long a bomb falls, and how far the wind carries it. */
function fall(b: Battle, r: AirRaid, height: number): { time: number; drift: number } {
  let p = { x: 0, y: 0, vx: 0, vy: VY }, time = 0;
  while (p.y < height && time < 8) { p = stepBody(p, PHYS.DT, { wind: b.wind, windFactor: r.windFactor, gravityFactor: 1 }); time += PHYS.DT; }
  return { time: Math.max(time, 0.1), drift: p.x };
}
