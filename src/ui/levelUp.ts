/**
 * "New level!" screen shown on the main menu after levelling up. Its own parchment card with a red
 * ribbon so it stands out from the rest of the UI: bonuses (coins, max HP, stat points, rubies) and
 * the weapons that just became available.
 */
import { ITEMS, isWeapon } from '../data/items';
import { getRace } from '../data/races';
import { h } from './dom';
import { coinImg, gemImg } from './widgets';
import { iconURL } from '../render/icons';
import { portraitURL } from '../render/critters';
import type { AppCtx } from './context';
import { synth } from '../audio/synth';

const MAX_SHOWN = 6;

/** A big, soft, round-tipped gold star with the new level on it. */
function starEl(level: number): HTMLElement {
  const el = h('div', { class: 'lv-star' });
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 30 : 58; pts.push(`${(70 + Math.cos(a) * r).toFixed(1)},${(74 + Math.sin(a) * r).toFixed(1)}`); }
  el.innerHTML = `<svg viewBox="0 0 140 140"><defs><radialGradient id="lvsg" cx="42%" cy="35%" r="70%"><stop offset="0" stop-color="#fff6c8"/><stop offset=".45" stop-color="#f4cc4c"/><stop offset=".8" stop-color="#d0951e"/><stop offset="1" stop-color="#9a6410"/></radialGradient></defs>
    <polygon points="${pts.join(' ')}" fill="#7a4a0a" stroke="#7a4a0a" stroke-width="26" stroke-linejoin="round"/>
    <polygon points="${pts.join(' ')}" fill="url(#lvsg)" stroke="url(#lvsg)" stroke-width="18" stroke-linejoin="round"/>
    <text x="70" y="92" text-anchor="middle" font-size="52" font-weight="700" fill="#6a3e0a" style="font-family: var(--serif)">${level}</text></svg>`;
  return el;
}

export function showLevelUp(ctx: AppCtx, onClose?: () => void): void {
  const p = ctx.profile;
  const lu = p.pendingLevelUp;
  if (!lu) return;
  // shown once: clear it as soon as it is on screen
  p.pendingLevelUp = undefined;
  ctx.save();
  synth.play('win');

  const close = () => { back.remove(); document.removeEventListener('keydown', esc); onClose?.(); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', esc);

  const bonus = (cls: string, icon: HTMLElement | string, value: string, label: string) =>
    h('div', { class: `lv-bonus ${cls}` }, h('div', { class: 'lv-circle' }, icon), h('b', {}, value), h('small', {}, label));
  const weapons = ITEMS.filter((it) => isWeapon(it) && !it.shopHidden && it.requiredLevel > lu.from && it.requiredLevel <= lu.to).slice(0, MAX_SHOWN);
  const race = getRace(p.race);

  const back = h('div', { class: 'lv-back' },
    h('div', { class: 'lv-card' },
      h('div', { class: 'lv-ribbon' }, h('span', {}, 'New level!')),
      starEl(lu.to),
      h('button', { class: 'lv-x', title: 'Close (Esc)', onclick: close }, '✕'),
      h('img', { class: 'lv-hero', src: portraitURL({ ...race.look, size: 15, mask: p.loadout.mask ?? undefined, artifact: p.loadout.artifact ?? undefined }, 220), alt: '' }),
      h('div', { class: 'lv-title' }, lu.to - lu.from > 1 ? `Bonus for levels ${lu.from + 1} to ${lu.to}:` : 'Bonus for the new level:'),
      h('div', { class: 'lv-band' },
        bonus('coins', coinImg(56), `+${lu.coins}`, 'Coins'),
        bonus('hp', h('img', { src: iconURL({ icon: 'heart', color: '#e0281e' }, 112), width: 56, height: 56, alt: '' }), `+${lu.hp}`, 'Max HP'),
        bonus('points', h('img', { src: iconURL({ icon: 'statpoint', color: '#c8901e' }, 112), width: 56, height: 56, alt: '' }), `+${lu.statPoints}`, 'Stat points'),
        bonus('gems', gemImg(56), `+${lu.gems}`, 'Rubies')),
      weapons.length
        ? h('div', { class: 'lv-unlocks-wrap' },
          h('div', { class: 'lv-sub' }, 'New weapons in the Shop:'),
          h('div', { class: 'lv-band lv-unlocks' }, ...weapons.map((it) => h('div', { class: 'lv-item', title: it.description }, h('div', { class: 'lv-pic' }, h('img', { src: iconURL(it, 112), alt: '' })), h('small', {}, it.name)))))
        : '',
      h('button', { class: 'lv-great', onclick: close }, 'Great!'),
    ));
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  document.getElementById('ui')!.append(back);
}
