/** In-battle weapon picker: a small see-through grid that opens above the weapon bar. */
import { getItem, ITEMS, isWeapon, SUBCATEGORY_LABEL } from '../data/items';
import type { Item } from '../data/types';
import { iconURL } from '../render/icons';
import { h } from './dom';
import { hideTip, showTip } from './widgets';
import { itemTip } from './workbenchParts';
import '../arsenal.css';

type Sub = 'close_range' | 'special' | 'long_range';

/** Columns and the fixed weapon order of each category. Weapons added later go at the end. */
const LAYOUT: { sub: Sub; cols: number; order: string[] }[] = [
  { sub: 'close_range', cols: 2, order: ['wrench', 'shotgun', 'sawed_off', 'heavy_wrench', 'hammer', 'dragon_shotgun'] },
  {
    sub: 'special', cols: 4, order: ['grapple', 'grenade', 'bunker', 'drill', 'freeze_orb', 'dynamite', 'cluster_mortar', 'shock_orb',
      'jetpack', 'bubble_shield', 'poison_grenade', 'toxic_cluster', 'frost_mortar', 'storm_orb', 'plague_mortar', 'medkit', 'magnet_bomb', 'swap_ray', 'titan_grenade'],
  },
  { sub: 'long_range', cols: 2, order: ['bazooka', 'hunting_rifle', 'molotov', 'sniper', 'railgun', 'plasma_bazooka', 'homing_missile', 'airstrike', 'meteor_shower'] },
];

export function arsenalWeapons(sub: Sub): Item[] {
  const lay = LAYOUT.find((l) => l.sub === sub)!;
  const listed = lay.order.map((id) => getItem(id)).filter((it): it is Item => isWeapon(it) && it.subCategory === sub);
  const rest = ITEMS.filter((it) => isWeapon(it) && it.subCategory === sub && !lay.order.includes(it.id));
  return [...listed, ...rest];
}

export interface ArsenalOpts {
  /** uses left per weapon id: -1 unlimited, undefined not owned */
  ammo: Record<string, number | undefined>;
  selected: string | null;
  /** can it be picked now? A second chest weapon in one turn can't, even with copies left */
  usable: (id: string) => boolean;
  /** keys that also close the panel (the arsenal hotkey) */
  toggleKeys: string[];
  onPick: (id: string) => void;
  onClose: () => void;
}

interface Cell { it: Item; el: HTMLButtonElement; col: number; row: number; usable: boolean }

/** Uses left on a weapon's picture; copies of chest-only weapons are counted like "x4". */
export const ammoText = (it: Item, ammo: number | undefined): string => ammo === undefined ? '' : ammo === -1 ? '∞' : it.special ? `x${ammo}` : String(ammo);
/** The tag on single-use weapons. */
export const specialTag = (it: Item): HTMLElement | '' => (it.special ? h('span', { class: 'special-tag' }, 'SPECIAL') : '');

