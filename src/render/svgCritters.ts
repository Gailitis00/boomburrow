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
import samuraiSvg from '../assets/mask-samurai.svg?raw';
import panamaSvg from '../assets/mask-panama.svg?raw';
import surgeonSvg from '../assets/mask-surgeon.svg?raw';
import scientistSvg from '../assets/mask-scientist.svg?raw';
import shamanSvg from '../assets/mask-shaman.svg?raw';
import robotSvg from '../assets/mask-robot.svg?raw';
import gasSvg from '../assets/mask-gas.svg?raw';
import umbralSvg from '../assets/mask-umbral.svg?raw';
import plagueSvg from '../assets/mask-plague.svg?raw';
import steelShieldSvg from '../assets/steel-shield.svg?raw';
import titanShieldSvg from '../assets/titan-shield.svg?raw';
import fangSvg from '../assets/artifacts/vampire_fang.svg?raw';
import featherSvg from '../assets/artifacts/wind_feather.svg?raw';
import thornSvg from '../assets/artifacts/thorn_idol.svg?raw';
import eyeSvg from '../assets/artifacts/shadow_eye.svg?raw';
import bloodSvg from '../assets/artifacts/blood_idol.svg?raw';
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

/**
 * Masks drawn on the same template (by item id). Their costume_back and costume_front groups go into the
 * wearer's groups of the same name, and the wearer's groups listed in data-hides are left out.
 */
const SVG_MASKS: Record<string, string> = { mask_skarn: samuraiSvg, panama: panamaSvg, medic_cap: surgeonSvg, mask_fizzwick: scientistSvg, mask_moss: shamanSvg, mask_grind: robotSvg, gas_mask: gasSvg, mask_nyx: umbralSvg, plague_visage: plagueSvg };
export const hasSvgMask = (id?: string): boolean => !!id && id in SVG_MASKS;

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
/** room around the 256 x 256 grid in every picture, for parts that reach past it (a long beak) */
export const MARGIN = 32;
const SHEET = 256 + MARGIN * 2;
/** Set an SVG up to be drawn `res` pixels per unit, margin included. Draw it with drawSheet. */
export function sizeSheet(root: Element, res: number): void {
  root.setAttribute('viewBox', `${-MARGIN} ${-MARGIN} ${SHEET} ${SHEET}`);
  root.setAttribute('width', String(SHEET * res)); root.setAttribute('height', String(SHEET * res));
}
/** Draw a picture made with sizeSheet, on template units. */
export const drawSheet = (g: CanvasRenderingContext2D, img: CanvasImageSource): void => g.drawImage(img, -MARGIN, -MARGIN, SHEET, SHEET);

