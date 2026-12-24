/**
 * The rope practice level: pillars, a ceiling with things hanging from it, gaps over water, a tunnel, a floating
 * rock and a high ledge. It is always the same. Flags mark the places to reach, from easy to hard.
 */
import { TerrainMask } from './mask';

export interface Flag { x: number; y: number; name: string; done: boolean }

export const ROPE_START = { x: 200, y: 900 };
export const ropeFlags = (): Flag[] => [
  { x: 740, y: 620, name: 'Pillar', done: false },
  { x: 1560, y: 960, name: 'Tunnel', done: false },
  { x: 2010, y: 580, name: 'Floating rock', done: false },
  { x: 2450, y: 330, name: 'High ledge', done: false },
  { x: 1100, y: 130, name: 'On top of the ceiling', done: false },
];

export function ropeLevel(width: number, height: number): TerrainMask {
  const t = new TerrainMask(width, height);
  /** a block with rounded corners */
  const block = (x0: number, y0: number, x1: number, y1: number, v: 0 | 1 = 1, r = 12) => {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = (x1 - x0) / 2, hh = (y1 - y0) / 2;
    t.applyShape(cx, cy, Math.max(hw, hh), (dx, dy) => {
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if (ax > hw || ay > hh) return false;
      const ex = ax - (hw - r), ey = ay - (hh - r);
      return ex <= 0 || ey <= 0 || ex * ex + ey * ey <= r * r;
    }, v);
  };
  const deep = height + 60;
  block(-60, 900, 380, deep);           // start
  block(700, 620, 780, deep);           // two pillars in the water
  block(1010, 780, 1090, deep);
  block(330, 130, 1880, 210);           // ceiling
  block(860, 190, 920, 470);            // hanging from it: swing around these
  block(1190, 190, 1250, 600);
  block(1320, 720, 1800, deep);         // big rock...
  block(1290, 880, 1830, 960, 0, 0);    // ...with a tunnel through it
  t.applyShape(2010, 620, 75, (dx, dy) => (dx / 75) ** 2 + (dy / 42) ** 2 <= 1 && dy > -40, 1); // floating rock
  block(2280, 330, width + 60, deep);   // high ledge with an overhang
  block(2190, 330, 2340, 390);
  return t;
}
