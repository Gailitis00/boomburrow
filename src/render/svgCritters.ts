/**
 * The Felid (cat), the Burrower (rat), the Bogling (frog), the Delver (mole), the Stoneborn, the Corvid (crow) and the Wyrmling (dragon) are drawn from hand-made SVGs (src/assets) instead of canvas paths.
 * Each file is split into layers (tail, back hand, body, front hand) so the game can wag the tail,
 * hide a paw while it holds a weapon, and put masks and artifacts between the layers.
 * Other colours (bots, bosses, minions) are made by swapping the fur and belly palette.
 */
import felidSvg from '../assets/felid.svg?raw';
import ratSvg from '../assets/rat.svg?raw';
import frogSvg from '../assets/frog.svg?raw';
import moleSvg from '../assets/mole.svg?raw';
import stoneSvg from '../assets/stoneborn.svg?raw';
import crowSvg from '../assets/crow.svg?raw';
import dragonSvg from '../assets/dragon.svg?raw';
import { shade } from './critters';
import type { CharacterLook } from '../data/types';

interface SpeciesArt { svg: string; body: string; belly: string; palette: (body: string, belly: string) => Record<string, string> }
const ART: Partial<Record<CharacterLook['species'], SpeciesArt>> = {
  felid: {
    svg: felidSvg, body: '#bd7d49', belly: '#f8e6c4',
    palette: (body, belly) => ({ '#bd7d49': body, '#e9b377': shade(body, 45), '#935558': shade(body, -32), '#5d364c': shade(body, -60), '#a8674f': shade(body, -16), '#f8e6c4': belly, '#d3a5a0': shade(belly, -28) }),
  },
  bogling: {
    svg: frogSvg, body: '#78a84e', belly: '#f6edbd',
    palette: (body, belly) => ({ '#78a84e': body, '#bfe07f': shade(body, 50), '#5d8d54': shade(body, -18), '#41706c': shade(body, -42), '#33535f': shade(body, -62), '#f6edbd': belly, '#cfa997': shade(belly, -38) }),
  },
  delver: {
    svg: moleSvg, body: '#765f8c', belly: '#f0dccb',
    palette: (body, belly) => ({ '#765f8c': body, '#b7a0cb': shade(body, 50), '#614d78': shade(body, -16), '#463a6e': shade(body, -36), '#3a2a50': shade(body, -55), '#f0dccb': belly, '#b898ac': shade(belly, -40) }),
  },
  stoneborn: {
    svg: stoneSvg, body: '#a39c8e', belly: '#ddd3bb',
    palette: (body, belly) => ({ '#a39c8e': body, '#ddd7c6': shade(body, 50), '#827b80': shade(body, -20), '#5f5a7a': shade(body, -40), '#48425e': shade(body, -58), '#ddd3bb': belly, '#958ba6': shade(belly, -45) }),
  },
  corvid: {
    svg: crowSvg, body: '#454d70', belly: '#b3bedb',
    palette: (body, belly) => ({ '#454d70': body, '#8b9ccb': shade(body, 70), '#3a4064': shade(body, -12), '#2f2b57': shade(body, -28), '#2c2850': shade(body, -32), '#b3bedb': belly, '#7f7bae': shade(belly, -50) }),
  },
  wyrmling: {
    svg: dragonSvg, body: '#b4283f', belly: '#f6cf96',
    palette: (body, belly) => ({ '#b4283f': body, '#f27a7c': shade(body, 60), '#97233c': shade(body, -12), '#7d1c40': shade(body, -28), '#671f50': shade(body, -38), '#f6cf96': belly, '#bd7a70': shade(belly, -45) }),
  },
  burrower: {
    svg: ratSvg, body: '#9094b0', belly: '#f1ebf2',
    palette: (body, belly) => ({ '#9094b0': body, '#c9cfe2': shade(body, 50), '#777a9e': shade(body, -22), '#5f5a8c': shade(body, -45), '#463a66': shade(body, -70), '#f1ebf2': belly, '#b9a8cc': shade(belly, -35) }),
  },
};
/** the cat's and the rat's own colours, as drawn */
export const FELID_BODY = ART.felid!.body, FELID_BELLY = ART.felid!.belly;
export const RAT_BODY = ART.burrower!.body, RAT_BELLY = ART.burrower!.belly;
export const MOLE_BODY = ART.delver!.body, MOLE_BELLY = ART.delver!.belly;
export const STONE_BODY = ART.stoneborn!.body, STONE_BELLY = ART.stoneborn!.belly;
export const CROW_BODY = ART.corvid!.body, CROW_BELLY = ART.corvid!.belly;
export const DRAGON_BODY = ART.wyrmling!.body, DRAGON_BELLY = ART.wyrmling!.belly;
export const FROG_BODY = ART.bogling!.body, FROG_BELLY = ART.bogling!.belly;

