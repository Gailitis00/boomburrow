/**
 * Inventory (Home > Weapons): a full screen of its own, in layers on one stage that is scaled to the window:
 * the armory room (SVG), the cabinet (SVG), and on top of it, in HTML, the weapons, their counts, the
 * details card and the "Equipped for battle" tray. Everything in HTML comes from the profile.
 */
import { ITEMS, isWeapon, priceValue } from '../data/items';
import type { Item } from '../data/types';
import { achievementsReady, equip, QUICKBAR_MAX, unequip, usesText } from '../rpg/shop';
import { owns, weaponUses } from '../rpg/progression';
import { h, toast } from './dom';
import type { AppCtx } from './context';
import { homeNav, type HomeTab } from './homeNav';
import { shortestFit } from './numbers';
import { damageText, hideTip } from './widgets';
import { benchIcon } from './workbenchParts';
import { synth } from '../audio/synth';
import roomUrl from '../assets/inventory/room.svg?url';
import cabinetUrl from '../assets/inventory/cabinet.svg?url';

/** Shelf layout: the cells match the cabinet drawing. CARD_W = width of the details card. */
const COLS = 8, ROWS = 4, CELL_W = 106, CELL_H = 110, CARD_W = 336;

/** Where the drawing ends in each weapon picture (fraction of its height), so every weapon stands on its shelf. */
const FEET: Record<string, number> = {
  airstrike: 0.91, bazooka: 0.86, bubble_shield: 0.9, bunker: 0.9, cluster_mortar: 0.86, dragon_shotgun: 0.94, drill: 0.94, dynamite: 0.92,
  freeze_orb: 0.92, frost_mortar: 0.89, grapple: 0.93, grenade: 0.88, hammer: 0.92, heavy_wrench: 0.85, homing_missile: 0.95, hunting_rifle: 0.93,
  jetpack: 0.95, medkit: 0.89, molotov: 0.92, plague_mortar: 0.86, plasma_bazooka: 0.86, poison_grenade: 0.88, railgun: 0.94, sawed_off: 0.94,
  shock_orb: 0.92, shotgun: 0.9, sniper: 0.94, storm_orb: 0.96, toxic_cluster: 0.86, wrench: 0.83,
};

const INFINITY = '<svg viewBox="0 0 44 26" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M22 13C17 6 14 5 11 5A8 8 0 0 0 11 21C14 21 17 20 22 13C27 6 30 5 33 5A8 8 0 0 1 33 21C30 21 27 20 22 13Z" stroke="#2a1a2e" stroke-width="10"/><path d="M22 13C17 6 14 5 11 5A8 8 0 0 0 11 21C14 21 17 20 22 13C27 6 30 5 33 5A8 8 0 0 1 33 21C30 21 27 20 22 13Z" stroke="#fff8e2" stroke-width="4.5"/></svg>';
const CROSS = '<svg viewBox="0 0 28 28" fill="none" stroke-linecap="round"><path d="M5 5L23 23M23 5L5 23" stroke="#2a1a2e" stroke-width="12"/><path d="M5 5L23 23M23 5L5 23" stroke="#fff" stroke-width="6"/></svg>';
const PLUS = '<svg viewBox="0 0 40 40" fill="none" stroke-linecap="round"><path d="M20 7V33M7 20H33" stroke="currentColor" stroke-width="9"/></svg>';

