/** The animation test page (anim-test.html): the characters side by side, and a button for every animation. */
import './testPage.css';
import { ITEMS } from '../data/items';
import type { CharacterLook } from '../data/types';
import * as art from '../render/svgCritters';
import { LOW_HP, createCharacter, playBackflip, playDamage, playIdle, playJump, playWalk, setLowHp, updateCharacter, walkSpeed } from './characterAnim';
import type { AnimatedCharacter } from './characterAnim';
import { drawAnimatedCharacter, drawCharacterEffects, drawCharacterShadow } from './characterRig';

const INK = '#2a1a2e';
const CAST: { name: string; species: CharacterLook['species']; body: string; belly: string }[] = [
  { name: 'Cat', species: 'felid', body: art.FELID_BODY, belly: art.FELID_BELLY },
  { name: 'Rat', species: 'burrower', body: art.RAT_BODY, belly: art.RAT_BELLY },
  { name: 'Frog', species: 'bogling', body: art.FROG_BODY, belly: art.FROG_BELLY },
  { name: 'Mole', species: 'delver', body: art.MOLE_BODY, belly: art.MOLE_BELLY },
  { name: 'Stone', species: 'stoneborn', body: art.STONE_BODY, belly: art.STONE_BELLY },
  { name: 'Crow', species: 'corvid', body: art.CROW_BODY, belly: art.CROW_BELLY },
  { name: 'Dragon', species: 'wyrmling', body: art.DRAGON_BODY, belly: art.DRAGON_BELLY },
];
const FULL_HP = 100;

interface Actor { name: string; char: AnimatedCharacter; hp: number; home: number; goingHome: boolean }
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $<HTMLCanvasElement>('stage'), g = stage.getContext('2d')!;
const mask = $<HTMLSelectElement>('mask'), item = $<HTMLSelectElement>('item'), speed = $<HTMLSelectElement>('speed');

let count = 3, facing: 1 | -1 = 1, walking = false, low = false, ground = 0;
let W = 0, H = 0, rows = 1;
const actors: Actor[] = CAST.map((k, i) => ({
  name: k.name, hp: FULL_HP, home: 0, goingHome: false,
  char: createCharacter({ species: k.species, body: k.body, belly: k.belly, size: 82 }, { x: 0, y: 0, scale: 1, seed: i * 40 + 3 }),
}));
const shown = () => actors.slice(0, count);

// ---------------------------------------------------------------- stage

function layout(): void {
  const dpr = Math.min(3, window.devicePixelRatio || 1), box = stage.getBoundingClientRect();
  W = box.width; H = box.height;
  stage.width = Math.round(W * dpr); stage.height = Math.round(H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cast = shown();
  rows = count > 3 && W < 900 ? 2 : 1;
  const perRow = Math.ceil(cast.length / rows), rowH = H / rows;
  // room above each character for a backflip, and beside it for the step back
  const scale = Math.min(W / perRow / 345, rowH / 400, 1.5);
  cast.forEach((a, i) => {
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, cast.length - row * perRow), lane = W / inRow;
    a.home = lane * (i % perRow + 0.5) + 22 * scale * facing; a.goingHome = false;
    Object.assign(a.char, { x: a.home, y: rowH * (row + 1) - Math.min(70, rowH * 0.17), scale, effects: [] });
  });
}

function drawScene(): void {
  g.fillStyle = '#9bdcf5'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c4ecf9'; g.beginPath(); g.ellipse(W * 0.5, H * 1.05, W * 0.75, H * 0.75, 0, 0, Math.PI * 2); g.fill();
  for (let r = 0; r < rows; r++) {
    const y = (H / rows) * (r + 1) - Math.min(70, (H / rows) * 0.17), bottom = (H / rows) * (r + 1);
    const top = y - Math.min(16, H * 0.03);
    g.fillStyle = '#7cc142'; g.fillRect(-9, top, W + 18, bottom - top);
    g.fillStyle = '#4f9a48'; g.fillRect(-9, y + (bottom - y) * 0.45, W + 18, (bottom - y) * 0.55);
    g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(-9, top); g.lineTo(W + 9, top); g.stroke();
    // tufts slide past while the characters walk
    const gap = 150, shift = ((-ground % gap) + gap) % gap;
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#2f6f45';
    for (let x = shift - gap; x < W + gap; x += gap) { const ty = y + (bottom - y) * 0.3; g.beginPath(); g.moveTo(x - 9, ty - 7); g.lineTo(x - 4, ty); g.lineTo(x, ty - 12); g.lineTo(x + 4, ty); g.lineTo(x + 10, ty - 7); g.stroke(); }
  }
}

function drawLabel(a: Actor): void {
  const { y, scale } = a.char, w = 120 * scale, h = Math.max(8, 13 * scale), below = y + 20 * scale;
  g.fillStyle = INK; g.beginPath(); g.roundRect(a.home - w / 2 - 3, below - 3, w + 6, h + 6, 6); g.fill();
  g.fillStyle = a.hp / FULL_HP < LOW_HP ? '#ff5a48' : '#c9f27a';
  g.fillRect(a.home - w / 2, below, w * (a.hp / FULL_HP), h);
}

