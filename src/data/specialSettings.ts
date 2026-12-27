/**
 * Every number of the three chest-only weapons in one place. Lengths are in world px, times in seconds, speeds in px/s.
 * Both players of a co-op fight must run the same values. Names, texts and pictures are with the other weapons in items.ts,
 * and which chests they come from is in chestSettings.ts.
 */
export const MAGNET = {
  damage: 35,
  /** size of the blast, and of the hole in the ground */
  radius: 72,
  crater: 56,
  knockback: 260,
  speed: 760,
  /** how much wind pushes it (1 = as much as a Bazooka rocket) */
  wind: 0.7,
  /** speed left after its one bounce */
  bounce: 0.4,
  /** who gets pulled, and for how long before it blows up */
  pullRadius: 200,
  pullTime: 1,
  /** speed of the pull at the edge of the circle and right beside the bomb */
  pullEdge: 80,
  pullNear: 310,
};

export const SWAP = {
  /** how far the ray reaches */
  range: 3000,
};

export const TITAN = {
  damage: 70,
  /** blast and hole: 2.5 times the Frag Grenade */
  radius: 145,
  knockback: 560,
  fuse: 3,
  /** slower and heavier than a grenade, so it does not get as far */
  speed: 600,
  gravity: 1.3,
  bounce: 0.18,
  shake: 26,
};
