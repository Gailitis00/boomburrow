/** Main menu: minimal top bar (level, coins, gems, settings) over the 3D village; buildings are the navigation. */
import { h, clear } from './dom';
import { xpToNext } from '../rpg/progression';
import type { AppCtx } from './context';
import { openShop } from './shop';
import { openHome } from './home';
import { openArena } from './bossMap';
import { openSettings } from './settings';
import { coinImg, gemImg } from './widgets';
import { hubHotspots, type Building, type HubScene } from '../render/hubScene';
import { achievementsReady } from '../rpg/shop';

const GEAR_SVG = `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.8 7.8 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2l-2.5 1a7.4 7.4 0 0 0-1.7-1L14.5 2.4a.5.5 0 0 0-.5-.4h-4a.5.5 0 0 0-.5.4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L4.6 11a7.8 7.8 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5c.1.2.4.3.6.2l2.5-1c.5.4 1.1.7 1.7 1l.4 2.7c0 .2.2.4.5.4h4c.3 0 .5-.2.5-.4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6L19.4 13zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>`;

let placer: (() => void) | null = null;

export function renderHub(root: HTMLElement, ctx: AppCtx, scene?: HubScene): void {
  clear(root);
  const p = ctx.profile;
  const frac = Math.max(0, Math.min(1, p.xp / xpToNext(p.level)));
  const R = 27, C = 2 * Math.PI * R;
  const badge = h('div', { class: 'lvl-badge', title: `Level ${p.level}: ${p.xp}/${xpToNext(p.level)} XP` });
  badge.innerHTML = `<svg viewBox="0 0 64 64" width="64" height="64"><defs><radialGradient id="lb" cx="40%" cy="35%"><stop offset="0" stop-color="#3a4a66"/><stop offset="1" stop-color="#121a2a"/></radialGradient></defs>
    <circle cx="32" cy="32" r="${R}" fill="url(#lb)" stroke="#0a0e16" stroke-width="7"/>
    <circle cx="32" cy="32" r="${R}" fill="none" stroke="#f0c45a" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/>
    <circle cx="32" cy="32" r="${R - 4}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="1"/></svg>`;
  badge.append(h('span', {}, String(p.level)));
  const top = h('div', { class: 'hud-top' },
    h('div', { class: 'hud-left' },
      badge,
      h('div', { class: 'hud-cur', title: 'Coins' }, coinImg(26), h('b', {}, p.coins.toLocaleString('en-US'))),
      h('div', { class: 'hud-cur gems', title: 'Gems (rare)' }, gemImg(26), h('b', {}, p.gems.toLocaleString('en-US'))),
    ),
  );
  const gear = h('button', { class: 'gear-btn', title: 'Settings', 'aria-label': 'Settings', onclick: () => openSettings(ctx) });
  gear.innerHTML = GEAR_SVG;
  top.append(gear);

  const hot: Record<Building, HTMLButtonElement> = {
    shop: h('button', { class: 'hotspot', 'aria-label': 'Shop', onclick: () => openShop(ctx) }),
    arena: h('button', { class: 'hotspot', 'aria-label': 'Arena', onclick: () => openArena(ctx) }),
    home: h('button', { class: 'hotspot', 'aria-label': 'Home', onclick: () => openHome(ctx) }),
  };
  const ready = achievementsReady(p);
  if (ready) hot.home.append(h('span', { class: 'hot-dot', title: `${ready} achievement reward${ready > 1 ? 's' : ''} to claim` }, String(ready)));
  for (const [b, el] of Object.entries(hot) as [Building, HTMLButtonElement][]) {
    el.addEventListener('mouseenter', () => { if (scene) scene.hover = b; });
    el.addEventListener('mouseleave', () => { if (scene && scene.hover === b) scene.hover = null; });
  }
  const place = () => {
    const r = hubHotspots(window.innerWidth, window.innerHeight);
    for (const [b, el] of Object.entries(hot) as [Building, HTMLButtonElement][]) Object.assign(el.style, { left: `${r[b].x}px`, top: `${r[b].y}px`, width: `${r[b].w}px`, height: `${r[b].h}px` });
  };
  place();
  if (placer) window.removeEventListener('resize', placer);
  placer = place;
  window.addEventListener('resize', place);
  root.append(top, hot.shop, hot.arena, hot.home);
}
