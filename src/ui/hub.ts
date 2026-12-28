/** Main menu: the 2.5D winter village (a template SVG). Buildings and the gear are the navigation. */
import { clear } from './dom';
import { xpToNext } from '../rpg/progression';
import type { AppCtx } from './context';
import { openShop } from './shop';
import { openHome } from './home';
import { openArena } from './arena';
import { openSettings } from './settings';
import { numberForms } from './numbers';
import { achievementsReady } from '../rpg/shop';
import { drawCritterBody } from '../render/critters';
import { lookReady } from '../render/svgCritters';
import { getRace } from '../data/races';
import type { CharacterLook } from '../data/types';
import { mountIsland } from './chestIsland';
import menuSvg from '../assets/main-menu.svg?raw';

const NS = 'http://www.w3.org/2000/svg';
const PLAYER_FOOT = { x: 1016, y: 606 }, PLAYER_R = 82 * 0.36; // body radius in menu units

/** Moving bits live in their own small layer on top, so the big scene is drawn once and never repainted. */
const FX_CSS = `
.hub-scene, .hub-fx { position: fixed; inset: 0; width: 100%; height: 100%; display: block; }
.hub-scene { z-index: 0; contain: strict; }
.hub-fx { z-index: 1; pointer-events: none !important; }
#ui.hub > .hub-fx { pointer-events: none; }
.hub-scene .building, .hub-scene #settings_button { transition: filter .2s; outline: none; }
.hub-scene .building:hover, .hub-scene .building:focus-visible, .hub-scene #settings_button:hover, .hub-scene #settings_button:focus-visible { filter: brightness(1.15) drop-shadow(0 0 10px rgba(255,220,140,.7)); }
.hub-fx .snow-fall { animation: hub-snow 42s linear infinite; }
@keyframes hub-snow { from { transform: translateY(-1080px); } to { transform: translateY(0); } }
.hub-fx .puff { transform-box: fill-box; transform-origin: 50% 100%; animation: hub-puff 5s ease-in infinite; }
@keyframes hub-puff { 0% { transform: translateY(18px) scale(.7); opacity: 0; } 25% { opacity: 1; } 100% { transform: translateY(-40px) scale(1.15); opacity: 0; } }
.hub-fx .flame { transform-box: fill-box; transform-origin: 50% 100%; animation: hub-flame .45s ease-in-out infinite alternate; }
@keyframes hub-flame { from { transform: scale(1, .9); } to { transform: scale(.94, 1.08); } }
.hub-fx .flag { transform-box: fill-box; transform-origin: 0 50%; animation: hub-flag 1.6s ease-in-out infinite alternate; }
@keyframes hub-flag { from { transform: scaleX(1); } to { transform: scaleX(.88) skewY(3deg); } }
.hub-fx .spark { transform-box: fill-box; transform-origin: 50% 50%; animation: hub-spark .9s ease-in-out infinite alternate; }
@keyframes hub-spark { from { transform: scale(.8) rotate(0deg); opacity: .7; } to { transform: scale(1.15) rotate(25deg); opacity: 1; } }
.hub-player { transform-box: fill-box; transform-origin: 50% 100%; animation: hub-breathe 2.4s ease-in-out infinite; }
@keyframes hub-breathe { 50% { transform: scale(1.03, .97); } }
@media (prefers-reduced-motion: reduce) { .hub-fx *, .hub-player { animation: none !important; } }
`;

