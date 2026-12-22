/** Inventory: one big wooden shelf with every weapon you own. */
import { ITEMS, isWeapon, priceValue } from '../data/items';
import { owns } from '../rpg/progression';
import { iconURL } from '../render/icons';
import { h } from './dom';
import { damageEl, hideTip, showTip, statBlockEl } from './widgets';
import { woodShelf } from './shelf';
import type { AppCtx } from './context';

export function renderInventory(host: HTMLElement, ctx: AppCtx): void {
  const p = ctx.profile;
  const weapons = ITEMS.filter((it) => isWeapon(it) && owns(p, it.id)).sort((a, b) => priceValue(a) - priceValue(b));
  const items = weapons.map((it) => {
    const el = h('div', { class: 'shelf-item' },
      h('img', { src: iconURL(it, 128), alt: '' }),
      h('small', {}, it.name));
    el.addEventListener('mousemove', (e) => showTip(e, h('div', {}, h('b', {}, it.name), h('div', { class: 'small' }, it.description), damageEl(it), statBlockEl(it.stats))));
    el.addEventListener('mouseleave', hideTip);
    return el;
  });
  host.append(h('div', { class: 'room-wrap' }, woodShelf({ key: 'inventory', title: 'Weapons', cols: 6, rows: 3, items, empty: 'No weapons yet.', cls: 'big-shelf' })));
}
