/**
 * The meteor test level: a wide hill with dummies standing close together between oil barrels, an oil puddle, a metal block
 * buried in the ground, and a cave with a rock ceiling. It is always the same.
 */
import { HARD, TerrainMask } from './mask';

/** Ground line, left to right. Straight lines between the points. */
const LINE: [number, number][] = [
  [0, 960], [430, 960], // start
  [640, 800], [1060, 790], [1290, 960], // the wide hill
  [1480, 960], [1530, 930], [1740, 930], [1800, 960], // a mound over the metal block
  [2600, 960],
];
/** The rock over the cave: its top and its ceiling. It rests on the ground at the right end. */
const ROOF = { x0: 1960, x1: 2420, top: 700, ceiling: 790, wall: 2360 };

export const METEOR_START = { x: 250, y: 960 };
export const METEOR_LEVEL = {
  dummies: [{ x: 810, y: 795 }, { x: 855, y: 794 }, { x: 900, y: 793 }, { x: 2180, y: 960 }],
  barrels: [{ x: 740, y: 780 }, { x: 975, y: 775 }, { x: 1340, y: 945 }],
  /** oil lying in the dip behind the hill */
  slick: { x: 1420, y: 940 },
  metal: { x: 1550, y: 900, w: 180, h: 120 },
};

export function meteorLevel(width: number, height: number): TerrainMask {
  const t = new TerrainMask(width, height), m = METEOR_LEVEL.metal;
  const line = (x: number) => {
    const i = Math.max(1, LINE.findIndex((p) => p[0] >= x)), [x0, y0] = LINE[i - 1], [x1, y1] = LINE[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  };
  // averaged over a few px, so the corners are round
  const ground = Array.from({ length: width }, (_, x) => { let s = 0; for (let k = -40; k <= 40; k += 10) s += line(Math.max(0, Math.min(width - 1, x + k))); return s / 9; });
  const inRoof = (x: number, y: number) => {
    if (x < ROOF.x0 || x > ROOF.x1 || y < ROOF.top) return false;
    const round = 40, dx = Math.max(ROOF.x0 + round - x, x - (ROOF.x1 - round), 0), dy = ROOF.top + round - y;
    if (dx > 0 && dy > 0 && dx * dx + dy * dy > round * round) return false;
    return y <= ROOF.ceiling + Math.sin(x / 23) * 6 || x > ROOF.wall + Math.sin(y / 19) * 7;
  };
  t.applyShape(width / 2, height / 2, width / 2, (dx, dy) => { const x = Math.min(width - 1, Math.floor(dx + width / 2)), y = dy + height / 2; return y >= ground[x] || inRoof(x, y); }, 1);
  for (let y = m.y; y < m.y + m.h; y++) t.data.fill(HARD, y * width + m.x, y * width + m.x + m.w);
  return t;
}