let parsed: Document | null = null;
function scene(): SVGSVGElement {
  parsed ??= new DOMParser().parseFromString(menuSvg.replace(/<metadata[\s\S]*?<\/metadata>/g, ''), 'image/svg+xml');
  return document.importNode(parsed.documentElement, true) as unknown as SVGSVGElement;
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

const VALUE_SIZE = 46; // one size for every counter, letters never squeezed
const fitters: (() => void)[] = [];

/** Replace a drawn example number with a live one: the longest form that fits its panel at natural width. */
function setValue(svg: SVGSVGElement, id: string, n: number, cx: number, cy: number, maxW: number) {
  const g = svg.getElementById(id) as SVGGElement | null;
  if (!g) return;
  g.replaceChildren();
  const t = el('text', {
    x: cx, y: cy, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': VALUE_SIZE, 'font-weight': 900,
    'font-family': "'Baloo 2', 'Arial Rounded MT Bold', 'Trebuchet MS', system-ui, sans-serif",
    fill: '#fff8e2', stroke: '#2a1a2e', 'stroke-width': VALUE_SIZE * 0.2, 'paint-order': 'stroke', 'stroke-linejoin': 'round',
  }, String(n));
  g.append(t);
  const options = numberForms(n);
  fitters.push(() => {
    for (const f of options) { t.textContent = f; if (t.getComputedTextLength() <= maxW) return; }
  });
}

/** The player's own animal and gear, drawn by the game's renderer into an image standing on the arena ledge. */
function placePlayer(svg: SVGSVGElement, look: CharacterLook) {
  const g = svg.getElementById('player') as SVGGElement | null;
  if (!g) return;
  g.removeAttribute('transform');
  g.replaceChildren();
  const S = 64, W = S * 6, H = S * 5.4, fx = W / 2, fy = S * 4.6; // canvas px; feet at (fx, fy)
  const k = PLAYER_R / S;
  const img = el('image', { x: PLAYER_FOOT.x - fx * k, y: PLAYER_FOOT.y - fy * k, width: W * k, height: H * k, class: 'hub-player' });
  g.append(img);
  const paint = (tries: number) => {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d')!;
    c.translate(fx, fy);
    drawCritterBody(c, { ...look, size: S }, { facing: 1, t: 0 });
    img.setAttribute('href', cv.toDataURL());
    // SVG art, masks and shields load a moment after start-up: draw again once they are in
    if (tries > 0 && !lookReady({ ...look, size: S })) setTimeout(() => { if (img.isConnected) paint(tries - 1); }, 150);
  };
  paint(60);
}

function onActivate(node: Element | null, fn: () => void) {
  if (!node) return;
  node.addEventListener('click', fn);
  node.addEventListener('keydown', (e) => {
    const k = (e as KeyboardEvent).key;
    if (k === 'Enter' || k === ' ') { e.preventDefault(); fn(); }
  });
}

/** Snow, smoke, torches, flags and sparks move to the top layer, which has the same viewBox and fit. */
function fxLayer(svg: SVGSVGElement): SVGSVGElement {
  const fx = el('svg', { viewBox: '0 0 1920 1080', class: 'hub-fx', 'aria-hidden': 'true' });
  fx.append(el('style', {}, FX_CSS));
  const snow = svg.getElementById('snowfall');
  if (snow) {
    const fall = el('g', { class: 'snow-fall' });
    const top = snow.cloneNode(true) as SVGGElement;
    top.removeAttribute('id'); top.setAttribute('transform', 'translate(0 1080)');
    snow.removeAttribute('id');
    fall.append(snow, top);
    fx.append(fall);
  }
  const smoke = svg.getElementById('smoke');
  if (smoke) {
    smoke.querySelectorAll('.puff').forEach((p, i) => (p as SVGElement).style.animationDelay = `${-i}s`);
    fx.append(smoke);
  }
  for (const sel of ['.flag', '.flame', '.spark']) {
    svg.querySelectorAll(sel).forEach((n, i) => {
      // keep the element's place in the world: carry its ancestors' transforms along
      let t = '';
      for (let a = n.parentElement; a && a !== svg as unknown as Element; a = a.parentElement) {
        const tr = a.getAttribute('transform');
        if (tr) t = `${tr} ${t}`;
      }
      const w = el('g', t ? { transform: t } : {});
      (n as SVGElement).style.animationDelay = `${-i * 0.37}s`;
      w.append(n);
      fx.append(w);
    });
  }
  return fx;
}

/** Returns what to call once nothing covers the menu any more (the Chest Island may have an unlocking to play). */
export function renderHub(root: HTMLElement, ctx: AppCtx): () => void {
  clear(root);
  const p = ctx.profile;
  const svg = scene();
  svg.setAttribute('class', 'hub-scene');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Village: Arena, Shop, Home and Chest Island');

  fitters.length = 0;
  setValue(svg, 'level_value', p.level, 82, 85, 64);
  setValue(svg, 'coin_value', p.coins, 330, 80, 134);
  setValue(svg, 'gem_value', p.gems, 571, 80, 80);
  svg.getElementById('level_badge')?.prepend(el('title', {}, `Level ${p.level}: ${p.xp}/${xpToNext(p.level)} XP`));
  svg.getElementById('coin_counter')?.prepend(el('title', {}, `Coins: ${p.coins.toLocaleString('en-US')}`));
  svg.getElementById('gem_counter')?.prepend(el('title', {}, `Gems (rare): ${p.gems.toLocaleString('en-US')}`));

  const race = getRace(p.race);
  const player = () => placePlayer(svg, { ...race.look, mask: p.loadout.mask ?? undefined, artifact: p.loadout.artifact ?? undefined, size: 13 });
  player();
  // something worn ran out while the menu is open
  const changed = () => { if (svg.isConnected) player(); else window.removeEventListener('items-changed', changed); };
  window.addEventListener('items-changed', changed);

  onActivate(svg.getElementById('arena'), () => openArena(ctx));
  onActivate(svg.getElementById('shop'), () => openShop(ctx));
  onActivate(svg.getElementById('home'), () => openHome(ctx));
  onActivate(svg.getElementById('settings_button'), () => openSettings(ctx));

  const ready = achievementsReady(p);
  const home = svg.getElementById('home');
  if (ready && home) {
    const dot = el('g', { 'pointer-events': 'none' });
    dot.append(el('title', {}, `${ready} achievement reward${ready > 1 ? 's' : ''} to claim`),
      el('circle', { cx: 1712, cy: 770, r: 22, fill: '#e8354a', stroke: '#2a1a2e', 'stroke-width': 5 }),
      el('text', { x: 1712, y: 771, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 26, 'font-weight': 900, fill: '#fff', 'font-family': 'system-ui, sans-serif' }, String(ready)));
    home.append(dot);
  }

  const fx = fxLayer(svg), island = mountIsland(fx, ctx);
  root.append(svg, island.layer, fx);
  const fit = () => fitters.forEach((f) => f());
  fit();
  document.fonts?.ready.then(fit);
  return island.ready;
}
