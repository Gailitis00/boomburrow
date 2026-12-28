/** Shared UI widgets: stat tables, currency icons, tooltips. */
import { serverNow } from '../core/serverClock';
import type { Item, StatBlock } from '../data/types';
import { h } from './dom';
import { iconURL } from '../render/icons';
import { BARREL } from '../physics/barrelSettings';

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
export function showTip(e: { clientX: number; clientY: number }, content: HTMLElement): void {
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

/** "11 h 24 min left" on a chest item, "24 min left" in its last hour, "45 s left" in its last minute. */
export function countdown(expiresAt: number, now = serverNow()): string {
  const s = Math.max(0, Math.ceil((expiresAt - now) / 1000)), m = Math.floor(s / 60);
  return s < 60 ? `${s} s left` : m < 60 ? `${m} min left` : `${Math.floor(m / 60)} h ${m % 60} min left`;
}

/** "Time left: 23h 14m" for a timed item (boss trophy masks), or '' if it never expires. */
export function timeLeftText(p: { inventory: Record<string, { expiresAt?: number } | undefined> }, id: string, now = serverNow()): string {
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
    case 'grapple': case 'jetpack': case 'bunker': case 'drill': case 'swap': return 'No damage';
    default: break;
  }
  if (w.kind === 'barrel') return `${BARREL.damage} + burning oil ${BARREL.burnDamage}/turn for ${BARREL.burnTurns} turns`;
  const parts: string[] = [];
  if (w.kind === 'pellets') parts.push(`${w.damage} × ${w.count ?? 1} pellets (${w.damage * (w.count ?? 1)} if all hit)`);
  else if (w.kind === 'airstrike') parts.push(`${w.count ?? 5} bombs × ${w.damage}`);
  else if (w.kind === 'meteors') parts.push(`${w.count} meteors × ${w.damage}`);
  else if ((w.shots ?? 1) > 1) parts.push(`${w.damage} per shot, ${w.shots} shots a turn`);
  else parts.push(String(w.damage));
  if (w.armorPierce) parts.push(`(ignores ${Math.round(w.armorPierce * 100)}% armor)`);
  if (w.cluster) parts.push(`+ ${w.cluster.count} bomblets × ${w.cluster.damage}`);
  if (w.chain) parts.push(`+ ${w.chain.damage} chain lightning`);
  if (w.fire) parts.push(`+ burning ${w.fire.dps} HP/s for ${w.fire.secs}s`);
  if (w.status?.id === 'poison' || w.status?.id === 'burning') parts.push(`+ ${w.status.value}/turn ${w.status.id} for ${w.status.turns} turn${w.status.turns === 1 ? '' : 's'}`);
  if (w.status?.id === 'frozen') parts.push('+ freezes (skip a turn)');
  if (w.cloud) parts.push(`+ toxic cloud ${w.cloud.damage}/round for ${w.cloud.turns} rounds`);
  return parts.join(' ');
}

/** "Damage: ..." line for tooltips. */
export const damageEl = (it: Item): HTMLElement | '' => (it.weapon ? h('div', { class: 'tip-dmg' }, h('b', {}, 'Damage: '), damageText(it)) : '');
