/**
 * The backflip test level: ledges of 1, 1.5 and 2 times the height of a character, each right behind a starting spot,
 * and a low ceiling. It is always the same.
 */
import { TerrainMask } from './mask';

export const FLOOR = 900;
const TALL = 30, WIDE = 110, GAP = 24;
/** right edge of each ledge, and how high it is */
const LEDGES = [{ label: '1x', edge: 560, tall: 1 }, { label: '1.5x', edge: 860, tall: 1.5 }, { label: '2x', edge: 1160, tall: 2 }, { label: 'Low ceiling', edge: 1460, tall: 1 }];

/** `x`, `y`: where the character stands, facing right with the ledge behind it. `top`: the middle of the ledge. */
export const BACKFLIP_SPOTS = LEDGES.map(({ label, edge, tall }) => ({ label, x: edge + GAP, y: FLOOR, edge, top: { x: edge - WIDE / 2, y: FLOOR - TALL * tall } }));
/** underside of the low ceiling */
export const LOW_CEILING = FLOOR - 78;

export function backflipLevel(width: number, height: number): TerrainMask {
  const t = new TerrainMask(width, height);
  const block = (x0: number, y0: number, x1: number, y1: number) => t.applyShape((x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2 + 1, (dx, dy) => Math.abs(dx) <= (x1 - x0) / 2 && Math.abs(dy) <= (y1 - y0) / 2, 1);
  block(200, FLOOR, 1900, height + 100);
  for (const s of BACKFLIP_SPOTS) block(s.edge - WIDE, s.top.y, s.edge, FLOOR + 10);
  const low = BACKFLIP_SPOTS[BACKFLIP_SPOTS.length - 1];
  block(low.edge - WIDE, LOW_CEILING - 40, low.edge + 90, LOW_CEILING);
  return t;
}
