/**
 * Pictures of the weapons held in a fight: src/assets/weapons/<item id>.match.svg, made by tools/weapons/build.mjs.
 * They lie flat pointing right with the grip point (data-pivot) at 0,0, so aiming is only a rotation.
 * <id>.shot.svg is what the weapon fires (centre at 0,0) and <id>.empty.svg a launcher that has just fired.
 */
const SVGS = import.meta.glob<string>('../assets/weapons/*.{match,shot,empty}.svg', { eager: true, query: '?raw', import: 'default' });

/** Length of a held weapon, in character sizes (a hero is 15 units: about 70 pixels at a normal zoom). */
const LENGTH = 4.6;
/** Pixels per drawing unit in the largest picture. */
const RES = 2;
/** Where the paw is, from the arm's usual turning point, in character sizes: low and forward, so the weapon leaves the face free. */
export const GRIP = { x: 0.42, y: 0.34 };

interface HeldArt { size: number; thrown: boolean; level: boolean; x: number; y: number; w: number; h: number; end: { x: number; y: number }; svg: string; sizes?: HTMLCanvasElement[]; loading?: boolean }
const ART = new Map<string, HeldArt>(), SHOTS = new Map<string, HeldArt>(), EMPTY = new Map<string, HeldArt>();
function read(svg: string, sizeFrom: string): HeldArt {
  const nums = (name: string) => (svg.match(new RegExp(`${name}="([^"]+)"`))?.[1] ?? '').split(/[ ,]+/).map(Number);
  const [x, y, w, h] = nums('viewBox'), [ex, ey] = svg.includes('data-muzzle') ? nums('data-muzzle') : nums('data-tip');
  return { size: nums(sizeFrom)[0] || 1, thrown: svg.includes('data-thrown'), level: svg.includes('data-level'), x, y, w, h, end: { x: ex, y: ey }, svg };
}
// a projectile's size is its length in the world
for (const [path, svg] of Object.entries(SVGS)) {
  const [id, use] = path.split('/').pop()!.split('.');
  (use === 'match' ? ART : use === 'shot' ? SHOTS : EMPTY).set(id, read(svg, use === 'shot' ? 'data-length' : 'data-size'));
}
/** The Oil Barrel standing on the map: src/assets/barrel/<state>.svg, also made by tools/weapons/build.mjs. */
const BARRELS = new Map(Object.entries(import.meta.glob<string>('../assets/barrel/*.svg', { eager: true, query: '?raw', import: 'default' })).map(([path, svg]) => [path.split('/').pop()!.replace('.svg', ''), read(svg, 'data-length')]));

export const hasHeldArt = (id: string): boolean => ART.has(id);
/** The thing itself leaves the hand when it is used. */
export const isThrown = (id: string): boolean => !!ART.get(id)?.thrown;
/** Held upright instead of being turned to the aim. */
export const isLevel = (id: string): boolean => !!ART.get(id)?.level;
const scaleOf = (a: HeldArt, s: number) => (LENGTH * a.size * s) / a.w;

/** The muzzle of a gun or the tip of a melee weapon, from the point it turns around, for a character of size s. */
export function weaponEnd(id: string, s: number): { x: number; y: number } {
  const a = ART.get(id);
  if (!a) return { x: s * 1.8, y: 0 };
  const k = scaleOf(a, s);
  return { x: a.end.x * k, y: a.end.y * k };
}

function load(a: HeldArt): void {
  a.loading = true;
  const img = new Image(), w = Math.ceil(a.w * RES), h = Math.ceil(a.h * RES);
  img.onload = () => {
    // full size, half, quarter...: drawing a big picture very small makes its lines flicker
    const sizes: HTMLCanvasElement[] = [];
    for (let i = 0; i < 4; i++) {
      const c = document.createElement('canvas'); c.width = Math.ceil(w / 2 ** i); c.height = Math.ceil(h / 2 ** i);
      const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high';
      g.drawImage(i ? sizes[i - 1] : img, 0, 0, c.width, c.height); sizes.push(c);
    }
    a.sizes = sizes;
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(a.svg.replace('<svg ', `<svg width="${w}" height="${h}" `));
}

/** Load the pictures before the first fight, so a weapon never changes its look in the player's hand. */
export function preloadHeldWeapons(): void { for (const m of [ART, SHOTS, EMPTY, BARRELS]) for (const a of m.values()) if (!a.loading) load(a); }

/** Draw a weapon with its grip at 0,0. Returns false when it has no picture (yet). */
export function drawHeldArt(g: CanvasRenderingContext2D, id: string, s: number, empty = false): boolean {
  const a = (empty && EMPTY.get(id)) || ART.get(id);
  return !!a && drawArt(g, a, scaleOf(a, s));
}
/** Draw a weapon around its own middle, as when it tumbles through the air. `dy`: 0.5 stands it on 0,0. */
export function drawLoose(g: CanvasRenderingContext2D, id: string, s: number, dy = 0): boolean {
  const a = ART.get(id);
  if (!a) return false;
  const k = scaleOf(a, s);
  g.save(); g.translate(-(a.x + a.w / 2) * k, -(a.y + a.h * (0.5 + dy)) * k);
  const drawn = drawArt(g, a, k);
  g.restore(); return drawn;
}
/** Draw what a weapon fires, centred on 0,0 and flying right. */
export const drawShotArt = (g: CanvasRenderingContext2D, id: string): boolean => drawCentred(g, SHOTS.get(id));
/** An oil barrel in one of its states, centred on 0,0. */
export const drawBarrelArt = (g: CanvasRenderingContext2D, state: 'normal' | 'leaking' | 'hot'): boolean => drawCentred(g, BARRELS.get(state));
function drawCentred(g: CanvasRenderingContext2D, a: HeldArt | undefined): boolean {
  if (!a) return false;
  const k = a.size / a.w;
  g.save(); g.translate(-(a.x + a.w / 2) * k, -(a.y + a.h / 2) * k);
  const drawn = drawArt(g, a, k);
  g.restore(); return drawn;
}
/** Length of what a weapon fires, in the world. */
export const shotLength = (id: string): number => SHOTS.get(id)?.size ?? 16;

function drawArt(g: CanvasRenderingContext2D, a: HeldArt, k: number): boolean {
  if (!a.loading) load(a);
  if (!a.sizes) return false;
  const t = g.getTransform(), px = Math.hypot(t.a, t.b) * k;
  let i = 0;
  while (i < a.sizes.length - 1 && px * 2 ** (i + 1) <= RES) i++;
  const smooth = g.imageSmoothingQuality; g.imageSmoothingQuality = 'high';
  g.drawImage(a.sizes[i], a.x * k, a.y * k, a.w * k, a.h * k);
  g.imageSmoothingQuality = smooth;
  return true;
}
