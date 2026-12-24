/**
 * The hand-made battle maps. Each one is a folder: map.json (name, spawns, crates, hazards, wind), terrain.png and solid.png
 * (what you collide with), and SVG layers for the screen. They are drawn by tools/maps/build.py.
 */
import { TerrainMask, GROUND, HARD } from '../terrain/mask';

export type Side = 'left' | 'right';
export type CapStyle = 'snow' | 'grass' | 'stone' | 'none';
export interface MapSpot { x: number; y: number }
export interface GameMap {
  id: string;
  name: string;
  /** 1 easy, 2 medium, 3 hard (stars in the map selection) */
  difficulty: 1 | 2 | 3;
  theme: string;
  about: string;
  width: number;
  height: number;
  /** null: no water, falling off the bottom is deadly */
  waterLevel: number | null;
  /** weakest and strongest wind a turn can have */
  wind: [number, number];
  /** in pairs: each point on the left is followed by its match on the right, with about the same height and cover */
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
const THUMBS = import.meta.glob('./*/thumb.png', { eager: true, query: '?url', import: 'default' }) as Glob<string>;

/** All maps, easiest first. */
export const MAPS: GameMap[] = Object.entries(DATA)
  .map(([path, m]) => ({ ...m, id: path.split('/')[1] }))
  .sort((a, b) => a.difficulty - b.difficulty || a.name.localeCompare(b.name));

export const getMap = (id: string | undefined): GameMap | undefined => MAPS.find((m) => m.id === id);
export const randomMap = (rnd: () => number = Math.random): GameMap => MAPS[Math.floor(rnd() * MAPS.length)];
export const mapThumb = (id: string): string | undefined => THUMBS[`./${id}/thumb.png`];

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

/**
 * Where everyone starts. The two teams get matching points, so nobody has the better spot: the first hero and the
 * first enemy share a pair, the second ones the next pair, and so on. The seed picks the pairs and who is on the left.
 */
export function mapSpawns(m: GameMap, heroes: number, enemies: number, seed: number): { heroes: MapSpot[]; enemies: MapSpot[] } {
  const left = m.spawns.filter((s) => s.side === 'left'), right = m.spawns.filter((s) => s.side === 'right');
  const from = Math.abs(seed) % left.length, swap = Math.floor(Math.abs(seed) / left.length) % 2 === 1;
  // steps of 2 through the pairs first, so team mates don't start side by side
  const order = [0, 2, 1, 3].map((k) => (from + k) % left.length);
  const pick = (side: MapSpot[], n: number) => Array.from({ length: n }, (_, i) => side[order[i % order.length]]);
  return { heroes: pick(swap ? right : left, heroes), enemies: pick(swap ? left : right, enemies) };
}
