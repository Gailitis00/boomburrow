/**
 * Draws a character from characterAnim.ts on a canvas. The template SVG is cut into one picture per moving
 * group, each picture is cropped once, and every frame they are drawn with the pose's transforms.
 */
import type { CharacterLook } from '../data/types';
import { PACE } from '../core/pace';
import { getItem } from '../data/items';
import { drawMask, shade } from '../render/critters';
import { drawIcon } from '../render/icons';
import { SVG_R, artReady, composeCharacter, gearDocument, hasSvgGear, hasSvgMask } from '../render/svgCritters';
import { FOOT, PIVOT, poseBones, poseOf } from './characterAnim';
import type { AnimatedCharacter, Bone, Effect, Face, Pose } from './characterAnim';
import { faceMarkup, keepsOwnBrows } from './faces';

const INK = '#2a1a2e';
/** pixels per template unit in the pictures */
const RES = 3;

/** the same picture at full size, half, quarter...: drawing a big one very small makes its lines flicker */
interface Picture { sizes: HTMLCanvasElement[]; x: number; y: number; w: number; h: number }
/** `when` limits a layer to some faces */
interface Layer { bone: Bone; pic?: Picture; when?: (f: Face) => boolean; move?: (time: number) => Moving }
/** a part of a mask that moves by itself: how much of it shows, and how far it has drifted (template units) */
export interface Moving { alpha: number; x: number; y: number }
interface Rig { layers: Layer[]; ready: boolean }

const FACES: Face[] = ['normal', 'blink', 'hurt', 'tired', 'tiredBlink'];
/** the victory and defeat screens' faces: a rig of their own, so a fight does not load them */
const END_FACES: Face[] = ['happy', 'dizzy'];
const rigs = new Map<string, Rig>();

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h);
  return [c, c.getContext('2d')!];
}

