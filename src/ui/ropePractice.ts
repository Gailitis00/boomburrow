/** The panel of the rope practice level: what to do, and sliders for the rope's numbers. */
import { ROPE, ROPE_DEFAULTS, resetRope, type RopeSettings } from '../physics/ropeSettings';
import { h, toast } from './dom';

type Num = Exclude<keyof RopeSettings, 'attackWhileHanging'>;
const SLIDERS: [Num, string, number, number, number, (v: number) => string][] = [
  ['maxLength', 'Rope length', 0.15, 0.7, 0.01, (v) => `${Math.round(v * 100)}% of map`],
  ['swingForce', 'Swing force', 200, 1400, 20, String],
  ['reelSpeed', 'Climb speed', 100, 600, 10, String],
  ['hooksPerTurn', 'Hooks per turn', 1, 20, 1, String],
  ['bounce', 'Wall bounce', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['aimAssist', 'Aim assist', 0, 30, 1, (v) => `${v} px`],
  ['maxSpeed', 'Top speed', 500, 1800, 50, String],
  ['noFallDamageTime', 'Safe fall time', 0, 5, 0.25, (v) => `${v} s`],
];

export function ropePanel(restart: () => void, leave: () => void): HTMLElement {
  const rows: (() => void)[] = [];
  const btn = (label: string, fn: () => void, cls = '') => h('button', { class: `btn small ${cls}`, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); fn(); } }, label);
  const slider = ([key, label, min, max, step, show]: (typeof SLIDERS)[number]) => {
    const out = h('b', {});
    const inp = h('input', { type: 'range', min, max, step, 'aria-label': label }) as HTMLInputElement;
    const draw = () => { inp.value = String(ROPE[key]); out.textContent = show(ROPE[key]); };
    inp.addEventListener('input', () => { ROPE[key] = Number(inp.value); draw(); });
    inp.addEventListener('change', () => inp.blur()); // give the arrow keys back to the game
    rows.push(draw); draw();
    return h('label', {}, h('span', {}, label), out, inp);
  };
  const mode = h('select', { 'aria-label': 'Attacking while hanging' }, h('option', { value: 'drop' }, 'Drop dynamite or a grenade'), h('option', { value: 'endsRope' }, 'Any weapon, lets go of the rope')) as HTMLSelectElement;
  const drawMode = () => { mode.value = ROPE.attackWhileHanging; };
  mode.addEventListener('change', () => { ROPE.attackWhileHanging = mode.value as RopeSettings['attackWhileHanging']; mode.blur(); });
  rows.push(drawMode); drawMode();
  const copy = async () => {
    const changed = Object.entries(ROPE).filter(([k, v]) => v !== ROPE_DEFAULTS[k as keyof RopeSettings]);
    const text = changed.length ? changed.map(([k, v]) => `${k}: ${v}`).join('\n') : 'no changes';
    try { await navigator.clipboard.writeText(text); toast('Changed values copied', 'ok'); } catch { toast(text.replace(/\n/g, ', ')); }
  };
  return h('div', { class: 'rope-panel' },
    h('details', {},
      h('summary', {}, 'Tune the rope'),
      ...SLIDERS.map(slider),
      h('label', {}, h('span', {}, 'Attack while hanging'), mode),
      h('div', { class: 'btn-row' }, btn('Copy changes', () => void copy()), btn('Defaults', () => { resetRope(); for (const r of rows) r(); }))),
    h('div', { class: 'btn-row' }, btn('Restart level', restart), btn('Leave', leave, 'red')));
}
