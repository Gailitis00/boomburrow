/**
 * The test level of the chest weapons: a hill to start on, a field with three dummies that ends in a cliff over the water,
 * a ledge with a crate across the gap, and a block of metal. It is always the same.
 */
import { HARD, TerrainMask } from './mask';

/** Ground line, left to right. Straight lines between the points. */
const LINE: [number, number][] = [
  [0, 780], [470, 780], [660, 890], [1330, 890], // the start on its hill, and the field
  [1336, 1290], [1700, 1290], [1706, 800], [2600, 800], // the cliff, the water, and the ledge across it
];

export const SPECIAL_START = { x: 330, y: 780 };
export const SPECIAL_LEVEL = {
  dummies: [{ x: 960, y: 890 }, { x: 1130, y: 890 }, { x: 1312, y: 890 }],
  barrels: [{ x: 760, y: 870 }, { x: 1050, y: 870 }, { x: 1230, y: 870 }],
  crate: { x: 1760, y: 800 },
  mine: { x: 1960, y: 800 },
  metal: { x: 2150, y: 690, w: 60, h: 160 },
};

export function specialLevel(width: number, height: number): TerrainMask {
  const t = new TerrainMask(width, height), m = SPECIAL_LEVEL.metal;
  const line = (x: number) => {
    const i = Math.max(1, LINE.findIndex((p) => p[0] >= x)), [x0, y0] = LINE[i - 1], [x1, y1] = LINE[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  };
  const ground = Array.from({ length: width }, (_, x) => line(x));
  t.applyShape(width / 2, height / 2, width / 2, (dx, dy) => dy + height / 2 >= ground[Math.min(width - 1, Math.floor(dx + width / 2))], 1);
  for (let y = m.y; y < m.y + m.h; y++) t.data.fill(HARD, y * width + m.x, y * width + m.x + m.w);
  return t;
}