/** Turn a 256 x 256 drawing into a picture without its empty edges. Null if nothing is drawn. */
function crop(draw: (g: CanvasRenderingContext2D) => void): Picture | null {
  const S = 128, [, small] = canvas(S, S);
  small.scale(S / 256, S / 256); draw(small);
  const px = small.getImageData(0, 0, S, S).data;
  let x0 = S, y0 = S, x1 = -1, y1 = -1;
  for (let i = 3, n = 0; i < px.length; i += 4, n++) if (px[i]) { const x = n % S, y = (n / S) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return null;
  const x = x0 * 2 - 2, y = y0 * 2 - 2, w = (x1 - x0 + 1) * 2 + 4, h = (y1 - y0 + 1) * 2 + 4;
  const [c, g] = canvas(w * RES, h * RES);
  g.scale(RES, RES); g.translate(-x, -y); draw(g);
  const sizes = [c];
  for (let i = 0; i < 4; i++) {
    const from = sizes[i], [half, hg] = canvas(from.width / 2, from.height / 2);
    hg.imageSmoothingQuality = 'high'; hg.drawImage(from, 0, 0, half.width, half.height); sizes.push(half);
  }
  return { sizes, x, y, w, h };
}

/** Glowing eyes: they breathe between half and full strength. */
export const glowAt = (time: number): Moving => ({ alpha: 0.75 + 0.25 * Math.sin(time * 2.6), x: 0, y: 0 });
/** Ember `i` floats up, swaying, fades out, and starts again. Each one keeps its own time. */
export const emberAt = (i: number, time: number): Moving => {
  const u = (time / (3.2 + (i % 3) * 0.7) + i * 0.37) % 1;
  return { alpha: Math.min(1, u / 0.15, (1 - u) / 0.4), x: Math.sin(u * 5 + i * 2) * 4, y: 12 - u * 40 };
};

const isShield = (id: string) => hasSvgGear(id);

function buildRig(look: CharacterLook, faces: Face[]): Rig | null {
  const doc = composeCharacter(look);
  if (!doc) return null;
  const root = doc.documentElement;
  root.setAttribute('width', String(256 * RES)); root.setAttribute('height', String(256 * RES));
  const rig: Rig = { layers: [], ready: false };
  let waiting = 1;
  const done = () => { if (--waiting === 0) rig.ready = true; };

  const svgLayer = (bone: Bone, svg: Element, when?: Layer['when']) => {
    const layer: Layer = { bone, when }; rig.layers.push(layer); waiting++;
    const img = new Image();
    img.onload = () => { layer.pic = crop((g) => g.drawImage(img, 0, 0, 256, 256)) ?? undefined; done(); };
    img.onerror = done;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  };
  /** the groups named in `ids`, after `edit` has had its way with the copy */
  const groups = (bone: Bone, ids: string[], edit?: (copy: Element) => void, when?: Layer['when']) => {
    const copy = root.cloneNode(true) as Element;
    for (const g of Array.from(copy.children)) if (g.tagName === 'g' && !ids.includes(g.id)) g.remove();
    edit?.(copy); svgLayer(bone, copy, when);
  };
  /** something the game paints itself instead of keeping as an SVG */
  const painted = (bone: Bone, paint: (g: CanvasRenderingContext2D) => void) => {
    const layer: Layer = { bone }; rig.layers.push(layer); waiting++;
    // item pictures load on their own, and the first request starts them
    crop(paint);
    const wait = () => { if (!artReady()) { setTimeout(wait, 40); return; } layer.pic = crop(paint) ?? undefined; done(); };
    wait();
  };

  /** the feet share a group: the near one is left of the middle */
  const oneFoot = (near: boolean) => (copy: Element) => {
    for (const s of Array.from(copy.querySelector('#feet')?.children ?? [])) if ((parseFloat((s.getAttribute('d') ?? 'M0').slice(1)) < FOOT.x) !== near) s.remove();
  };
  const lid = (n: number) => root.querySelectorAll('#brows path')[n]?.getAttribute('fill');
  // a mask that hides the lids brings its own brows, and then these colours come from the body
  const skin = root.querySelector('#body path')?.getAttribute('fill') ?? look.body;
  // very dark fur needs a lighter lid, or the lines of a shut eye disappear in it
  const dark = parseInt(skin.slice(1, 3), 16) * 0.3 + parseInt(skin.slice(3, 5), 16) * 0.59 + parseInt(skin.slice(5, 7), 16) * 0.11 < 88;
  const lids = { near: lid(0) ?? skin, far: lid(1) ?? skin, skin: dark ? shade(skin, 45) : skin, skinFar: dark ? shade(skin, 25) : lid(0) ?? skin };
  const pupils = root.querySelector('#pupils')?.innerHTML ?? '';
  const putFace = (face: Face) => (copy: Element) => {
    const markup = faceMarkup(face, lids, pupils), eyes = copy.querySelector('#eyes');
    if (!markup || !eyes) return;
    const own = keepsOwnBrows(face) ? ['brow_near', 'brow_far', 'flame_brows'] : [];
    for (const e of Array.from(eyes.children)) if (!own.includes(e.id)) e.remove();
    const holder = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`, 'image/svg+xml').documentElement;
    eyes.prepend(...Array.from(holder.childNodes).map((n) => copy.ownerDocument.importNode(n, true)));
  };

  groups('tail', ['tail']);
  groups('handBack', ['hand_back']);
  groups('body', ['ears', 'body', 'costume_back']);
  groups('footNear', ['feet'], oneFoot(true));
  groups('footFar', ['feet'], oneFoot(false));
  for (const f of faces) groups('body', ['eyes'], putFace(f), (now) => now === f);
  groups('body', ['snout']);
  if (root.querySelector('#costume_front')?.childElementCount) {
    // a full mask covers the eyes, so its brows stay whatever the face under it does
    const fixedBrows = !!root.querySelector('#mask_brows[data-fixed]');
    groups('body', ['costume_front'], (copy) => copy.querySelectorAll(fixedBrows ? '#mask_glow, #mask_embers' : '#mask_brows, #mask_glow, #mask_embers').forEach((e) => e.remove()));
    /** one part of the mask on a layer of its own */
    const part = (sel: string) => (copy: Element) => { const one = copy.querySelector(sel)!; copy.querySelector('#costume_front')!.replaceChildren(one); };
    // a mask's own angry brows give way to the worried ones
    if (root.querySelector('#mask_brows') && !fixedBrows) groups('body', ['costume_front'], part('#mask_brows'), keepsOwnBrows);
    if (root.querySelector('#mask_glow')) { groups('body', ['costume_front'], part('#mask_glow')); rig.layers[rig.layers.length - 1].move = glowAt; }
    for (let i = 0; i < (root.querySelector('#mask_embers')?.childElementCount ?? 0); i++) {
      groups('body', ['costume_front'], part(`#mask_embers > :nth-child(${i + 1})`));
      rig.layers[rig.layers.length - 1].move = (time) => emberAt(i, time);
    }
  }
  // masks that are not drawn on the template yet
  if (look.mask && !hasSvgMask(look.mask)) painted('body', (g) => {
    g.save(); g.translate(FOOT.x + SVG_R * 0.12, FOOT.y); drawMask(g, look.mask!, SVG_R, -SVG_R); g.restore();
  });
  const item = look.artifact ? getItem(look.artifact) : undefined;
  if (item && !isShield(item.id)) painted('weapon', (g) => {
    const size = SVG_R * 1.2;
    g.save(); g.translate(PIVOT.handFront.x - size / 2, PIVOT.handFront.y - SVG_R * 0.85); drawIcon(g, item.icon, item.color, size); g.restore();
  });
  groups('handFront', ['hand_front']);
  if (item && isShield(item.id)) {
    const gear = gearDocument(item.id).documentElement;
    gear.setAttribute('width', String(256 * RES)); gear.setAttribute('height', String(256 * RES));
    svgLayer('weapon', gear);
  }
  done();
  return rig;
}

