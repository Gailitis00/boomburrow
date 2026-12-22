/** Shared UI widgets: item cards, cost labels, stat tables, tooltips. */
import type { Cost, Item, Profile, StatBlock } from '../data/types';
import { priceGrade } from '../data/items';
import { h } from './dom';
import { iconURL } from '../render/icons';
import { canAfford } from '../rpg/shop';

export function costEl(c: Cost, p: Profile): HTMLElement {
  const ok = canAfford(p, c);
  const parts: (HTMLElement | string)[] = [];
  if (c.coins) parts.push(coinImg(16), String(c.coins), ' ');
  if (c.gems) parts.push(gemImg(16), String(c.gems), ' ');
  if (!parts.length) parts.push('Free');
  return h('span', { class: `cost ${ok ? 'ok' : 'no'}` }, ...parts);
}

export function itemCard(it: Item, p: Profile, opts: { badge?: string; onclick?: () => void; selected?: boolean; dim?: boolean; showCost?: boolean; owned?: boolean } = {}): HTMLElement {
  const lvlLocked = p.level < it.requiredLevel && !opts.owned;
  return h('button', {
    class: `card ${opts.selected ? 'sel' : ''} ${opts.dim || lvlLocked ? 'dim' : ''} ${opts.owned ? 'owned' : ''}`,
    onclick: opts.onclick as EventListener,
    'data-item': it.id,
  },
    it.category === 'weapon' ? h('div', { class: 'grade' }, priceGrade(it)) : '',
    h('img', { src: iconURL(it, 128), alt: '' }),
    h('div', { class: 'nm' }, it.name),
    opts.badge ? h('div', { class: 'badge' }, opts.badge) : '',
    opts.owned ? h('div', { class: 'own' }, 'Owned') : lvlLocked ? h('div', { class: 'lock' }, `Requires Lv ${it.requiredLevel}`) : opts.showCost ? costEl(it.cost, p) : '',
  );
}

export const STAT_LABEL: Record<string, string> = {
  maxHp: 'HP', hp: 'HP', armor: 'Armor', damageMult: 'Damage', damage: 'Damage', critChance: 'Crit', mobility: 'Mobility',
};

export function fmtStat(k: string, v: number, delta = false): string {
  const pct = ['damageMult', 'damage', 'critChance', 'mobility'].includes(k);
  const sign = delta && v > 0 ? '+' : '';
  return pct ? `${sign}${Math.round(v * 100)}%` : `${sign}${Math.round(v)}`;
}

export function statBlockEl(s: StatBlock): HTMLElement {
  const rows = Object.entries(s).filter(([, v]) => v);
  if (!rows.length) return h('div', {});
  return h('div', { class: 'stat-list' }, ...rows.map(([k, v]) => h('span', { class: `chip ${(v as number) < 0 ? 'neg' : ''}` }, `${STAT_LABEL[k] ?? k} ${fmtStat(k, v as number, true)}`)));
}

/** Floating tooltip that follows the mouse. */
let tip: HTMLElement | null = null;
export function showTip(e: MouseEvent, content: HTMLElement): void {
  if (!tip) { tip = h('div', { class: 'tooltip' }); document.body.append(tip); }
  tip.replaceChildren(content);
  tip.style.display = 'block';
  const x = Math.min(window.innerWidth - 280, e.clientX + 16), y = Math.min(window.innerHeight - tip.offsetHeight - 10, e.clientY + 12);
  tip.style.left = `${x}px`; tip.style.top = `${y}px`;
}
export function hideTip(): void { if (tip) tip.style.display = 'none'; }

/** Drawn currency icons (same art as the top bar). */
export const coinImg = (size = 18): HTMLImageElement => h('img', { class: 'cur-ico', src: iconURL({ icon: 'coin', color: '#d8a83a' }, size * 2), width: size, height: size, alt: 'coins' });
export const gemImg = (size = 18): HTMLImageElement => h('img', { class: 'cur-ico', src: iconURL({ icon: 'gemstone', color: '#c8344a' }, size * 2), width: size, height: size, alt: 'gems' });

/** "Time left: 23h 14m" for a timed item (boss trophy masks), or '' if it never expires. */
export function timeLeftText(p: { inventory: Record<string, { expiresAt?: number } | undefined> }, id: string, now = Date.now()): string {
  const exp = p.inventory[id]?.expiresAt;
  if (!exp) return '';
  const ms = Math.max(0, exp - now);
  return `Time left: ${Math.floor(ms / 3600_000)}h ${Math.floor((ms % 3600_000) / 60_000)}m`;
}

/** How much damage a weapon does, in words (shown when hovering any weapon). */
export function damageText(it: Item): string {
  const w = it.weapon;
  if (!w) return '';
  switch (w.kind) {
    case 'hammer': return '35% of the target\u2019s health (60 to 280) + buries them';
    case 'heal': return (w.amount ?? 0) <= 1 ? `No damage. Heals ${Math.round((w.amount ?? 0) * 100)}% of your missing health` : `No damage. Heals ${w.amount} HP`;
    case 'shield': return `No damage. Absorbs ${w.amount ?? 0} damage`;
    case 'grapple': case 'jetpack': case 'bunker': case 'drill': return 'No damage';
    default: break;
  }
  const parts: string[] = [];
  if (w.kind === 'pellets') parts.push(`${w.damage} × ${w.count ?? 1} pellets (${w.damage * (w.count ?? 1)} if all hit)`);
  else if (w.kind === 'airstrike') parts.push(`${w.count ?? 5} bombs × ${w.damage}`);
  else if ((w.shots ?? 1) > 1) parts.push(`${w.damage} per shot, ${w.shots} shots a turn`);
  else parts.push(String(w.damage));
  if (w.armorPierce) parts.push(`(ignores ${Math.round(w.armorPierce * 100)}% armor)`);
  if (w.cluster) parts.push(`+ ${w.cluster.count} bomblets × ${w.cluster.damage}`);
  if (w.chain) parts.push(`+ ${w.chain.damage} chain lightning`);
  if (w.fire) parts.push(`+ burning ${w.fire.dps} HP/s for ${w.fire.secs}s`);
  if (w.status?.id === 'poison' || w.status?.id === 'burning') parts.push(`+ ${w.status.value}/turn ${w.status.id} for ${w.status.turns} turns`);
  if (w.status?.id === 'frozen') parts.push('+ freezes (skip a turn)');
  if (w.cloud) parts.push(`+ toxic cloud ${w.cloud.damage}/round for ${w.cloud.turns} rounds`);
  return parts.join(' ');
}

/** "Damage: ..." line for tooltips. */
export const damageEl = (it: Item): HTMLElement | '' => (it.weapon ? h('div', { class: 'tip-dmg' }, h('b', {}, 'Damage: '), damageText(it)) : '');
