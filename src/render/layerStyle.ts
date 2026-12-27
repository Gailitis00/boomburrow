/**
 * How the battle picture is layered, for every map at once. The map is a backdrop; what you can hit, use or pick up stands out.
 *
 *   1. background  sky, far, near and back: pale, flat, close to the sky's colour
 *   2. terrain     the ground, and decor (trees, lamps, fences): muted, thin soft outline, detail only near its edges
 *   3. interactive characters, weapons, shots, crates, barrels, mines: full colour, the thickest dark outline
 *
 * The drawings in src/maps/ stay as they are: their colours and outlines are changed when a map loads, so change a number
 * here, reload, and every map follows. For one map only, use MAP_TWEAKS. `node scripts/layer-shots.mjs <folder>` takes
 * a picture of the same scene on every map.
 */
import type { TerrainTheme } from '../data/types';

export interface LayerStyle {
  /** 1 = as drawn, 0 = grey */
  saturation: number;
  /** 1 = as drawn, 0 = one flat colour */
  contrast: number;
  /** how much of the sky's colour is mixed in (0 to 1) */
  tint: number;
  /** outline width in world px (the maps are drawn with 4); 0 = no outlines */
  outline: number;
  /** blur in world px */
  blur: number;
  /** brightest a colour may get (0 to 1), so pure white stays free for interactive things */
  maxLight: number;
  /** strongest a colour may get (0 to 1), and the same for red, blue and yellow, which are reserved */
  maxColor: number;
  maxReserved: number;
}

export type MapLayer = 'sky' | 'far' | 'near' | 'back' | 'terrain' | 'decor';

export const MAP_LAYERS: Record<MapLayer, LayerStyle> = {
  // 1. background, from the back to the front
  sky:     { saturation: 0.8,  contrast: 0.62, tint: 0.1,  outline: 0,   blur: 1.6, maxLight: 0.94, maxColor: 0.5,  maxReserved: 0.46 },
  far:     { saturation: 0.7,  contrast: 0.45, tint: 0.5,  outline: 0,   blur: 1.4, maxLight: 0.9,  maxColor: 0.42, maxReserved: 0.36 },
  near:    { saturation: 0.7,  contrast: 0.5,  tint: 0.36, outline: 0,   blur: 0,   maxLight: 0.88, maxColor: 0.42, maxReserved: 0.36 },
  /** walls inside caves, houses and ships */
  back:    { saturation: 0.7,  contrast: 0.6,  tint: 0.16, outline: 1.2, blur: 0,   maxLight: 0.8,  maxColor: 0.4,  maxReserved: 0.32 },
  // 2. terrain
  terrain: { saturation: 0.82, contrast: 0.68, tint: 0.06, outline: 1.8, blur: 0,   maxLight: 0.86, maxColor: 0.48, maxReserved: 0.32 },
  decor:   { saturation: 0.76, contrast: 0.6,  tint: 0.14, outline: 1.6, blur: 0,   maxLight: 0.84, maxColor: 0.44, maxReserved: 0.31 },
};

/** Inside the ground: how much its rocks and cracks fade into a plain gradient, and between which distances from the edge (world px). */
export const CALM = { strength: 0.9, from: 16, to: 52, /** only in land at least twice this thick, so towers and hulls keep their drawing */ thick: 105 };
/** The terrain's outline is the characters' dark colour, lightened this much towards the ground's own. */
export const SOFT_LINE = 0.34;

export const INTERACTIVE = {
  /** the whole dark line around characters, crates, barrels and shots, world px (about twice the terrain's) */
  outline: 3.6,
  color: '#1c1024',
  /** thin light edge outside the dark line, so it also shows on dark maps: width and strength */
  rim: 1.3, rimAlpha: 0.8, rimColor: '#fff6e0',
  /** extra saturation and contrast (0 = as drawn) */
  punch: 0.26,
  /** extra light (0 = as drawn), so small dark characters keep their face */
  light: 0.34,
  /** contact shadow strength */
  shadow: 0.5,
  /** supply crates: height of the bobbing (world px) and strength of the glow */
  bob: 3, glow: 0.6,
  /** names and HP: size in world px, and the smallest they get on the screen */
  nameSize: 15, hpSize: 18, minScreen: 14,
  /** strong team colours, used nowhere on a map */
  player: '#38b6ff', enemy: '#ff4438',
};

