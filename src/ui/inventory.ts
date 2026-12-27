/**
 * Inventory (Home > Weapons): a full screen of its own, in layers on one stage that is scaled to the window:
 * the armory room (SVG), the cabinet (SVG), and on top of it, in HTML, the weapons, the details card
 * and the "Equipped for battle" tray. Everything in HTML comes from the profile.
 */
import { ITEMS, isWeapon, priceValue, SPECIALS } from '../data/items';
import type { Item } from '../data/types';
import { achievementsReady, equip, QUICKBAR_MAX, unequip, usesText } from '../rpg/shop';
import { owns } from '../rpg/progression';
import { h, toast } from './dom';
import type { AppCtx } from './context';
import { homeNav, type HomeTab } from './homeNav';
import { shortestFit } from './numbers';
import { specialTag } from './arsenal';
import { damageText, hideTip } from './widgets';
import { benchIcon } from './workbenchParts';
import { synth } from '../audio/synth';
import roomUrl from '../assets/inventory/room.svg?url';
import { specialCount } from '../rpg/chests';
import cabinetUrl from '../assets/inventory/cabinet.svg?url';

/** Shelf layout: the cells match the cabinet drawing. CARD_W = width of the details card. */
const ROWS = 4, SHELF_W = 848, CELL_H = 110, CARD_W = 336;

/** Where the drawing ends in each weapon picture (fraction of its height), so every weapon stands on its shelf. */
const FEET: Record<string, number> = {
  airstrike: 0.90, bazooka: 0.86, bubble_shield: 0.88, bunker: 0.96, cluster_mortar: 0.91, dragon_shotgun: 0.96, drill: 0.86, dynamite: 0.96,
  freeze_orb: 0.96, frost_mortar: 0.91, grapple: 0.96, grenade: 0.93, hammer: 0.89, heavy_wrench: 0.96, homing_missile: 0.86, hunting_rifle: 0.96,
  jetpack: 0.96, medkit: 0.94, meteor_shower: 0.96, molotov: 0.96, oil_barrel: 0.96, plague_mortar: 0.89, plasma_bazooka: 0.87, poison_grenade: 0.97, railgun: 0.89, sawed_off: 0.96,
  magnet_bomb: 0.96, titan_grenade: 0.96, swap_ray: 0.86, shock_orb: 0.85, shotgun: 0.95, sniper: 0.90, storm_orb: 0.96, toxic_cluster: 0.85, wrench: 0.96,
};

const CROSS = '<svg viewBox="0 0 28 28" fill="none" stroke-linecap="round"><path d="M5 5L23 23M23 5L5 23" stroke="#2a1a2e" stroke-width="12"/><path d="M5 5L23 23M23 5L5 23" stroke="#fff" stroke-width="6"/></svg>';
const PLUS = '<svg viewBox="0 0 40 40" fill="none" stroke-linecap="round"><path d="M20 7V33M7 20H33" stroke="currentColor" stroke-width="9"/></svg>';

/** `onClose` gets the Home screen the player picked, or nothing for the close button. */
export function openInventory(ctx: AppCtx, onClose: (to?: HomeTab) => void): void {
  let selected: string | null = null;
  /** cells in a row, and their width; one more when the shelves are full */
  let cols = 8, cellW = SHELF_W / 8;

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
  const picture = (it: Item) => h('img', { src: benchIcon(it), alt: '', draggable: 'false', style: `--feet:${FEET[it.id] ?? 0.92}` });
  const uses = (it: Item) => {
    const single = specialCount(ctx.profile, it.id), extra = `${single} single-use from chests`;
    return !owns(ctx.profile, it.id) ? extra : usesText(it, ctx.profile) + (single ? ` + ${extra}` : '');
  };

  /** a chest-only weapon you have no copy of */
  const none = (it: Item) => !!it.special && !specialCount(ctx.profile, it.id);
  const count = (it: Item) => {
    const n = specialCount(ctx.profile, it.id);
    return n || it.special ? h('b', { class: 'inv-single', title: 'Single-use, from chests' }, `${it.special ? 'x' : '+'}${n}`) : '';
  };

  const weapon = (it: Item, i: number): HTMLElement =>
    h('button', {
      class: `inv-weapon ${it.id === selected ? 'sel' : ''} ${none(it) ? 'none' : ''}`, 'data-item': it.id, 'aria-label': `${it.name}, ${uses(it)}`,
      style: `left:${(i % cols) * cellW + (cellW - 106) / 2}px;top:${Math.floor(i / cols) * CELL_H}px`,
      onclick: () => select(it.id === selected ? null : it.id),
    }, picture(it), specialTag(it), count(it));

  const slot = (it: Item | undefined): HTMLElement => {
    if (it) return h('button', { class: `inv-slot ${it.id === selected ? 'sel' : ''} ${none(it) ? 'none' : ''}`, 'data-item': it.id, 'aria-label': `Remove ${it.name}`, title: `Remove ${it.name}`, onclick: () => change(it.id, false) }, picture(it), it.special ? specialTag(it) : '', it.special ? count(it) : '');
    const el = h('button', { class: 'inv-slot empty', 'aria-label': 'Empty slot', onclick: () => {
      if (!selected) toast('Tap a weapon on the shelf first.');
      else if (!ctx.profile.loadout.quickBar.includes(selected)) change(selected, true);
    } });
    el.innerHTML = PLUS;
    return el;
  };

  /** The selected weapon's stats, beside it on the side that has room. */
  const card = (it: Item, i: number): HTMLElement => {
    const col = i % cols, row = Math.floor(i / cols), lower = row >= ROWS / 2;
    const on = ctx.profile.loadout.quickBar.includes(it.id), full = ctx.profile.loadout.quickBar.length >= QUICKBAR_MAX;
    const x = col < cols / 2 ? (col + 1) * cellW + 8 : col * cellW - CARD_W - 8;
    const edge = lower ? (ROWS - 1 - row) * CELL_H + 4 : row * CELL_H + 8;
    return h('div', { class: 'inv-card', style: `left:${x}px;${lower ? 'bottom' : 'top'}:${edge}px;width:${CARD_W}px` },
      h('h3', {}, it.name),
      h('dl', {}, h('dt', {}, 'Damage'), h('dd', {}, damageText(it)), h('dt', {}, 'Per battle'), h('dd', {}, uses(it))),
      h('p', {}, it.description),
      h('button', { class: `wbs-btn ${on ? 'inv-remove' : ''}`, disabled: !on && (full || none(it)), onclick: () => change(it.id, !on) }, h('span', {}, on ? 'REMOVE' : none(it) ? 'FROM CHESTS' : full ? 'TRAY IS FULL' : 'EQUIP')));
  };

  function draw(): void {
    const p = ctx.profile;
    level.textContent = String(p.level);
    shortestFit(coins, p.coins, 78); shortestFit(gems, p.gems, 54);
    // the chest-only ones are always there, at the end, greyed out without any
    const weapons = [...ITEMS.filter((it) => isWeapon(it) && !it.special && (owns(p, it.id) || specialCount(p, it.id) > 0)).sort((a, b) => priceValue(a) - priceValue(b)), ...SPECIALS];
    cols = Math.max(8, Math.ceil(weapons.length / ROWS)); cellW = SHELF_W / cols;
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
