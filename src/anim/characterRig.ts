/**
 * Draws a character from characterAnim.ts on a canvas. The template SVG is cut into one picture per moving
 * group, each picture is cropped once, and every frame they are drawn with the pose's transforms.
 */
import type { CharacterLook } from '../data/types';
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

interface Picture { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number }
/** `when` limits a layer to some faces */
interface Layer { bone: Bone; pic?: Picture; when?: (f: Face) => boolean }
interface Rig { layers: Layer[]; ready: boolean }

const FACES: Face[] = ['normal', 'blink', 'hurt', 'tired', 'tiredBlink'];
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
  return { canvas: c, x, y, w, h };
}

const isShield = (id: string) => hasSvgGear(id);

function buildRig(look: CharacterLook): Rig | null {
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
  for (const f of FACES) groups('body', ['eyes'], putFace(f), (now) => now === f);
  groups('body', ['snout']);
  if (root.querySelector('#costume_front')?.childElementCount) {
    groups('body', ['costume_front'], (copy) => copy.querySelector('#mask_brows')?.remove());
    // a mask's own angry brows give way to the worried ones
    if (root.querySelector('#mask_brows')) groups('body', ['costume_front'], (copy) => {
      const front = copy.querySelector('#costume_front')!, brows = front.querySelector('#mask_brows')!;
      front.replaceChildren(brows);
    }, keepsOwnBrows);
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

function rigOf(look: CharacterLook): Rig | null {
  const key = [look.species, look.body, look.belly, look.mask, look.artifact].join('|');
  let r = rigs.get(key);
  if (!r) { const made = buildRig(look); if (!made) return null; rigs.set(key, r = made); }
  return r;
}
/** Is this look loaded? Asking also starts loading it. */
export const rigReady = (look: CharacterLook): boolean => !!rigOf(look)?.ready;

// ---------------------------------------------------------------- drawing

/** canvas units at the feet, y down, x forward -> template units */
function toTemplate(g: CanvasRenderingContext2D, c: AnimatedCharacter): void {
  g.translate(c.x, c.y); g.scale(c.scale * c.facing, c.scale); g.translate(-FOOT.x, -FOOT.y);
}

export function drawCharacterShadow(g: CanvasRenderingContext2D, c: AnimatedCharacter, pose: Pose = poseOf(c)): void {
  const small = 1 - Math.min(0.5, -pose.y / 220);
  g.save(); toTemplate(g, c);
  g.globalAlpha = 0.28 * small * pose.alpha; g.fillStyle = '#3a2350';
  g.beginPath(); g.ellipse(FOOT.x + pose.x, 237, 92 * small * Math.sqrt(pose.sx), 10 * small, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}

function drawLayers(g: CanvasRenderingContext2D, rig: Rig, pose: Pose): void {
  const bones = poseBones(pose);
  let sweat = pose.sweat >= 0;
  for (const l of rig.layers) {
    // the drop runs over the face and the mask, but behind the front hand and what it holds
    if (sweat && (l.bone === 'weapon' || l.bone === 'handFront')) { sweat = false; drawSweat(g, pose); }
    if (!l.pic || (l.when && !l.when(pose.face))) continue;
    g.save(); g.transform(...bones[l.bone]);
    g.drawImage(l.pic.canvas, l.pic.x, l.pic.y, l.pic.w, l.pic.h);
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
  if (pose.white <= 0 && pose.red <= 0 && pose.alpha >= 1) drawLayers(g, rig, pose);
  else {
    // tinted or see-through: draw it whole on its own sheet first, so overlapping parts don't show through each other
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
    if (pose.white > 0) { sg.fillStyle = `rgba(255,255,255,${pose.white})`; sg.fillRect(0, 0, side, side); }
    sg.globalCompositeOperation = 'source-over';
    g.globalAlpha *= pose.alpha;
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

/**
 * Dust, stars and damage numbers. They stay where they were made, and numbers are never mirrored.
 * Call it with 'behind' before drawing the character (stars burst out from behind it) and with 'front' after.
 */
export function drawCharacterEffects(g: CanvasRenderingContext2D, c: AnimatedCharacter, where: 'behind' | 'front'): void {
  for (const e of c.effects) {
    if ((e.kind === 'star') !== (where === 'behind')) continue;
    g.save(); g.translate(e.x, e.y); g.scale(c.scale, c.scale);
    g.lineJoin = 'round'; g.strokeStyle = INK;
    if (e.kind === 'dust') drawDust(g, e); else if (e.kind === 'star') drawStar(g, e); else drawNumber(g, e);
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

function drawStar(g: CanvasRenderingContext2D, e: Extract<Effect, { kind: 'star' }>): void {
  const r = e.size * popOut(e.age / e.life) * 1.15;
  if (r < 0.5) return;
  g.rotate(e.age * 5 * Math.sign(e.vx || 1));
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.52 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  g.closePath(); g.lineWidth = 7; g.stroke(); g.fillStyle = '#ffd23e'; g.fill();
}

function drawNumber(g: CanvasRenderingContext2D, e: Extract<Effect, { kind: 'number' }>): void {
  // jumps up, bounces once, drifts and fades
  const t = e.age, up = t < 0.22 ? 1 - (1 - t / 0.22) ** 2 : 1 - Math.abs(Math.sin((t - 0.22) * 9)) * 0.28 * Math.exp(-(t - 0.22) * 5);
  const size = t < 0.12 ? 0.4 + 0.85 * (t / 0.12) : 1 + 0.25 * Math.exp(-(t - 0.12) * 12);
  g.globalAlpha = Math.min(1, (e.life - t) / 0.35);
  g.translate(0, -up * 46 - t * 10); g.scale(size, size);
  g.font = '46px "Lilita One", "Arial Rounded MT Bold", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 11; g.strokeText(e.text, 0, 0);
  g.fillStyle = '#ff5a48'; g.fillText(e.text, 0, 0);
}
