/**
 * The hand-made battle maps. Each one is a folder: map.json (name, spawns, crates, hazards, wind), terrain.png and solid.png
 * (what you collide with), and SVG layers for the screen. They are drawn by tools/maps/build.py.
 */
import { makeRng } from '../math/rng';
import { TerrainMask, GROUND, HARD } from '../terrain/mask';

export type Side = 'left' | 'right';
export type CapStyle = 'snow' | 'grass' | 'sand' | 'stone' | 'none';
export interface MapSpot { x: number; y: number }
export interface GameMap {
  id: string;
  name: string;
  /** 1 easy, 2 medium, 3 hard */
  difficulty: 1 | 2 | 3;
  theme: string;
  about: string;
  width: number;
  height: number;
  /** null: no water, falling off the bottom is deadly */
  waterLevel: number | null;
  /** weakest and strongest wind a turn can have */
  wind: [number, number];
  /** in pairs: each point on the left is followed by its match on the right, with about the same height and cover, so no part of the map is the better one */
  spawns: (MapSpot & { side: Side })[];
  /** supply crates land between these x positions */
  crateZones: [number, number][];
  hazards: { barrels: MapSpot[]; mines: MapSpot[] };
  /** parts of the map whose top edge differs from the theme's (x, y, w, h) */
  caps: { x: number; y: number; w: number; h: number; style: CapStyle }[];
  /** the band of the map the decorations are drawn in; an item disappears when the ground at (x, y) is gone */
  decor: { y: number; h: number; items: (MapSpot & { box: [number, number, number, number] })[] };
}

type Glob<T> = Record<string, T>;
const DATA = import.meta.glob('./*/map.json', { eager: true, import: 'default' }) as Glob<Omit<GameMap, 'id'>>;
const GROUND_MASK = import.meta.glob('./*/terrain.png', { eager: true, query: '?mask', import: 'default' }) as Glob<string>;
const HARD_MASK = import.meta.glob('./*/solid.png', { eager: true, query: '?mask', import: 'default' }) as Glob<string>;
const LAYERS = import.meta.glob('./*/*.svg', { eager: true, query: '?url', import: 'default' }) as Glob<string>;

/** All maps, easiest first. */
export const MAPS: GameMap[] = Object.entries(DATA)
  .map(([path, m]) => ({ ...m, id: path.split('/')[1] }))
  .sort((a, b) => a.difficulty - b.difficulty || a.name.localeCompare(b.name));

export const getMap = (id: string | undefined): GameMap | undefined => MAPS.find((m) => m.id === id);
/** The map a battle is played on: nobody chooses it, the battle's random seed does. */
export const mapForSeed = (seed: number): GameMap => MAPS[Math.abs(seed) % MAPS.length];

export type LayerName = 'sky' | 'far' | 'near' | 'back' | 'terrain' | 'solid' | 'decor';
export const layerUrl = (id: string, layer: LayerName): string | undefined => LAYERS[`./${id}/${layer}.svg`];

/** A fresh, undamaged copy of the map's ground. */
export function mapTerrain(m: GameMap): TerrainMask {
  const t = new TerrainMask(m.width, m.height);
  t.unpack(GROUND_MASK[`./${m.id}/terrain.png`], GROUND);
  const hard = HARD_MASK[`./${m.id}/solid.png`];
  if (hard) t.unpack(hard, HARD);
  return t;
}

/** Nobody starts closer to an opponent than this, so the first shot can't hit both. */
export const START_GAP = 150;

/**
 * Where everyone starts: any of the map's points, on either side, so opponents can begin far apart or near each other.
 * The seed decides, and no two characters share a point.
 */
export function mapSpawns(m: GameMap, heroes: number, enemies: number, seed: number): { heroes: MapSpot[]; enemies: MapSpot[] } {
  const rng = makeRng(seed + 77), free: MapSpot[] = [...m.spawns];
  for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
  const heroAt = free.splice(0, heroes);
  const gap = (s: MapSpot) => Math.min(...heroAt.map((p) => Math.hypot(p.x - s.x, p.y - s.y)));
  // points right next to a hero are only used when nothing else is left
  const order = [...free.filter((s) => gap(s) >= START_GAP), ...free.filter((s) => gap(s) < START_GAP)];
  return { heroes: heroAt, enemies: order.slice(0, enemies) };
}
