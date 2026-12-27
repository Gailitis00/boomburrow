/** The panels of the practice levels: sliders for the numbers of the grappling hook, the oil barrel, the meteor shower and the backflip, and the wind for the chest weapons. */
import { ROPE, ROPE_DEFAULTS, resetRope, type RopeSettings } from '../physics/ropeSettings';
import { BARREL, BARREL_DEFAULTS, resetBarrel, type BarrelSettings } from '../physics/barrelSettings';
import { JUMP, JUMP_DEFAULTS, resetJump, type JumpSettings } from '../physics/jumpSettings';
import { BACKFLIP_SPOTS } from '../terrain/backflipLevel';
import { METEOR, METEOR_DEFAULTS, resetMeteor, type MeteorSettings } from '../physics/meteorSettings';
import type { Battle } from '../game/battle';
import { h, toast } from './dom';

/** key, label, min, max, step, how the value is shown */
type Slider<K> = [K, string, number, number, number, (v: number) => string];
type Num = Exclude<keyof RopeSettings, 'attackWhileHanging'>;
const SLIDERS: Slider<Num>[] = [
  ['maxLength', 'Rope length', 0.15, 0.7, 0.01, (v) => `${Math.round(v * 100)}% of map`],
  ['swingForce', 'Swing force', 200, 1400, 20, String],
  ['reelSpeed', 'Climb speed', 100, 600, 10, String],
  ['hooksPerTurn', 'Hooks per turn', 1, 20, 1, String],
  ['bounce', 'Wall bounce', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['aimAssist', 'Aim assist', 0, 30, 1, (v) => `${v} px`],
  ['maxSpeed', 'Top speed', 500, 1800, 50, String],
  ['noFallDamageTime', 'Safe fall time', 0, 5, 0.25, (v) => `${v} s`],
];

const px = (v: number) => `${v} px`;
const BARREL_SLIDERS: Slider<keyof BarrelSettings>[] = [
  ['damage', 'Damage', 5, 150, 5, String],
  ['radius', 'Blast radius', 30, 200, 5, px],
  ['crater', 'Crater', 0, 100, 5, px],
  ['knockback', 'Knockback', 0, 900, 20, String],
  ['burnDamage', 'Burn damage', 0, 50, 1, (v) => `${v} a turn`],
  ['burnTurns', 'Puddle lasts', 1, 6, 1, (v) => `${v} turns`],
  ['puddle', 'Puddle size', 16, 160, 8, px],
  ['fireDelay', 'Fire delay', 0.1, 2, 0.1, (v) => `${v} s`],
  ['perTurn', 'Barrels per turn', 1, 10, 1, String],
  ['maxOnMap', 'Most on the map', 1, 20, 1, String],
  ['placeTime', 'Putting it down', 0.1, 1.5, 0.05, (v) => `${v} s`],
  ['hammerKnock', 'Hammer hit', 200, 900, 20, String],
  ['meleeKnock', 'Wrench hit', 0.3, 1.7, 0.1, (v) => `${Math.round(v * 100)}%`],
  ['friction', 'Ground friction', 0, 1000, 10, String],
];

const METEOR_SLIDERS: Slider<keyof MeteorSettings>[] = [
  ['count', 'Meteors', 1, 15, 1, String],
  ['spread', 'Spread', 60, 800, 20, px],
  ['damage', 'Damage each', 5, 100, 5, String],
  ['crater', 'Crater', 10, 120, 2, px],
  ['radius', 'Blast radius', 20, 120, 2, px],
  ['delay', 'Between meteors', 0.05, 1.5, 0.05, (v) => `${v} s`],
  ['warning', 'Warning', 0.4, 4, 0.1, (v) => `${v} s`],
  ['knockback', 'Knockback', 0, 900, 20, String],
  ['wind', 'Wind push', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['burnDamage', 'Burn damage', 0, 40, 1, (v) => `${v} a turn`],
  ['emberTurns', 'Embers last', 0, 5, 1, (v) => `${v} turns`],
  ['shakeGrow', 'Shake grows', 0, 10, 0.5, String],
  ['slowMotion', 'Last hit speed', 0.1, 1, 0.05, (v) => `${Math.round(v * 100)}%`],
];

const FLIP_SLIDERS: Slider<keyof JumpSettings>[] = [
  ['backflipUpSpeed', 'Up speed', 260, 600, 5, (v) => `${v} (${Math.round((v * v) / 1800)} px high)`],
  ['backflipBackSpeed', 'Back speed', 0, 200, 1, String],
  ['backflipAirControl', 'Air control', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['backflipTurns', 'Turns', 1, 3, 1, String],
];

const btn = (label: string, fn: () => void, cls = '') => h('button', { class: `btn small ${cls}`, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); fn(); } }, label);

/** A slider for one setting; `redraw` collects what to refresh when the defaults come back. */
function slider<K extends string>(values: Record<K, number>, [key, label, min, max, step, show]: Slider<K>, redraw: (() => void)[]): HTMLElement {
  const out = h('b', {});
  const inp = h('input', { type: 'range', min, max, step, 'aria-label': label }) as HTMLInputElement;
  const draw = () => { inp.value = String(values[key]); out.textContent = show(values[key]); };
  inp.addEventListener('input', () => { values[key] = Number(inp.value) as Record<K, number>[K]; draw(); });
  inp.addEventListener('change', () => inp.blur()); // give the arrow keys back to the game
  redraw.push(draw); draw();
  return h('label', {}, h('span', {}, label), out, inp);
}

/** Copies what differs from the defaults, so it can be pasted into the settings file. */
async function copyChanges(now: object, defaults: object): Promise<void> {
  const changed = Object.entries(now).filter(([k, v]) => v !== (defaults as Record<string, unknown>)[k]);
  const text = changed.length ? changed.map(([k, v]) => `${k}: ${v}`).join('\n') : 'no changes';
  try { await navigator.clipboard.writeText(text); toast('Changed values copied', 'ok'); } catch { toast(text.replace(/\n/g, ', ')); }
}

export function barrelPanel(b: Battle, restart: () => void, leave: () => void): HTMLElement {
  const rows: (() => void)[] = [];
  return h('div', { class: 'rope-panel' },
    h('details', {},
      h('summary', {}, 'Tune the barrel'),
      ...BARREL_SLIDERS.map((s) => slider(BARREL, s, rows)),
      h('div', { class: 'btn-row' }, btn('Copy changes', () => void copyChanges(BARREL, BARREL_DEFAULTS)), btn('Defaults', () => { resetBarrel(); for (const r of rows) r(); }))),
    fightBack(b),
    h('div', { class: 'btn-row' }, btn('Restart level', restart), btn('Leave', leave, 'red')));
}

function windSlider(b: Battle): HTMLElement {
  const wind = { wind: 0 };
  const row = slider(wind, ['wind', 'Wind', -1, 1, 0.1, (v) => (v ? `${v < 0 ? '←' : '→'} ${Math.abs(v)}` : 'none')], []);
  row.addEventListener('input', () => { b.wind = b.steadyWind = wind.wind; });
  return row;
}
const fightBack = (b: Battle): HTMLElement => h('label', { class: 'check' },
  h('input', { type: 'checkbox', onchange: (e: Event) => { b.sparring = (e.target as HTMLInputElement).checked; (e.target as HTMLElement).blur(); } }), 'Dummies fight back');

export function specialPanel(b: Battle, restart: () => void, leave: () => void): HTMLElement {
  return h('div', { class: 'rope-panel' }, windSlider(b), fightBack(b), h('div', { class: 'btn-row' }, btn('Restart level', restart), btn('Leave', leave, 'red')));
}

export function meteorPanel(b: Battle, restart: () => void, leave: () => void): HTMLElement {
  const rows: (() => void)[] = [];
  return h('div', { class: 'rope-panel' },
    windSlider(b),
    h('details', {},
      h('summary', {}, 'Tune the meteors'),
      ...METEOR_SLIDERS.map((s) => slider(METEOR, s, rows)),
      h('div', { class: 'btn-row' }, btn('Copy changes', () => void copyChanges(METEOR, METEOR_DEFAULTS)), btn('Defaults', () => { resetMeteor(); for (const r of rows) r(); }))),
    fightBack(b),
    h('div', { class: 'btn-row' }, btn('Restart level', restart), btn('Leave', leave, 'red')));
}

export function backflipPanel(b: Battle, restart: () => void, leave: () => void): HTMLElement {
  const rows: (() => void)[] = [];
  return h('div', { class: 'rope-panel' },
    h('details', { open: true },
      h('summary', {}, 'Tune the backflip'),
      ...FLIP_SLIDERS.map((s) => slider(JUMP, s, rows)),
      h('div', { class: 'btn-row' }, btn('Copy changes', () => void copyChanges(JUMP, JUMP_DEFAULTS)), btn('Defaults', () => { resetJump(); for (const r of rows) r(); }))),
    h('p', {}, 'Ledge behind you, in character heights:'),
    h('div', { class: 'btn-row' }, ...BACKFLIP_SPOTS.map((s, i) => btn(s.label, () => b.toSpot(i), 'green'))),
    h('div', { class: 'btn-row' }, btn('Restart level', restart), btn('Leave', leave, 'red')));
}

export function ropePanel(restart: () => void, leave: () => void): HTMLElement {
  const rows: (() => void)[] = [];
  const mode = h('select', { 'aria-label': 'Attacking while hanging' }, h('option', { value: 'drop' }, 'Drop dynamite or a grenade'), h('option', { value: 'endsRope' }, 'Any weapon, lets go of the rope')) as HTMLSelectElement;
  const drawMode = () => { mode.value = ROPE.attackWhileHanging; };
  mode.addEventListener('change', () => { ROPE.attackWhileHanging = mode.value as RopeSettings['attackWhileHanging']; mode.blur(); });
  rows.push(drawMode); drawMode();
  return h('div', { class: 'rope-panel' },
    h('details', {},
      h('summary', {}, 'Tune the rope'),
      ...SLIDERS.map((s) => slider<Num>(ROPE, s, rows)),
      h('label', {}, h('span', {}, 'Attack while hanging'), mode),
      h('div', { class: 'btn-row' }, btn('Copy changes', () => void copyChanges(ROPE, ROPE_DEFAULTS)), btn('Defaults', () => { resetRope(); for (const r of rows) r(); }))),
    h('div', { class: 'btn-row' }, btn('Restart level', restart), btn('Leave', leave, 'red')));
}
