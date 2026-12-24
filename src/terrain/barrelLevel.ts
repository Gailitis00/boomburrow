/**
 * The barrel test level: a hill to roll barrels down, three barrels close together, a slope into the water with oil already
 * floating on it, and practice dummies. It is always the same.
 */
import { TerrainMask } from './mask';

/** Ground line, left to right. Straight lines between the points. */
const LINE: [number, number][] = [
  [0, 820], [560, 820], [900, 1000], [1150, 1000], // start, a hill, and the valley under it
  [1215, 900], [1660, 900], [1800, 1100], [1880, 1300], // the chain platform, sloping down into the water
  [2060, 1300], [2085, 1226], [2230, 1226], // low shore
  [2290, 1040], [2600, 1000],
];

export const BARREL_START = { x: 300, y: 820 };
export const BARREL_LEVEL = {
  barrels: [{ x: 420, y: 800 }, { x: 1375, y: 880 }, { x: 1425, y: 880 }, { x: 1475, y: 880 }, { x: 2360, y: 1010 }],
  dummies: [{ x: 1040, y: 1000 }, { x: 1550, y: 900 }, { x: 2094, y: 1226 }],
  /** floating oil */
  slick: { x: 2015 },
};

export function barrelLevel(width: number, height: number): TerrainMask {
  const t = new TerrainMask(width, height);
  const line = (x: number) => {
    const i = Math.max(1, LINE.findIndex((p) => p[0] >= x)), [x0, y0] = LINE[i - 1], [x1, y1] = LINE[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  };
  // averaged over a few px, so the corners are round
  const ground = Array.from({ length: width }, (_, x) => { let s = 0; for (let k = -20; k <= 20; k += 5) s += line(Math.max(0, Math.min(width - 1, x + k))); return s / 9; });
  t.applyShape(width / 2, height / 2, width / 2, (dx, dy) => dy + height / 2 >= ground[Math.min(width - 1, Math.floor(dx + width / 2))], 1);
  return t;
}