function rigOf(look: CharacterLook, face: Face = 'normal'): Rig | null {
  const faces = END_FACES.includes(face) ? END_FACES : FACES;
  const key = [look.species, look.body, look.belly, look.mask, look.artifact, faces[0]].join('|');
  let r = rigs.get(key);
  if (!r) { const made = buildRig(look, faces); if (!made) return null; rigs.set(key, r = made); }
  return r;
}
/** Is this look loaded? Asking also starts loading it. */
export const rigReady = (look: CharacterLook, face?: Face): boolean => !!rigOf(look, face)?.ready;

// ---------------------------------------------------------------- drawing

/** canvas units at the feet, y down, x forward -> template units */
function toTemplate(g: CanvasRenderingContext2D, c: AnimatedCharacter): void {
  g.translate(c.x, c.y); g.scale(c.scale * c.facing, c.scale); g.translate(-FOOT.x, -FOOT.y);
}

export function drawCharacterShadow(g: CanvasRenderingContext2D, c: AnimatedCharacter, pose: Pose = poseOf(c)): void {
  const small = 1 - Math.min(0.5, -pose.y / 220);
  g.save(); toTemplate(g, c);
  g.globalAlpha = 0.28 * small; g.fillStyle = '#3a2350';
  g.beginPath(); g.ellipse(FOOT.x + pose.x, 237, 92 * small * Math.sqrt(pose.sx), 10 * small, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}

/**
 * Draw this look in this pose, on a canvas set to template units. False while the pictures are loading.
 * `handsBusy`: a weapon drawn by the game is in the front hand, so that hand and its item are left out.
 * `worn`: draws extra things that sit on the body, under the front hand (a boss's coat or feathers).
 * `held`: draws something in the front hand instead of the item, on template units that move with the hand.
 */
export function drawLook(g: CanvasRenderingContext2D, look: CharacterLook, pose: Pose, handsBusy = false, worn?: () => void, held?: () => void): boolean {
  const rig = rigOf(look, pose.face);
  if (!rig?.ready) return false;
  drawLayers(g, rig, pose, handsBusy, worn, held);
  return true;
}

function drawLayers(g: CanvasRenderingContext2D, rig: Rig, pose: Pose, handsBusy = false, worn?: () => void, held?: () => void): void {
  const m = g.getTransform(), size = Math.max(0, Math.floor(Math.log2(RES / Math.hypot(m.a, m.b))));
  const bones = poseBones(pose);
  let sweat = pose.sweat >= 0;
  for (const l of rig.layers) {
    // the drop runs over the face and the mask, but behind the front hand and what it holds
    const hand = l.bone === 'weapon' || l.bone === 'handFront';
    if (worn && hand) { g.save(); g.transform(...bones.body); worn(); g.restore(); worn = undefined; }
    if (sweat && hand) { sweat = false; drawSweat(g, pose); }
    if (hand && handsBusy) continue;
    if (l.bone === 'weapon' && (pose.bareHands || held)) continue;
    if (l.bone === 'handFront' && held) { g.save(); g.transform(...bones.weapon); held(); g.restore(); }
    if (!l.pic || (l.when && !l.when(pose.face))) continue;
    g.save(); g.transform(...bones[l.bone]);
    if (l.move) { const m = l.move(pose.time); g.globalAlpha *= m.alpha; g.translate(m.x, m.y); }
    g.drawImage(l.pic.sizes[Math.min(size, l.pic.sizes.length - 1)], l.pic.x, l.pic.y, l.pic.w, l.pic.h);
    g.restore();
  }
}

/** room around the 256 x 256 drawing for stretched, swung and spun parts */
const PAD = 70;
let sheet: [HTMLCanvasElement, CanvasRenderingContext2D] | undefined;

/** Returns false while the pictures are loading. */
export function drawAnimatedCharacter(g: CanvasRenderingContext2D, c: AnimatedCharacter, pose: Pose = poseOf(c)): boolean {
  const rig = rigOf(c.look);
  if (!rig?.ready) return false;
  g.save(); toTemplate(g, c);
  if (pose.red <= 0 && pose.flash <= 0) drawLayers(g, rig, pose);
  else {
    // tinted: draw it whole on its own sheet first, so the colour lands on the character only
    const m = g.getTransform(), k = Math.hypot(m.a, m.b), side = Math.ceil((256 + PAD * 2) * k);
    sheet ??= canvas(side, side);
    const [sc, sg] = sheet;
    if (sc.width < side) { sc.width = side; sc.height = side; }
    sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(0, 0, sc.width, sc.height);
    // the sheet follows the character's own movement, so a high jump never leaves it
    sg.setTransform(k, 0, 0, k, (PAD - pose.x) * k, (PAD - pose.y) * k);
    drawLayers(sg, rig, pose);
    sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'source-atop';
    if (pose.red > 0) { sg.fillStyle = `rgba(255,42,36,${pose.red})`; sg.fillRect(0, 0, side, side); }
    if (pose.flash > 0) { sg.fillStyle = `rgba(255,255,255,${pose.flash})`; sg.fillRect(0, 0, side, side); }
    sg.globalCompositeOperation = 'source-over';
    g.drawImage(sc, 0, 0, side, side, pose.x - PAD, pose.y - PAD, side / k, side / k);
  }
  g.restore();
  return true;
}

/** Swells on the brow, runs down the side of the head, then drops. */
function drawSweat(g: CanvasRenderingContext2D, pose: Pose): void {
  const u = pose.sweat, grow = Math.min(1, u / 0.25), fall = Math.max(0, (u - 0.3) / 0.7);
  g.save(); g.transform(...poseBones(pose).body);
  g.translate(66 - fall * 14, 96 + fall * fall * 92); g.rotate(0.18 * (1 - fall));
  const s = grow * (2 - grow);
  g.scale(s, s); g.globalAlpha *= u > 0.85 ? (1 - u) / 0.15 : 1;
  g.beginPath(); g.moveTo(0, -17); g.bezierCurveTo(5, -7, 11, -1, 11, 6); g.bezierCurveTo(11, 13, 6, 17, 0, 17); g.bezierCurveTo(-6, 17, -11, 13, -11, 6); g.bezierCurveTo(-11, -1, -5, -7, 0, -17); g.closePath();
  g.fillStyle = '#7cc8f2'; g.fill(); g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.moveTo(-4.5, 4); g.quadraticCurveTo(-5, 8, -2, 10.5); g.lineCap = 'round'; g.lineWidth = 3.5; g.strokeStyle = '#fff'; g.stroke();
  g.restore();
}

/** Dust and damage numbers. They stay where they were made, and numbers are never mirrored. */
export function drawCharacterEffects(g: CanvasRenderingContext2D, c: AnimatedCharacter): void {
  for (const e of c.effects) {
    g.save(); g.translate(e.x, e.y); g.scale(c.scale, c.scale);
    g.lineJoin = 'round'; g.strokeStyle = INK;
    if (e.kind === 'dust') drawDust(g, e); else drawDamageNumber(g, e.text, e.age, e.life, 46);
    g.restore();
  }
}

const popOut = (u: number) => (u < 0.25 ? 1 - (1 - u / 0.25) ** 2 : 1 - ((u - 0.25) / 0.75) ** 2);

function drawDust(g: CanvasRenderingContext2D, e: Extract<Effect, { kind: 'dust' }>): void {
  const r = e.size * popOut(e.age / e.life);
  if (r < 0.5) return;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2);
  g.fillStyle = '#f4e8d4'; g.lineWidth = 4; g.stroke(); g.fill();
  g.beginPath(); g.arc(r * 0.12, r * 0.12, r * 0.82, 0.1, Math.PI * 0.75); g.strokeStyle = '#d2bda6'; g.lineWidth = r * 0.3; g.stroke();
}

/** A damage number at the origin, `px` high. */
export function drawDamageNumber(g: CanvasRenderingContext2D, text: string, age: number, life: number, px: number, color = '#ff5a48'): void {
  if (age >= life) return;
  // jumps up, bounces once, then stands still to be read. All of the movement fits in PACE.numbers.damage
  const t = Math.min(1, age / PACE.numbers.damage), up = t < 0.4 ? 1 - (1 - t / 0.4) ** 2 : 1 - Math.sin(((t - 0.4) / 0.6) * Math.PI) * 0.22;
  const size = t < 0.25 ? 0.4 + 0.95 * (t / 0.25) : 1 + 0.35 * (1 - (t - 0.25) / 0.75) ** 3;
  g.globalAlpha = Math.min(1, (life - age) / 0.12);
  g.translate(0, (-up - t * 0.15) * px); g.scale(size, size);
  g.font = `${px}px "Lilita One", "Arial Rounded MT Bold", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = px * 0.24; g.strokeText(text, 0, 0);
  g.fillStyle = color; g.fillText(text, 0, 0);
}