/** Changes for one map (by id), on top of the numbers above. */
export const MAP_TWEAKS: Record<string, Partial<Record<MapLayer, Partial<LayerStyle>>>> = {};

export const styleOf = (layer: MapLayer, mapId = ''): LayerStyle => ({ ...MAP_LAYERS[layer], ...MAP_TWEAKS[mapId]?.[layer] });

// ---------------------------------------------------------------- colours

export type RGB = [number, number, number];
/** the outline colour all maps are drawn with, and the width of an outline */
const INK = '#2a1a2e', DRAWN = 4;
const rgb = (hex: string): RGB => { const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex, n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (c: RGB): string => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const luma = (c: RGB): number => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;

/** red, blue and yellow belong to teams, fire and crates */
function reserved(c: RGB): boolean {
  const max = Math.max(...c), d = max - Math.min(...c);
  if (!d) return false;
  const h = 60 * (max === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : max === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4);
  return h < 18 || h > 335 || (h > 40 && h < 64) || (h > 195 && h < 245);
}

/** One colour of a map as it looks in its layer. */
export function gradeColor(hex: string, layer: MapLayer, theme: TerrainTheme, mapId = ''): string {
  return toHex(grade(rgb(hex), styleOf(layer, mapId), layer, theme));
}

function grade(c: RGB, st: LayerStyle, layer: MapLayer, theme: TerrainTheme): RGB {
  const sky = mix(rgb(theme.sky[0]), rgb(theme.sky[1]), 0.6);
  const ground = layer === 'terrain' || layer === 'decor';
  const l = luma(c), middle = luma(ground ? mix(rgb(theme.dirt[0]), rgb(theme.dirt[1]), 0.4) : sky);
  let o = c.map((v) => middle + (l + (v - l) * st.saturation - middle) * st.contrast) as RGB;
  o = mix(o, sky, st.tint);
  const chroma = (Math.max(...o) - Math.min(...o)) / 255, cap = reserved(o) ? st.maxReserved : st.maxColor;
  if (chroma > cap) { const g = luma(o); o = o.map((v) => g + ((v - g) * cap) / chroma) as RGB; }
  const top = Math.max(...o) / 255;
  if (top > st.maxLight) o = o.map((v) => (v * st.maxLight) / top) as RGB;
  return o;
}

/** The outline of a map layer: softer and lighter than the characters'. */
export const lineColor = (layer: MapLayer, theme: TerrainTheme): RGB => mix(rgb(INK), grade(rgb(theme.dirt[1]), MAP_LAYERS[layer], layer, theme), SOFT_LINE);
export const gradeRGB = (c: RGB, layer: MapLayer, theme: TerrainTheme, mapId = ''): RGB => grade(c, styleOf(layer, mapId), layer, theme);

/** A theme with every colour in its layer (generated practice levels, water, new ground). */
export function gradeTheme(t: TerrainTheme, mapId = ''): TerrainTheme {
  const f = (hex: string, layer: MapLayer) => gradeColor(hex, layer, t, mapId);
  return { ...t, sky: [f(t.sky[0], 'sky'), f(t.sky[1], 'sky')], far: f(t.far, 'far'), mid: f(t.mid, 'near'), dirt: [f(t.dirt[0], 'terrain'), f(t.dirt[1], 'terrain')],
    rim: toHex(lineColor('terrain', t)), grass: f(t.grass, 'terrain'), water: f(t.water, 'terrain'), stone: f(t.stone, 'terrain') };
}

/** A map drawing (SVG text) with its colours, outlines and blur changed to its layer's. */
export function gradeSvg(svg: string, layer: MapLayer, theme: TerrainTheme, mapId = ''): string {
  const st = styleOf(layer, mapId), k = st.outline / DRAWN, line = toHex(lineColor(layer, theme)), seen = new Map<string, string>();
  const width = (w: string): number => {
    const n = Number(w);
    // a wide dark line has a coloured one on top (poles, ropes): take the same off both sides. 8.0 is an outline drawn half hidden
    return n >= 6 && w !== '8.0' ? Math.max(n * k, n - 2 * (1 - k) * 1.6) : n * k;
  };
  // the placeholder keeps the finished line colour from being changed a second time
  let out = svg.replace(/stroke="#2a1a2e"(?: stroke-width="([\d.]+)")?/g, (_, w: string | undefined) => (k === 0 ? 'stroke="none"' : `stroke="LINE"${w ? ` stroke-width="${width(w).toFixed(2)}"` : ''}`));
  out = out.replace(/#(?:[0-9a-f]{6}|[0-9a-f]{3})(?=")/gi, (h) => { let v = seen.get(h); if (!v) { v = toHex(grade(rgb(h), st, layer, theme)); seen.set(h, v); } return v; }).replaceAll('"LINE"', `"${line}"`);
  if (st.blur > 0) {
    const [x, y, w, h] = (out.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 0 0').split(' ').map(Number);
    out = out.replace(/(<svg[^>]*>)([\s\S]*)<\/svg>/, (_, open: string, body: string) => `${open}<filter id="soft" filterUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${st.blur}"/></filter><g filter="url(#soft)">${body}</g></svg>`);
  }
  return out;
}

// ---------------------------------------------------------------- the inside of the ground

/** Fade the detail deep inside the ground into a soft gradient of its own colours. `solid` is asked in world px. */
export function calmInside(g: CanvasRenderingContext2D, W: number, H: number, solid: (x: number, y: number) => boolean): void {
  if (CALM.strength <= 0) return;
  const C = 8, w = Math.ceil(W / C), h = Math.ceil(H / C), n = w * h;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const cg = c.getContext('2d', { willReadFrequently: true })!;
  cg.imageSmoothingQuality = 'high'; cg.drawImage(g.canvas, 0, 0, w, h);
  const img = cg.getImageData(0, 0, w, h), px = img.data;
  const d = new Float32Array(n);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (solid(Math.min(W - 1, i * C + C / 2), Math.min(H - 1, j * C + C / 2))) d[j * w + i] = 1e3;
  // distances grow from the cells that are 0, in two sweeps
  const spread = (v: Float32Array): void => {
    const near = (k: number, i: number, j: number, di: number, dj: number, cost: number) => { const x = i + di, y = j + dj; if (x >= 0 && x < w && y >= 0 && y < h) v[k] = Math.min(v[k], v[y * w + x] + cost); };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; near(k, i, j, -1, 0, 1); near(k, i, j, 0, -1, 1); near(k, i, j, -1, -1, 1.4); near(k, i, j, 1, -1, 1.4); }
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; near(k, i, j, 1, 0, 1); near(k, i, j, 0, 1, 1); near(k, i, j, 1, 1, 1.4); near(k, i, j, -1, 1, 1.4); }
  };
  // to the nearest open cell (past the borders the ground goes on), then from the middle of the thick land outwards
  spread(d);
  const T = CALM.thick / C, core = d.map((v) => (v > T ? 0 : 1e3));
  spread(core);
  const land = core.map((v, k) => (d[k] > 0 ? Math.max(0, Math.min(1, (T - v) / 4)) : 0));
  // blur each colour over ground only, so no sky leaks in
  const blur = (v: Float32Array): Float32Array => {
    const R = 6;
    for (let pass = 0; pass < 2; pass++) for (const [len, count, step, jump] of [[w, h, 1, w], [h, w, w, 1]]) {
      const o = new Float32Array(n);
      for (let q = 0; q < count; q++) {
        let sum = 0;
        for (let i = 0; i < Math.min(len, R); i++) sum += v[q * jump + i * step];
        for (let i = 0; i < len; i++) { if (i + R < len) sum += v[q * jump + (i + R) * step]; if (i - R - 1 >= 0) sum -= v[q * jump + (i - R - 1) * step]; o[q * jump + i * step] = sum; }
      }
      v = o;
    }
    return v;
  };
  const inks = [0, 1, 2].map((ch) => { const v = new Float32Array(n); for (let k = 0; k < n; k++) v[k] = px[k * 4 + ch] * land[k]; return blur(v); }), total = blur(land.slice());
  for (let k = 0; k < n; k++) {
    const t = Math.max(0, Math.min(1, ((d[k] - 0.5) * C - CALM.from) / (CALM.to - CALM.from)));
    for (let ch = 0; ch < 3; ch++) px[k * 4 + ch] = total[k] > 0 ? inks[ch][k] / total[k] : 0;
    px[k * 4 + 3] = 255 * CALM.strength * land[k] * t * t * (3 - 2 * t);
  }
  cg.putImageData(img, 0, 0);
  g.save(); g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = 'source-atop'; g.drawImage(c, 0, 0, w * C, h * C); g.restore();
}