type Layer = 'tail' | 'hand_back' | 'base' | 'hand_front';
interface Sprite { imgs: Record<Layer, HTMLImageElement>; ready: boolean }
const cache = new Map<string, Sprite>();

/** SVG units: the feet sit at (128,236) and the body is about 82 units from its centre to its edge. */
export const SVG_FOOT = { x: 128, y: 236 };
export const SVG_R = 82;
/** pivots noted in the SVG */
const TAIL_PIVOT = { x: 72, y: 204 };
/** pixels per SVG unit in the layer images (sharp when zoomed in) */
const RES = 3;

function recolor(art: SpeciesArt, body: string, belly: string): string {
  const src = art.svg;
  if (body === art.body && belly === art.belly) return src;
  const map = art.palette(body, belly);
  return src.replace(/#[0-9a-fA-F]{6}/g, (m) => map[m.toLowerCase()] ?? m);
}

function build(art: SpeciesArt, body: string, belly: string): Sprite {
  const src = recolor(art, body, belly).replace(/<metadata>[\s\S]*?<\/metadata>/, '');
  const doc = new DOMParser().parseFromString(src, 'image/svg+xml');
  const root = doc.documentElement;
  root.setAttribute('width', String(256 * RES)); root.setAttribute('height', String(256 * RES));
  const keep: Record<Layer, (id: string) => boolean> = {
    tail: (id) => id === 'tail',
    hand_back: (id) => id === 'hand_back',
    hand_front: (id) => id === 'hand_front',
    base: (id) => !['tail', 'hand_back', 'hand_front', 'shadow', 'weapon'].includes(id),
  };
  const sprite: Sprite = { imgs: {} as Record<Layer, HTMLImageElement>, ready: false };
  let left = 4;
  for (const layer of Object.keys(keep) as Layer[]) {
    const copy = root.cloneNode(true) as Element;
    for (const g of Array.from(copy.children)) if (g.tagName === 'g' && !keep[layer](g.getAttribute('id') ?? '')) g.remove();
    const img = new Image();
    img.onload = () => { if (--left === 0) sprite.ready = true; };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
    sprite.imgs[layer] = img;
  }
  return sprite;
}

function sprite(look: CharacterLook): Sprite | null {
  const art = ART[look.species];
  if (!art || typeof document === 'undefined' || typeof DOMParser === 'undefined') return null;
  const key = look.species + look.body + look.belly;
  let s = cache.get(key);
  if (!s) { s = build(art, look.body, look.belly); cache.set(key, s); }
  return s.ready ? s : null;
}

/** Start loading the default cat and rat early so the first frame already has them. */
export function preloadSvgCritters(): void {
  sprite({ species: 'felid', body: FELID_BODY, belly: FELID_BELLY, size: 15 });
  sprite({ species: 'burrower', body: RAT_BODY, belly: RAT_BELLY, size: 15 });
  sprite({ species: 'delver', body: MOLE_BODY, belly: MOLE_BELLY, size: 15 });
  sprite({ species: 'stoneborn', body: STONE_BODY, belly: STONE_BELLY, size: 15 });
  sprite({ species: 'corvid', body: CROW_BODY, belly: CROW_BELLY, size: 15 });
  sprite({ species: 'wyrmling', body: DRAGON_BODY, belly: DRAGON_BELLY, size: 15 });
  sprite({ species: 'bogling', body: FROG_BODY, belly: FROG_BELLY, size: 15 });
}

/**
 * Draw one layer with the feet at the origin, scaled so the body radius is `s` (critter units).
 * Returns false while the images are still loading (the caller falls back to the old drawing).
 */
export function drawSvgLayer(g: CanvasRenderingContext2D, layer: Layer, look: CharacterLook, s: number, opts: { bob?: number; tailWag?: number } = {}): boolean {
  const sp = sprite(look);
  if (!sp) return false;
  const k = s / SVG_R;
  g.save();
  g.translate(0, opts.bob ?? 0);
  g.scale(k, k);
  g.translate(-SVG_FOOT.x, -SVG_FOOT.y);
  if (layer === 'tail' && opts.tailWag) { g.translate(TAIL_PIVOT.x, TAIL_PIVOT.y); g.rotate(opts.tailWag); g.translate(-TAIL_PIVOT.x, -TAIL_PIVOT.y); }
  g.drawImage(sp.imgs[layer], 0, 0, 256, 256);
  g.restore();
  return true;
}

/** Is this character drawn from an SVG, and is it loaded? */
export function svgReady(look: CharacterLook): boolean { return !!sprite(look); }
