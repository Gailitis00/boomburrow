/** Settings: sound, debug default, key bindings, controls help, admin menu, reset. */
import { newProfile } from '../rpg/profile';
import { h, modal, toast } from './dom';
import type { AppCtx } from './context';
import { synth } from '../audio/synth';
import { controlsFor } from './battleView';
import { ACTIONS, DEFAULT_KEYS, keyLabel, rebind, RESERVED, type Action } from '../data/keybinds';
import { clear } from './dom';
import { BACKFLIP_TEST, BARREL_TEST, METEOR_TEST, ROPE_PRACTICE } from '../game/battle';
import { adminPanel } from './admin';
import { PACE, SPEED_RANGE, setGameSpeed } from '../core/pace';

export function openSettings(ctx: AppCtx): void {
  const m = modal('Settings', () => ctx.refresh(), 'settings');
  const p = ctx.profile;
  m.body.append(
    h('div', { class: 'btn-row' },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: p.settings.sound, onchange: (e: Event) => { p.settings.sound = (e.target as HTMLInputElement).checked; synth.enabled = p.settings.sound; ctx.save(); } }), 'Sound effects'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: p.settings.debug, onchange: (e: Event) => { p.settings.debug = (e.target as HTMLInputElement).checked; ctx.save(); } }), 'Debug overlay on by default'),
    ),
    speedSlider(ctx),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn green', onclick: () => { m.close(); ctx.startBattle(ROPE_PRACTICE); } }, 'Rope practice'), h('small', {}, 'Learn the grappling hook. No enemies, and it costs no token.')),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn green', onclick: () => { m.close(); ctx.startBattle(BARREL_TEST); } }, 'Barrel test'), h('small', {}, 'Oil barrels with slopes, water and dummies. It costs no token.')),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn green', onclick: () => { m.close(); ctx.startBattle(METEOR_TEST); } }, 'Meteor test'), h('small', {}, 'Meteor Shower on a hill, oil, metal and a cave. It costs no token.')),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn green', onclick: () => { m.close(); ctx.startBattle(BACKFLIP_TEST); } }, 'Backflip test'), h('small', {}, 'Ledges of different heights right behind you. It costs no token.')),
    h('h4', {}, 'Key bindings (click a key, then press the new one)'),
    keybinds(ctx),
    h('h4', {}, 'Controls'),
    h('div', { class: 'controls-help' }, ...controlsFor(p.settings.keys).map(([k, v]) => h('div', { class: 'row' }, h('kbd', {}, k), h('span', {}, v)))),
    adminPanel(ctx),
    h('h4', {}, 'Danger zone'),
    (() => {
      // two-step confirm inside the page (browser confirm() is blocked in sandboxed frames)
      let armed = false;
      const b = h('button', { class: 'btn red' }, 'Reset all progress');
      b.addEventListener('click', () => {
        if (!armed) { armed = true; b.textContent = 'Click again to erase everything'; setTimeout(() => { armed = false; b.textContent = 'Reset all progress'; }, 3000); return; }
        ctx.replaceProfile(newProfile()); toast('Progress reset'); m.close();
      });
      return b;
    })(),
  );
}

/** Everything at once, faster or slower. Kept with the save. */
function speedSlider(ctx: AppCtx): HTMLElement {
  const say = () => `${Math.round(PACE.gameSpeed * 100)}%`, shown = h('b', {}, say());
  const input = h('input', {
    type: 'range', min: SPEED_RANGE.min, max: SPEED_RANGE.max, step: 0.05, value: PACE.gameSpeed, 'aria-label': 'Game speed',
    oninput: () => { setGameSpeed(Number(input.value)); shown.textContent = say(); ctx.profile.settings.gameSpeed = PACE.gameSpeed; ctx.save(); },
  });
  return h('div', { class: 'btn-row' }, h('label', { class: 'check' }, 'Game speed ', input, shown), h('small', {}, 'Movement, shots, bots and menus together. Online co-op always runs at 100%.'));
}

/** Rebinding grid. Pressing a key already in use swaps the two bindings. Esc cancels. */
function keybinds(ctx: AppCtx): HTMLElement {
  const box = h('div', { class: 'keybinds' });
  let waiting: Action | null = null;
  const onKey = (e: KeyboardEvent) => {
    if (!waiting) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code !== 'Escape') {
      if (RESERVED.has(e.code)) toast(`${keyLabel(e.code)} is reserved`, 'bad');
      else { ctx.profile.settings.keys = rebind(ctx.profile.settings.keys, waiting, e.code); ctx.save(); }
    }
    waiting = null;
    window.removeEventListener('keydown', onKey, true);
    draw();
  };
  const draw = () => {
    clear(box);
    const keys = { ...DEFAULT_KEYS, ...ctx.profile.settings.keys };
    for (const [a, label] of ACTIONS) {
      const b = h('button', { class: `keycap ${waiting === a ? 'wait' : ''}`, onclick: () => {
        waiting = a; window.addEventListener('keydown', onKey, true); draw();
      } }, waiting === a ? 'Press a key…' : keyLabel(keys[a]));
      box.append(h('div', { class: 'kb-row' }, h('span', {}, label), b));
    }
    box.append(h('div', { class: 'kb-row' }, h('span', {}, ''), h('button', { class: 'btn small', onclick: () => { ctx.profile.settings.keys = { ...DEFAULT_KEYS }; ctx.save(); toast('Default keys restored', 'ok'); draw(); } }, 'Restore defaults')));
  };
  draw();
  return box;
}