/** `onClose` gets the Home screen the player picked, or nothing for the close button. */
export function openInventory(ctx: AppCtx, onClose: (to?: HomeTab) => void): void {
  let selected: string | null = null;

  const level = h('b', { class: 'wbs-level', title: 'Level' }), coins = h('b', { class: 'wbs-coins', title: 'Coins' }), gems = h('b', { class: 'wbs-gems', title: 'Gems' });
  const cabinet = h('img', { class: 'inv-cabinet', src: cabinetUrl, alt: 'Inventory', draggable: 'false' });
  const shelves = h('div', { class: 'inv-shelves' });
  const slots = h('div', { class: 'inv-slots' });
  const closeButton = h('button', { class: 'wbs-close', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => close() });
  closeButton.innerHTML = CROSS;
  const stage = h('div', { class: 'wbs inv' },
    h('img', { class: 'wbs-room', src: roomUrl, alt: '', draggable: 'false' }),
    cabinet,
    shelves,
    h('div', { class: 'inv-tray' }, h('h2', { class: 'inv-tray-title' }, 'EQUIPPED FOR BATTLE'), slots),
    h('div', { class: 'wbs-hud' }, level, coins, gems),
    homeNav('inventory', achievementsReady(ctx.profile), (to) => close(to)),
    closeButton);
  const root = h('div', { class: 'wbs-screen inv-screen', role: 'dialog', 'aria-label': 'Inventory' }, stage);

  // ---- window ----
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.min(W / 1280, H / 720), x = (W - 1280 * s) / 2, y = (H - 720 * s) / 2;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    // the window's corners in stage units: the counters and the close button sit there
    for (const [k, v] of Object.entries({ left: -x / s, top: -y / s, right: 1280 - (W - x) / s })) stage.style.setProperty(`--${k}`, `${v}px`);
  };
  const esc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (selected) select(null); else close();
  };
  const close = (to?: HomeTab) => { hideTip(); root.remove(); window.removeEventListener('resize', fit); document.removeEventListener('keydown', esc, true); onClose(to); };

  // ---- actions ----
  const select = (id: string | null) => { selected = id; draw(); };
  const change = (id: string, on: boolean) => {
    const res = on ? equip(ctx.profile, id) : unequip(ctx.profile, id);
    if (!res.ok) { toast(res.msg, 'bad'); return; }
    synth.play('click');
    ctx.save();
    select(null);
  };
  // a tap anywhere that is not a weapon, a slot or the card puts the card away
  stage.addEventListener('click', (e) => { if (selected && !(e.target as Element).closest('button, .inv-card')) select(null); });

  // ---- drawing ----
  const count = (it: Item): HTMLElement => {
    const n = weaponUses(ctx.profile, it.id);
    const el = h('b', { class: 'inv-count' }, n === -1 ? '' : String(n));
    if (n === -1) el.innerHTML = INFINITY;
    return el;
  };
  const picture = (it: Item) => h('img', { src: benchIcon(it), alt: '', draggable: 'false', style: `--feet:${FEET[it.id] ?? 0.92}` });
  const uses = (it: Item) => usesText(it, ctx.profile);

  const weapon = (it: Item, i: number): HTMLElement =>
    h('button', {
      class: `inv-weapon ${it.id === selected ? 'sel' : ''}`, 'data-item': it.id, 'aria-label': `${it.name}, ${uses(it)}`,
      style: `left:${(i % COLS) * CELL_W}px;top:${Math.floor(i / COLS) * CELL_H}px`,
      onclick: () => select(it.id === selected ? null : it.id),
    }, picture(it), weaponUses(ctx.profile, it.id) === -1 ? '' : count(it)); // no number = never runs out

  const slot = (it: Item | undefined): HTMLElement => {
    if (it) return h('button', { class: `inv-slot ${it.id === selected ? 'sel' : ''}`, 'data-item': it.id, 'aria-label': `Remove ${it.name}`, title: `Remove ${it.name}`, onclick: () => change(it.id, false) }, picture(it), count(it));
    const el = h('button', { class: 'inv-slot empty', 'aria-label': 'Empty slot', onclick: () => {
      if (!selected) toast('Tap a weapon on the shelf first.');
      else if (!ctx.profile.loadout.quickBar.includes(selected)) change(selected, true);
    } });
    el.innerHTML = PLUS;
    return el;
  };

  /** The selected weapon's stats, beside it on the side that has room. */
  const card = (it: Item, i: number): HTMLElement => {
    const col = i % COLS, row = Math.floor(i / COLS), lower = row >= ROWS / 2;
    const on = ctx.profile.loadout.quickBar.includes(it.id), full = ctx.profile.loadout.quickBar.length >= QUICKBAR_MAX;
    const x = col < COLS / 2 ? (col + 1) * CELL_W + 8 : col * CELL_W - CARD_W - 8;
    const edge = lower ? (ROWS - 1 - row) * CELL_H + 4 : row * CELL_H + 8;
    return h('div', { class: 'inv-card', style: `left:${x}px;${lower ? 'bottom' : 'top'}:${edge}px;width:${CARD_W}px` },
      h('h3', {}, it.name),
      h('dl', {}, h('dt', {}, 'Damage'), h('dd', {}, damageText(it)), h('dt', {}, 'Per battle'), h('dd', {}, uses(it))),
      h('p', {}, it.description),
      h('button', { class: `wbs-btn ${on ? 'inv-remove' : ''}`, disabled: !on && full, onclick: () => change(it.id, !on) }, h('span', {}, on ? 'REMOVE' : full ? 'TRAY IS FULL' : 'EQUIP')));
  };

  function draw(): void {
    const p = ctx.profile;
    level.textContent = String(p.level);
    shortestFit(coins, p.coins, 78); shortestFit(gems, p.gems, 54);
    const weapons = ITEMS.filter((it) => isWeapon(it) && owns(p, it.id)).sort((a, b) => priceValue(a) - priceValue(b));
    const at = weapons.findIndex((it) => it.id === selected);
    shelves.replaceChildren(...weapons.map(weapon), at >= 0 ? card(weapons[at], at) : '');
    const equipped = p.loadout.quickBar.map((id) => weapons.find((it) => it.id === id)).filter((it) => !!it);
    slots.replaceChildren(...Array.from({ length: QUICKBAR_MAX }, (_, i) => slot(equipped[i])));
  }

  document.getElementById('ui')!.append(root);
  window.addEventListener('resize', fit);
  document.addEventListener('keydown', esc, true);
  fit();
  draw();
  document.fonts?.ready.then(() => { if (root.isConnected) { shortestFit(coins, ctx.profile.coins, 78); shortestFit(gems, ctx.profile.gems, 54); } });
}