function draw(): void {
  drawScene();
  for (const a of shown()) drawCharacterShadow(g, a.char);
  for (const a of shown()) drawLabel(a);
  for (const a of shown()) drawCharacterEffects(g, a.char, 'behind');
  for (const a of shown()) drawAnimatedCharacter(g, a.char);
  for (const a of shown()) drawCharacterEffects(g, a.char, 'front');
}

function step(dt: number): void {
  if (walking) ground += walkSpeed(shown()[0].char) * shown()[0].char.scale * facing * dt;
  for (const a of shown()) {
    const c = a.char;
    // after a backflip, walk back to the starting place
    const off = a.home - c.x;
    if (!c.action && !c.hit && Math.abs(off) > 0.5) {
      const move = walkSpeed(c) * c.scale * dt * c.walkMix;
      playWalk(c); a.goingHome = true; c.x += Math.sign(off) * Math.min(Math.abs(off), move);
    } else if (a.goingHome && !c.action) { a.goingHome = false; if (!walking) playIdle(c); }
    if (walking) for (const e of c.effects) if (e.kind === 'dust') e.x -= walkSpeed(c) * c.scale * facing * dt;
    updateCharacter(c, dt);
  }
}

// ---------------------------------------------------------------- buttons

const each = (f: (a: Actor) => void) => shown().forEach(f);
function setHp(a: Actor, hp: number): void { a.hp = hp; setLowHp(a.char, hp / FULL_HP < LOW_HP); }
const MOVES: Record<string, () => void> = {
  Idle: () => { walking = false; each((a) => playIdle(a.char)); },
  Walk: () => { walking = true; each((a) => playWalk(a.char)); },
  Jump: () => each((a) => playJump(a.char)),
  Backflip: () => each((a) => { if (Math.abs(a.home - a.char.x) < 30 * a.char.scale) playBackflip(a.char); }),
  'Take damage': () => { each((a) => { const n = 12 + Math.round(Math.random() * 14); playDamage(a.char, n); setHp(a, Math.max(5, a.hp - n)); }); low = shown().every((a) => a.char.lowHp); },
  'Low HP': () => { low = !low; each((a) => setHp(a, low ? 20 : FULL_HP)); },
};
const buttons = Object.entries(MOVES).map(([name, run]) => {
  const b = document.createElement('button'); b.textContent = name; b.id = 'do-' + name.toLowerCase().replace(' ', '-');
  b.onclick = () => { run(); showState(); };
  return b;
});
$('moves').append(...buttons);
function showState(): void {
  const on: Record<string, boolean> = { Idle: !walking, Walk: walking, 'Low HP': low };
  for (const b of buttons) if (b.textContent! in on) b.setAttribute('aria-pressed', String(on[b.textContent!]));
}

const byCategory = (cat: string) => ITEMS.filter((i) => i.category === cat);
mask.append(new Option('None', ''), new Option('Mixed', 'mixed'), ...byCategory('mask').sort((a, b) => +art.hasSvgMask(b.id) - +art.hasSvgMask(a.id)).map((i) => new Option(i.name, i.id)));
item.append(new Option('None', ''), ...byCategory('artifact').map((i) => new Option(i.name, i.id)));
const MIXED = ['mask_skarn', 'gas_mask', 'panama', 'mask_fizzwick', 'mask_moss', 'mask_nyx', 'mask_grind'];
function dress(): void {
  actors.forEach((a, i) => { a.char.look = { ...a.char.look, mask: (mask.value === 'mixed' ? MIXED[i] : mask.value) || undefined, artifact: item.value || undefined }; });
}
mask.onchange = item.onchange = dress;
$('turn').onclick = () => { facing = facing === 1 ? -1 : 1; for (const a of actors) a.char.facing = facing; $('turn').setAttribute('aria-pressed', String(facing === -1)); layout(); };
$('everyone').onclick = () => {
  count = count === 3 ? CAST.length : 3; $('everyone').setAttribute('aria-pressed', String(count > 3));
  each((a) => { if (walking) playWalk(a.char); else playIdle(a.char); setHp(a, low ? 20 : a.hp / FULL_HP < LOW_HP ? FULL_HP : a.hp); });
  layout();
};

new ResizeObserver(layout).observe(stage);
layout(); showState();
void document.fonts.load('40px "Lilita One"');

let last = performance.now(), held = false;
function frame(now: number): void {
  if (!held) { step(Math.min(0.05, (now - last) / 1000) * Number(speed.value)); draw(); }
  last = now; requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
/** for scripts/anim-check.mjs: stop the clock and step it by hand */
Object.assign(window, { animTest: { hold: () => { held = true; }, step, draw, actors, dress } });
