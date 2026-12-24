/** Building blocks of the Workbench screen, shared by its tabs. The look is in src/workbench.css. */
import { h } from './dom';
import { iconURL } from '../render/icons';
import type { Item, Profile } from '../data/types';
import { canPay, gemPrice, type Pay } from '../rpg/shop';
import { damageEl, hideTip, showTip, statBlockEl } from './widgets';

/** Pictures drawn for this screen (src/assets/workbench/icons/<item id>.svg). */
const DRAWN = import.meta.glob<string>('../assets/workbench/icons/*.svg', { eager: true, query: '?url', import: 'default' });
const drawn = (id: string): string | undefined => DRAWN[`../assets/workbench/icons/${id}.svg`];
/** The redesigned weapon icons (src/assets/weapons, made by tools/weapons). They win over the older pictures. */
const WEAPONS = import.meta.glob<string>(['../assets/weapons/*.svg', '!../assets/weapons/*.match.svg'], { eager: true, query: '?url', import: 'default' });
export const weaponIcon = (id: string): string | undefined => WEAPONS[`../assets/weapons/${id}.svg`];
/** The item's redesigned or Workbench picture, or its normal game icon if none was drawn. */
export const benchIcon = (it: Item): string => weaponIcon(it.id) ?? drawn(it.id) ?? iconURL(it, 192);

export const uiPic = (name: 'ui-coin' | 'ui-lock' | 'ui-gem', cls = 'wbs-cur'): HTMLImageElement => h('img', { class: cls, src: drawn(name)!, alt: '', draggable: 'false' });

export interface CardOpts { selected?: boolean; locked?: boolean; onclick?: () => void; tip?: () => HTMLElement; badge?: string; label?: string }

/** Square item card: cream when owned, green when selected, grey with a padlock when locked. */
export function benchCard(it: Item, o: CardOpts = {}): HTMLElement {
  const el = h(o.onclick ? 'button' : 'div', {
    class: `wbs-card ${o.selected ? 'sel' : ''} ${o.locked ? 'locked' : ''}`, 'data-item': it.id,
    'aria-label': `${o.label ?? it.name}${o.locked ? ' (locked)' : ''}`, onclick: o.onclick as unknown as EventListener,
  }, h('img', { class: 'wbs-ic', src: benchIcon(it), alt: '', draggable: 'false' }),
  o.locked ? uiPic('ui-lock', 'wbs-lock') : '', o.badge ? h('b', { class: 'wbs-badge' }, o.badge) : '') as HTMLElement;
  if (o.tip) withTip(el, o.tip);
  return el;
}

/** Details live in a tooltip, so the panel itself stays clean. A tap shows it on a phone. */
export function withTip(el: HTMLElement, content: () => HTMLElement): void {
  el.addEventListener('mousemove', (e) => showTip(e, content()));
  el.addEventListener('mouseleave', hideTip);
}

export function itemTip(it: Item, note = ''): HTMLElement {
  return h('div', {}, h('b', {}, it.name), h('div', {}, it.description), damageEl(it), it.weapon ? '' : statBlockEl(it.stats),
    it.passiveEffect ? h('div', { class: 'passive' }, it.passiveEffect.text) : '', note ? h('div', { class: 'wbs-tip-note' }, note) : '');
}

/** Two green buttons, one per currency. */
export function payButtons(p: Profile, coins: number, onPay: (pay: Pay) => void): HTMLElement[] {
  return (['coins', 'gems'] as const).map((pay) => {
    const n = (pay === 'coins' ? coins : gemPrice(coins)).toLocaleString('en-US');
    return h('button', { class: `wbs-btn wbs-pay ${pay}`, disabled: !canPay(p, coins, pay), 'aria-label': `Craft for ${n} ${pay}`, onclick: () => onPay(pay) },
      h('span', {}, 'CRAFT'), uiPic(pay === 'coins' ? 'ui-coin' : 'ui-gem'), h('b', {}, n));
  });
}

const CARD = 108, GAP = 20, FIT = 5, STEP = CARD + GAP;

/**
 * The row at the bottom. Five cards fit; longer lists scroll with the arrows, a swipe or the mouse wheel.
 * `from` is the scroll position to restore after a redraw (null = show the selected card).
 */
export function cardRow(cards: HTMLElement[], selected: number, from: number | null): { el: HTMLElement; settle: () => void } {
  const strip = h('div', { class: `wbs-strip ${cards.length <= FIT ? 'few' : ''}` }, ...cards);
  const row = h('div', { class: 'wbs-row' }, strip);
  if (cards.length <= FIT) return { el: row, settle: () => {} };
  const arrow = (cls: string, label: string, dir: -1 | 1) => {
    const t = dir < 0 ? 'M38 6V50L6 28Z' : 'M6 6V50L38 28Z'; // lit from the top-left in both directions
    const b = h('button', { class: `wbs-arrow ${cls}`, 'aria-label': label, onclick: () => strip.scrollBy({ left: dir * FIT * STEP, behavior: 'smooth' }) });
    b.innerHTML = `<svg viewBox="0 0 44 56" stroke-linejoin="round" stroke-linecap="round"><path d="${t}" fill="#7cc142" stroke="#2a1a2e" stroke-width="11"/><path d="${t}" fill="#7cc142"/>
      <path d="${dir < 0 ? 'M38 34V50L12 32Z' : 'M6 40V50L38 28Z'}" fill="#3f7d4c"/><path d="${dir < 0 ? 'M16 24L32 13' : 'M11 14V29'}" fill="none" stroke="#c8f07a" stroke-width="4"/></svg>`;
    return b;
  };
  const prev = arrow('prev', 'Previous', -1), next = arrow('next', 'More', 1);
  const sync = () => { prev.disabled = strip.scrollLeft < 4; next.disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 4; };
  strip.addEventListener('scroll', sync);
  strip.addEventListener('wheel', (e) => { if (e.deltaY && !e.deltaX) { e.preventDefault(); strip.scrollBy({ left: Math.sign(e.deltaY) * STEP }); } }, { passive: false });
  row.append(prev, next);
  return { el: row, settle: () => { strip.scrollLeft = from ?? (selected < FIT ? 0 : (selected - 2) * STEP); sync(); } };
}
