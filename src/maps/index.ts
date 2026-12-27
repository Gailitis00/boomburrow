/**
 * The hand-made battle maps. Each one is a folder: map.json (name, spawns, crates, hazards, wind), terrain.png and solid.png
 * (what you collide with), and SVG layers for the screen. They are drawn by tools/maps/build.py.
 */
import { makeRng } from '../math/rng';
import { TerrainMask, GROUND, HARD } from '../terrain/mask';

export type Side = 'left' | 'right';
export type CapStyle = 'snow' | 'grass' | 'sand' | 'stone' | 'none';
export interface MapSpot { x: number; y: number }
/** Shallow water you can stand in (see game/puddles.ts): from x0 to x1 with its surface at y; drops fall into it from `drip`. */
export interface Puddle { x0: number; x1: number; y: number; drip: [number, number] }
/** A desk lamp: base, elbow and joint of its arm. An explosion next to it knocks it over (see game/lamp.ts): the joint drops to `end` and the ground from fire[0] to fire[1] burns. */
export interface Lamp { base: [number, number]; elbow: [number, number]; joint: [number, number]; end: [number, number]; fire: [number, number]; /** degrees the shade is turned */ tilt: number; /** x, y, w, h of lamp.svg around the joint */ head: [number, number, number, number] }
/** A ribbon that hangs down from (x, y): jump at it to hold on, then it works like the grappling rope (see game/ribbon.ts). */
export interface Ribbon { x: number; y: number; length: number }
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
  puddles?: Puddle[];
  /** spilled ink on the ground at height y: slippery (see game/slippery.ts) */
  inkFloor?: { x0: number; x1: number; y: number };
  ribbon?: Ribbon;
  lamp?: Lamp;
  /** not in the game yet: only on the map test page (?maps) */
  preview?: boolean;
  /** colour of the outline around the ground (default: the dark plum of the older maps) */
  ink?: string;
  /** the band of the map the decorations are drawn in; an item disappears when the ground at (x, y) is gone */
  decor: { y: number; h: number; /** drawn in front of the characters */ front?: boolean; items: (MapSpot & { box: [number, number, number, number] })[] };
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

const IN_GAME = MAPS.filter((m) => !m.preview);

export const getMap = (id: string | undefined): GameMap | undefined => MAPS.find((m) => m.id === id);
/** The map a battle is played on: nobody chooses it, the battle's random seed does. */
export const mapForSeed = (seed: number): GameMap => IN_GAME[Math.abs(seed) % IN_GAME.length];

export type LayerName = 'sky' | 'far' | 'near' | 'back' | 'terrain' | 'solid' | 'decor' | 'lamp';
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
 * Where everyone starts: any of the map's points, all mixed up, so opponents can begin far apart or near each other.
 * A team of two or more is always spread over both halves of the map, so the teams never face each other from two sides.
 * The seed decides, and no two characters share a point.
 */
export function mapSpawns(m: GameMap, heroes: number, enemies: number, seed: number): { heroes: MapSpot[]; enemies: MapSpot[] } {
  const rng = makeRng(seed + 77), all = [...m.spawns];
  const split = (team: GameMap['spawns']) => team.length < 2 || new Set(team.map((s) => s.side)).size === 2;
  let at = { heroes: all.slice(0, heroes), enemies: all.slice(heroes, heroes + enemies) };
  for (let go = 0; go < 200; go++) {
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    at = { heroes: all.slice(0, heroes), enemies: all.slice(heroes, heroes + enemies) };
    if (split(at.heroes) && split(at.enemies) && at.heroes.every((h) => at.enemies.every((e) => Math.hypot(h.x - e.x, h.y - e.y) >= START_GAP))) break;
  }
  return at;
}