export function openArsenal(host: HTMLElement, o: ArsenalOpts): { close: () => void } {
  const cells: Cell[] = [];
  const panel = h('div', { class: 'ars', role: 'dialog', 'aria-label': 'Weapons' });
  const shade = h('div', { class: 'ars-shade' }); // lightly blurs the battlefield behind the panel
  const groups = h('div', { class: 'ars-groups' });
  let colBase = 0;
  for (const lay of LAYOUT) {
    const grid = h('div', { class: 'ars-grid', style: `grid-template-columns: repeat(${lay.cols}, var(--ars-cell))` });
    // only weapons the player owns; used-up ones stay, greyed out
    const owned = arsenalWeapons(lay.sub).filter((it) => o.ammo[it.id] !== undefined);
    if (!owned.length) continue;
    owned.forEach((it, i) => {
      const ammo = o.ammo[it.id];
      const usable = o.usable(it.id);
      const el = h('button', {
        class: `ars-cell${usable ? '' : ' off'}${o.selected === it.id ? ' sel' : ''}`,
        'aria-label': `${it.name}, ${describe(it, ammo)}`, tabindex: -1,
      }, h('img', { src: iconURL(it, 96), alt: '', draggable: 'false' }), specialTag(it), h('span', { class: 'ars-n' }, ammoText(it, ammo))) as HTMLButtonElement;
      const cell: Cell = { it, el, col: colBase + (i % lay.cols), row: Math.floor(i / lay.cols), usable };
      // the info window follows the mouse (not while the closed panel fades out); a tap on a phone just picks the weapon
      el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !closed) { focus(cell, false); showTip(e, tip(cell)); } });
      el.addEventListener('pointerleave', hideTip);
      el.addEventListener('click', () => pick(cell));
      cells.push(cell);
      grid.append(el);
    });
    groups.append(h('div', { class: 'ars-group' }, h('div', { class: 'ars-label' }, SUBCATEGORY_LABEL[lay.sub]), grid));
    colBase += lay.cols;
  }
  panel.append(groups);

  let cursor: Cell | null = null;
  function describe(it: Item, ammo: number | undefined): string {
    if (ammo === undefined) return 'not owned';
    if (ammo === -1) return 'unlimited';
    return ammo > 0 ? `${ammo} left` : 'no uses left';
  }
  /** Same window as in the Workshop, but with the uses left in this battle. */
  function tip(c: Cell): HTMLElement {
    const ammo = o.ammo[c.it.id] ?? 0;
    const uses = ammo > 0 && !c.usable ? `You have ${ammo}, but you already used a special weapon this turn.`
      : c.it.special ? (ammo ? `You have ${ammo}. Each one is gone after one use.` : 'You have none. Win them from chests.')
      : ammo === -1 ? 'You have unlimited uses per battle.'
      : ammo > 0 ? `You have ${ammo} use${ammo === 1 ? '' : 's'} left in this battle.` : 'You have no uses left in this battle.';
    return itemTip(c.it, uses);
  }
  function focus(c: Cell, byKey: boolean) {
    cursor?.el.classList.remove('cur');
    cursor = c;
    if (!byKey) return;
    c.el.classList.add('cur');
    const r = c.el.getBoundingClientRect();
    showTip({ clientX: r.right - 8, clientY: r.bottom - 8 }, tip(c));
  }
  function pick(c: Cell) {
    if (!c.usable) return;
    o.onPick(c.it.id);
    close();
  }
  function move(dx: number, dy: number) {
    const from = cursor ?? cells.find((c) => c.it.id === o.selected) ?? cells[0];
    if (!cursor) { focus(from, true); return; }
    let best: Cell | null = null, bestD = Infinity;
    for (const c of cells) {
      const ddx = c.col - from.col, ddy = c.row - from.row;
      const along = dx ? ddx * dx : ddy * dy, across = dx ? Math.abs(ddy) : Math.abs(ddx);
      if (along <= 0) continue;
      const d = along * 10 + across * 11;
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best) focus(best, true);
  }

  const onKey = (e: KeyboardEvent) => {
    const k = e.code || e.key;
    const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (dirs[k]) move(...dirs[k]);
    else if (k === 'Enter' || k === 'NumpadEnter' || k === 'Space') { if (cursor) pick(cursor); }
    else if (k === 'Escape' || k === 'Tab' || o.toggleKeys.includes(k)) close();
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  };
  // a click outside closes the panel and goes no further, so it can't also fire a shot
  const outside = (e: MouseEvent) => {
    if (closed) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (panel.contains(e.target as Node) && e.button === 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'mousedown' || e.type === 'pointerdown') close();
  };
  const swallowUp = (e: MouseEvent) => { if (closed || !panel.contains(e.target as Node)) e.stopImmediatePropagation(); };
  const noMenu = (e: MouseEvent) => { e.preventDefault(); e.stopImmediatePropagation(); close(); };

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    hideTip();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', place);
    // the rest of the closing click (mousedown, release, context menu) still goes unseen; stop listening after it
    const done = () => {
      for (const t of ['pointerdown', 'mousedown'] as const) window.removeEventListener(t, outside, true);
      for (const t of ['pointerup', 'mouseup'] as const) window.removeEventListener(t, swallowUp, true);
      window.removeEventListener('contextmenu', noMenu, true);
      window.removeEventListener('mouseup', later, true);
    };
    const later = () => setTimeout(done, 0);
    window.addEventListener('mouseup', later, true);
    setTimeout(done, 800);
    panel.classList.remove('in'); shade.classList.remove('in');
    setTimeout(() => { panel.remove(); shade.remove(); }, 150);
    o.onClose();
  }

  // in the middle of the screen, with cells small enough that the grid fits between the top bar and the weapon bar
  const rows = Math.max(1, ...cells.map((c) => c.row + 1));
  const place = () => {
    const room = window.innerHeight - 2 * 80;
    const cell = Math.max(32, Math.min(56, Math.floor((room - 45 - (rows - 1) * 4) / rows)));
    panel.style.setProperty('--ars-cell', `${cell}px`);
  };
  place();
  window.addEventListener('resize', place);
  host.append(shade, panel);
  requestAnimationFrame(() => { panel.classList.add('in'); shade.classList.add('in'); });
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerdown', outside, true);
  window.addEventListener('mousedown', outside, true);
  window.addEventListener('mouseup', swallowUp, true);
  window.addEventListener('pointerup', swallowUp, true);
  window.addEventListener('contextmenu', noMenu, true);
  return { close };
}
