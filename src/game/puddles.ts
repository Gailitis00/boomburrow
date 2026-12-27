/** Puddles on a map: standing in one makes you wet, which puts out fire and keeps you from burning. */
import type { Battle } from './battle';
import type { Puddle } from '../maps';
import type { Character } from '../data/types';
import type { TerrainMask } from '../terrain/mask';

/** px between the measured columns, and the deepest a puddle can be */
const COLUMN = 4;
const DEEPEST = 22;
/** turns you stay wet after leaving the water, counting the one you are in */
const WET_TURNS = 2;

/** The water that is there now: stretches of [x, depth] columns. Water with a crater beside or under it has run out. */
export function waterSheets(t: TerrainMask, p: Puddle): [number, number][][] {
  const sheets: [number, number][][] = [];
  let run: [number, number][] = [], held = false; // held: there is ground on the left side of the stretch
  for (let x = p.x0; x <= p.x1; x += COLUMN) {
    if (t.isSolid(x, p.y)) { if (held && run.length) sheets.push(run); run = []; held = true; continue; }
    let d = 1;
    while (d <= DEEPEST && !t.isSolid(x, p.y + d)) d++;
    if (d > DEEPEST) { run = []; held = false; } else run.push([x, d]);
  }
  return sheets;
}

export const standsInWater = (t: TerrainMask, p: Puddle, c: Character): boolean => c.grounded && c.x > p.x0 && c.x < p.x1 && c.y > p.y && c.y <= p.y + DEEPEST
  && waterSheets(t, p).some((s) => c.x >= s[0][0] - COLUMN && c.x <= s[s.length - 1][0] + COLUMN);
export const isWet = (c: Character): boolean => c.statuses.some((s) => s.id === 'wet');

export function updatePuddles(b: Battle): void {
  for (const p of b.map?.puddles ?? []) for (const c of b.alive()) {
    if (c.totem || !standsInWater(b.terrain, p, c)) continue;
    if (!isWet(c)) { b.sounds.push('splash'); b.particlesBurst(c.x, p.y, 8, '#bfe8ff', 110, 'bubble'); b.float(c.x, c.y - 50, 'WET', '#aee4f5'); }
    b.addStatus(c, { id: 'wet', turns: WET_TURNS, value: 0 });
  }
}
