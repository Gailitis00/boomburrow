/**
 * Can you get everywhere on a map, and back again? Uses the game's own movement: walking, jumping, backflips and the
 * grappling hook, for a plain Burrower without any bonus (digging and the other races only make it easier).
 */
import { createBot } from '../src/game/factory';
import type { Character } from '../src/data/types';
import type { GameMap } from '../src/maps';
import { mapTerrain } from '../src/maps';
import { jump, stepCharacter, walk } from '../src/physics/character';
import { fireHook, releaseRope, stepRope } from '../src/physics/rope';
import { PHYS } from '../src/physics/constants';

export interface Node { x: number; y: number }
const STEP = 12, DT = PHYS.DT;

export function reachReport(m: GameMap): { nodes: Node[]; unreached: Node[]; traps: Node[] } {
  const t = mapTerrain(m), water = m.waterLevel ?? m.height + 400;
  const nodes: Node[] = [], byCol = new Map<number, number[]>();
  for (let x = STEP; x < m.width - STEP; x += STEP) for (let y = 40; y < Math.min(m.height, water - 8); y++) {
    if (!t.isSolid(x, y) || t.isSolid(x, y - 1)) continue;
    let clear = true;
    for (let k = 2; k <= 32 && clear; k += 2) clear = !t.isSolid(x, y - k);
    // steep spots are slid off, not stood on
    if (!clear || !t.isSolid(x - 5, y + 8) || !t.isSolid(x + 5, y + 8)) continue;
    byCol.set(x, [...(byCol.get(x) ?? []), nodes.length]); nodes.push({ x, y });
  }
  const at = (x: number, y: number): number => (byCol.get(Math.round(x / STEP) * STEP) ?? []).find((i) => Math.abs(nodes[i].y - y) < 14) ?? -1;
  const put = (n: Node, facing: 1 | -1): Character => { const c = createBot('easy', 1, 1); c.x = n.x; c.y = n.y; c.grounded = true; c.facing = facing; return c; };
  /** fall until standing; -1 when that kills */
  const land = (c: Character): number => {
    for (let i = 0; i < 480; i++) { const ev = stepCharacter(c, t, DT, water); if (ev.ko || c.y > m.height + 50) return -1; if (c.grounded) return at(c.x, c.y); }
    return -1;
  };
  const out: Set<number>[] = nodes.map(() => new Set());
  nodes.forEach((n, i) => {
    for (const f of [1, -1] as const) {
      const c = put(n, f);
      for (let k = 0; k < 40 && c.grounded; k++) { walk(c, t, f, DT); if (!c.grounded) out[i].add(land(c)); else out[i].add(at(c.x, c.y)); }
      for (const back of [false, true]) { const j = put(n, f); jump(j, back, 0); out[i].add(land(j)); }
    }
  });
  /** grappling hook from node i; stops at the first landing spot `want` accepts */
  const hook = (i: number, want: (n: number) => boolean): boolean => {
    for (const deg of [85, 70, 55, 40, 25, 10]) for (const f of [1, -1] as const) for (const pull of [0.45, 1.1, 2.0]) for (const way of [1, -1] as const) {
      const c = put(nodes[i], f), a = (deg * Math.PI) / 180;
      fireHook(c, t, f === 1 ? a : Math.PI - a);
      for (let k = 0; k < 600 && c.rope; k++) {
        // swing with the movement to build up height, like a player does
        const swing = Math.abs(c.vx) > 12 ? (c.vx > 0 ? 1 : -1) : way;
        if (stepRope(c, t, DT, { swing, climb: k * DT < pull ? 1 : 0 }) === 'missed') break;
        if (c.y > water) break;
        if (c.rope?.state === 'attached' && k > 50 && k % 20 === 0) {
          const d: Character = { ...c, rope: { ...c.rope, anchors: c.rope.anchors.map((q) => ({ ...q })) } };
          releaseRope(d);
          const n = land(d);
          if (n >= 0 && want(n)) { out[i].add(n); return true; }
        }
      }
      if (!c.rope) break; // nothing to hook in this direction
    }
    return false;
  };
  const spread = (seed: Iterable<number>, edges: (i: number) => Iterable<number>): Set<number> => {
    const seen = new Set(seed), todo = [...seen];
    while (todo.length) for (const j of edges(todo.pop()!)) if (j >= 0 && !seen.has(j)) { seen.add(j); todo.push(j); }
    return seen;
  };
  const home = at(m.spawns[0].x, m.spawns[0].y);
  if (home < 0) throw new Error(`${m.id}: first spawn is not a standing spot`);
  // forwards: add hook shots from places already reached until nothing new turns up
  let reached = spread([home], (i) => out[i]);
  const tried = new Set<number>();
  for (let found = true; found;) {
    found = false;
    for (const i of reached) {
      if (tried.has(i) || reached.size === nodes.length) continue;
      if (hook(i, (n) => !reached.has(n))) { reached = spread(reached, (k) => out[k]); found = true; break; }
      tried.add(i);
    }
  }
  // backwards: every place must have a way back to the first spawn
  const back = (): Set<number> => { const rev: number[][] = nodes.map(() => []); out.forEach((s, i) => s.forEach((j) => { if (j >= 0) rev[j].push(i); })); return spread([home], (i) => rev[i]); };
  let safe = back();
  for (let found = true; found && safe.size < nodes.length;) {
    found = false;
    for (let i = 0; i < nodes.length; i++) if (!safe.has(i) && hook(i, (n) => safe.has(n))) { found = true; safe = back(); }
  }
  return { nodes, unreached: nodes.filter((_, i) => !reached.has(i)), traps: nodes.filter((_, i) => reached.has(i) && !safe.has(i)) };
}