function recolor(art: SpeciesArt, body: string, belly: string): string {
  const src = art.svg;
  if (body === art.body && belly === art.belly) return src;
  const map = art.palette(body, belly);
  return src.replace(/#[0-9a-fA-F]{6}/g, (m) => map[m.toLowerCase()] ?? m);
}

const stripMeta = (src: string) => src.replace(/<metadata>[\s\S]*?<\/metadata>/, '');

/** Put a template mask into a character's SVG: its defs, its costume groups, and hide what it covers. */
function wearMask(doc: Document, maskSrc: string): void {
  const m = new DOMParser().parseFromString(stripMeta(maskSrc), 'image/svg+xml');
  const root = doc.documentElement;
  let defs = root.querySelector('defs');
  if (!defs) { defs = doc.createElementNS('http://www.w3.org/2000/svg', 'defs'); root.prepend(defs); }
  for (const d of Array.from(m.querySelectorAll('defs > *'))) defs.append(doc.importNode(d, true));
  for (const slot of ['costume_back', 'costume_front']) {
    const to = root.querySelector(`#${slot}`), from = m.querySelector(`#${slot}`);
    if (to && from) for (const n of Array.from(from.childNodes)) to.append(doc.importNode(n, true));
  }
  // light around a mask shines from behind the body
  const aura = m.querySelector('#costume_aura');
  if (aura) root.querySelector('#body')?.prepend(doc.importNode(aura, true));
  for (const id of (m.documentElement.getAttribute('data-hides') ?? '').split(/\s+/).filter(Boolean)) root.querySelector(`#${id}`)?.remove();
}

function compose(art: SpeciesArt, body: string, belly: string, mask?: string): Document {
  const src = stripMeta(recolor(art, body, belly));
  const doc = new DOMParser().parseFromString(src, 'image/svg+xml');
  if (mask && SVG_MASKS[mask]) wearMask(doc, SVG_MASKS[mask]);
  return doc;
}
/** The whole character in this look's colours, wearing its mask if that is a template mask. Null for species without an SVG. */
export function composeCharacter(look: CharacterLook): Document | null {
  const art = ART[look.species];
  return art ? compose(art, look.body, look.belly, look.mask) : null;
}
/** A held template item (a shield), on the character's own 256 x 256 grid. */
export const gearDocument = (id: string): Document => new DOMParser().parseFromString(stripMeta(SVG_GEAR[id]), 'image/svg+xml');

function build(art: SpeciesArt, body: string, belly: string, mask?: string): Sprite {
  const doc = compose(art, body, belly, mask);
  const root = doc.documentElement;
  sizeSheet(root, RES);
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
  const mask = hasSvgMask(look.mask) ? look.mask : undefined;
  const key = look.species + look.body + look.belly + (mask ?? '');
  let s = cache.get(key);
  if (!s) { s = build(art, look.body, look.belly, mask); cache.set(key, s); }
  return s.ready ? s : null;
}

/** Start loading the default cat and rat early so the first frame already has them. */
export function preloadSvgCritters(): void {
  for (const id of Object.keys(SVG_MASKS)) drawSvgMaskAlone(document.createElement('canvas').getContext('2d')!, id, 15, 0);
  for (const id of Object.keys(SVG_GEAR)) drawSvgGear(document.createElement('canvas').getContext('2d')!, id, 15, 0);
  for (const id of Object.keys(SVG_ARTIFACTS)) standalone('art:' + id, SVG_ARTIFACTS[id]);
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
  drawSheet(g, sp.imgs[layer]);
  g.restore();
  return true;
}

/** Is this character drawn from an SVG, and is it loaded? */
export function svgReady(look: CharacterLook): boolean { return !!sprite(look); }
/** Species drawn from template SVGs: their old hand-drawn bodies are never shown. */
export const isSvgSpecies = (sp: CharacterLook['species']) => !!ART[sp];
/** Body and held template gear are both loaded, so a still picture of this look is final. */
export function lookReady(look: CharacterLook): boolean {
  if (!isSvgSpecies(look.species)) return true;
  if (!svgReady(look)) return false;
  if (look.artifact && hasSvgGear(look.artifact)) return gearReady(look.artifact);
  if (look.artifact && look.artifact in SVG_ARTIFACTS) return standalone('art:' + look.artifact, SVG_ARTIFACTS[look.artifact]).ready;
  return true;
}
function gearReady(id: string): boolean {
  if (typeof document === 'undefined') return true;
  return standalone('gear:' + id, SVG_GEAR[id]).ready;
}

/** A template mask on its own (item icons, and characters not drawn from an SVG), feet at `footY`. */
const maskCache = new Map<string, { img: HTMLImageElement; ready: boolean }>();

/** Held gear drawn from template SVGs (weapon slot, pivot at the front paw), keyed by item id. */
const SVG_GEAR: Record<string, string> = { heavy_core: steelShieldSvg, titan_core: titanShieldSvg };
export const hasSvgGear = (id: string) => id in SVG_GEAR;

/** Artifacts small enough to sit in a paw, keyed by item id: one picture for the shelf, the shop and the hand. */
const SVG_ARTIFACTS: Record<string, string> = { vampire_fang: fangSvg, wind_feather: featherSvg, thorn_idol: thornSvg, shadow_eye: eyeSvg, blood_idol: bloodSvg };

/** Draw an artifact picture into an S x S box. Returns false if there is none, or while it is loading. */
export function drawSvgArtifact(g: CanvasRenderingContext2D, id: string, S: number): boolean {
  if (!(id in SVG_ARTIFACTS) || typeof document === 'undefined') return false;
  const m = standalone('art:' + id, SVG_ARTIFACTS[id]);
  if (m.ready) g.drawImage(m.img, 0, 0, S, S);
  return m.ready;
}

/** Have all masks and artifacts that were asked for finished loading? */
export const artReady = (): boolean => [...maskCache.values()].every((m) => m.ready);

/** `wide`: with the margin, drawn with drawSheet */
function standalone(id: string, src: string, wide = false) {
  let m = maskCache.get(id);
  if (!m) {
    const doc = new DOMParser().parseFromString(stripMeta(src), 'image/svg+xml');
    if (wide) sizeSheet(doc.documentElement, RES);
    else { doc.documentElement.setAttribute('width', String(256 * RES)); doc.documentElement.setAttribute('height', String(256 * RES)); }
    const entry = { img: new Image(), ready: false };
    entry.img.onload = () => { entry.ready = true; };
    entry.img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(doc));
    maskCache.set(id, entry); m = entry;
  }
  return m;
}

/** Draw a gear SVG at the wearer's scale with the feet at (0, footY). */
export function drawSvgGear(g: CanvasRenderingContext2D, id: string, s: number, footY: number): boolean {
  if (!hasSvgGear(id) || typeof document === 'undefined') return false;
  const m = standalone('gear:' + id, SVG_GEAR[id]);
  if (!m.ready) return false;
  const k = s / SVG_R;
  g.save(); g.translate(0, footY); g.scale(k, k); g.translate(-SVG_FOOT.x, -SVG_FOOT.y);
  g.drawImage(m.img, 0, 0, 256, 256);
  g.restore();
  return true;
}

/** Draw the viewBox rectangle (x, y, w, h) of a gear SVG into an S x S icon box. */
export function drawSvgGearIcon(g: CanvasRenderingContext2D, id: string, box: [number, number, number, number], S: number): boolean {
  if (!hasSvgGear(id) || typeof document === 'undefined') return false;
  const m = standalone('gear:' + id, SVG_GEAR[id]);
  if (!m.ready) return false;
  const [x, y, w, h] = box, side = Math.max(w, h), pad = side * 0.04;
  const k = S / (side + pad * 2);
  g.save(); g.scale(k, k); g.translate(pad - x + (side - w) / 2, pad - y + (side - h) / 2);
  g.drawImage(m.img, 0, 0, 256, 256);
  g.restore();
  return true;
}

export function drawSvgMaskAlone(g: CanvasRenderingContext2D, id: string, s: number, footY: number): boolean {
  if (!hasSvgMask(id) || typeof document === 'undefined') return false;
  const m = standalone(id, SVG_MASKS[id], true);
  if (!m.ready) return false;
  const k = s / SVG_R;
  g.save(); g.translate(0, footY); g.scale(k, k); g.translate(-SVG_FOOT.x, -SVG_FOOT.y);
  drawSheet(g, m.img);
  g.restore();
  return true;
}
