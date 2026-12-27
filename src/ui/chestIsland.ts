/**
 * The Chest Island on the main menu, in one of three states: locked (dark, chained, its bridge raised), unlocking (played once,
 * the first time the menu opens at CHESTS.unlockLevel) and unlocked (opens the Chest Cave; a badge counts the unopened keys).
 * The drawing is src/assets/chests/island.svg, in the menu's own 1920x1080 units. The island has a layer of its own, so it can
 * move without repainting the village; its bridge stays in the scene, behind the Arena's things.
 */
import { CHESTS } from '../data/chestSettings';
import { chestsUnlocked, keyCount } from '../rpg/chests';
import { keyArt } from '../render/chestKey';
import { synth } from '../audio/synth';
import { Timeline, inOutSine, inQuad, linear, outBack, outCubic } from '../anim/timeline';
import { openChestCave } from './chestCave';
import type { AppCtx } from './context';
import islandSvg from '../assets/chests/island.svg?raw';

const LOCKED_TEXT = `Unlocks at level ${CHESTS.unlockLevel}`;
const HINGE = '465px 425px', RAISED = -100;
const LOCK = { x: 291, y: 400 }, CAVE = { x: 291, y: 400 };

export const ISLAND_CSS = `
.hub-island { position: fixed; inset: 0; width: 100%; height: 100%; display: block; z-index: 0; pointer-events: none !important; }
#ui.hub > .hub-island { pointer-events: none; }
#ci-island { pointer-events: auto; cursor: pointer; outline: none; transition: filter .2s; }
#ci-island:hover, #ci-island:focus-visible { filter: brightness(1.15) drop-shadow(0 0 10px rgba(255,220,140,.7)); }
#ci-island.locked { filter: brightness(.8) saturate(.85); }
#ci-island.locked:hover, #ci-island.locked:focus-visible { filter: brightness(.92) saturate(.9); }
#ci-island.locked .ci-light { opacity: 0; }
#ci-island.no { animation: ci-no .35s; }
@keyframes ci-no { 20%, 60% { transform: translateX(-5px); } 40%, 80% { transform: translateX(5px); } }
.hub-island.keys { animation: ci-bob 2.2s ease-in-out infinite; }
@keyframes ci-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-.55vmin); } }
.ci-aura { animation: ci-aura 2.2s ease-in-out infinite; pointer-events: none; }
@keyframes ci-aura { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
.ci-badge { transform-box: fill-box; transform-origin: 50% 100%; animation: ci-badge 1.1s ease-in-out infinite; pointer-events: none; }
@keyframes ci-badge { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-9px) scale(1.05); } }
.ci-bubble { opacity: 0; transition: opacity .15s; pointer-events: none; }
.ci-bubble.on { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .hub-island, .ci-aura, .ci-badge, #ci-island.no { animation: none !important; } }
`;

const TEXT = 'text-anchor="middle" dominant-baseline="central" font-family="\'Lilita One\', \'Baloo 2\', \'Arial Rounded MT Bold\', sans-serif" stroke="#2a1a2e" paint-order="stroke" stroke-linejoin="round"';
const group = (svg: string): SVGGElement => {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg"><g>${svg}</g></svg>`, 'image/svg+xml');
  return document.importNode(doc.documentElement.firstElementChild!, true) as unknown as SVGGElement;
};

export interface Island { /** the island's own layer, to go between the scene and the moving bits */ layer: SVGSVGElement; /** plays the unlocking if it is due; call it when nothing covers the menu */ ready: () => void }

/** Builds the island for `scene` (the menu's SVG) and puts texts that belong on top into `fx`. */
export function mountIsland(scene: SVGSVGElement, fx: SVGSVGElement, ctx: AppCtx): Island {
  const layer = document.importNode(new DOMParser().parseFromString(islandSvg, 'image/svg+xml').documentElement, true) as unknown as SVGSVGElement;
  layer.setAttribute('class', 'hub-island');
  layer.querySelector('title')?.remove();
  layer.prepend(group(`<style>${ISLAND_CSS}</style>`));
  const $ = <T extends SVGElement>(sel: string) => layer.querySelector<T>(sel)!;
  const island = $<SVGGElement>('#ci-island'), bridge = $<SVGGElement>('#ci-bridge'), deck = $<SVGGElement>('#ci-deck'), chains = $<SVGGElement>('#ci-chains');
  scene.getElementById('props_back')?.before(bridge);
  deck.style.transformOrigin = HINGE;
  const tilt = (deg: number) => { deck.style.transform = deg ? `rotate(${deg}deg)` : ''; };

  const bubble = group(`<path d="M129 232H453Q469 232 469 248V292Q469 308 453 308H309L291 330L273 308H129Q113 308 113 292V248Q113 232 129 232Z" fill="#fbf0d6" stroke="#2a1a2e" stroke-width="7" stroke-linejoin="round"/><path d="M121 298Q123 303 130 303H453Q462 303 464 294" fill="none" stroke="#e3cc9c" stroke-width="5"/><text x="291" y="271" ${TEXT} stroke-width="0" font-size="37" fill="#6b3f3a">${LOCKED_TEXT}</text>`);
  bubble.setAttribute('class', 'ci-bubble');
  const aura = group(`<defs><radialGradient id="ci-aura"><stop offset="0" stop-color="#b8ffcf" stop-opacity=".6"/><stop offset=".5" stop-color="#a86bff" stop-opacity=".28"/><stop offset="1" stop-color="#a86bff" stop-opacity="0"/></radialGradient></defs><ellipse cx="${CAVE.x}" cy="${CAVE.y}" rx="200" ry="170" fill="url(#ci-aura)"/>`);
  aura.setAttribute('class', 'ci-aura');
  const badge = document.createElementNS('http://www.w3.org/2000/svg', 'g');

  const drawKeys = () => {
    const n = chestsUnlocked(ctx.profile) && ctx.profile.chestIslandSeen ? keyCount(ctx.profile) : 0;
    layer.classList.toggle('keys', n > 0);
    aura.style.display = badge.style.display = n ? '' : 'none';
    const text = n > 99 ? '99+' : String(n), w = 74 + text.length * 20;
    badge.replaceChildren(group(`<g transform="translate(368 222) scale(1.3)"><rect x="${-w / 2}" y="-29" width="${w}" height="58" rx="29" fill="#e8354a" stroke="#2a1a2e" stroke-width="7"/><path d="M${-w / 2 + 24} -20H${w / 2 - 28}" stroke="#ff9a8c" stroke-width="5" stroke-linecap="round"/><g transform="translate(${-w / 2 + 33} 4) rotate(32) scale(.62)">${keyArt('epic', '-badge')}</g><text x="22" y="2" ${TEXT} stroke-width="8" font-size="38" fill="#fff">${text}</text></g>`));
    badge.setAttribute('class', 'ci-badge');
    island.setAttribute('aria-label', !chestsUnlocked(ctx.profile) ? `Chest Island. ${LOCKED_TEXT}` : `Chest Island${n ? `: ${n} key${n > 1 ? 's' : ''} to use` : ''}`);
  };

  const showLocked = (locked: boolean) => { island.classList.toggle('locked', locked); chains.style.display = locked ? '' : 'none'; tilt(locked ? RAISED : 0); };
  showLocked(!chestsUnlocked(ctx.profile) || !ctx.profile.chestIslandSeen);
  island.setAttribute('role', 'button');
  island.setAttribute('tabindex', '0');
  let hide = 0;
  const say = (on: boolean) => bubble.classList.toggle('on', on && !chestsUnlocked(ctx.profile));
  const activate = () => {
    if (chestsUnlocked(ctx.profile)) { openChestCave(ctx); return; }
    // still locked: the chains hold
    synth.play('barrel_ping');
    island.classList.remove('no'); void island.getBoundingClientRect(); island.classList.add('no');
    say(true); window.clearTimeout(hide); hide = window.setTimeout(() => say(island.matches(':hover')), 2200);
  };
  island.addEventListener('click', activate);
  island.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
  for (const [ev, on] of [['mouseenter', true], ['mouseleave', false], ['focus', true], ['blur', false]] as const) island.addEventListener(ev, () => say(on));

  layer.append(aura, badge);
  fx.append(bubble);
  drawKeys();
  const onKeys = () => { if (layer.isConnected) drawKeys(); else window.removeEventListener('chest-keys', onKeys); };
  window.addEventListener('chest-keys', onKeys);

  return {
    layer,
    ready: () => {
      if (!chestsUnlocked(ctx.profile) || ctx.profile.chestIslandSeen) return;
      ctx.profile.chestIslandSeen = true; // only ever once, even if the game is closed halfway
      ctx.save();
      unlock(layer, fx, island, tilt, () => { showLocked(false); drawKeys(); });
    },
  };
}

/** Padlock shakes and breaks, chains fall, the bridge comes down, the cave lights up, the banner. */
function unlock(layer: SVGSVGElement, fx: SVGSVGElement, island: SVGGElement, tilt: (deg: number) => void, done: () => void): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); synth.play('win'); const b = banner(); fx.append(b); window.setTimeout(() => b.remove(), 3200); return; }
  const tl = new Timeline(), padlock = layer.querySelector<SVGGElement>('#ci-padlock')!, shackle = layer.querySelector<SVGGElement>('#ci-shackle')!;
  const chains = [...layer.querySelectorAll<SVGGElement>('.ci-chain')], lights = [...layer.querySelectorAll<SVGGElement>('.ci-light')];
  for (const g of [padlock, shackle, ...chains]) { g.style.transformBox = 'fill-box'; g.style.transformOrigin = '50% 50%'; }
  shackle.style.transformOrigin = '100% 100%';

  // the padlock rattles harder and harder, then breaks
  const breakAt = 1.7;
  tl.add(0.6, breakAt - 0.6, linear, (u) => { padlock.style.transform = u < 1 ? `rotate(${Math.sin(u * 46) * (4 + u * 16)}deg) scale(${1 + u * 0.35})` : 'scale(1.35)'; });
  for (const t of [0.65, 0.95, 1.2, 1.4, 1.55]) tl.cue(t, () => synth.play('barrel_ping'));
  tl.cue(breakAt, () => { synth.play('barrel_clang'); synth.play('small_boom'); });
  sparks(tl, fx, breakAt);
  tl.add(breakAt, 0.3, outCubic, (u) => { shackle.style.transform = u ? `translateY(${-u * 16}px) rotate(${u * 55}deg)` : ''; });
  tl.add(breakAt + 0.18, 0.75, linear, (u) => { if (u) { padlock.style.transform = `translate(${u * 46}px, ${-70 * u + 230 * u * u}px) rotate(${u * 260}deg) scale(1.35)`; padlock.style.opacity = String(Math.min(1, (1 - u) * 4)); } });
  // the chains drop one after the other
  chains.forEach((c, i) => {
    const at = breakAt + 0.3 + i * 0.16;
    tl.cue(at + 0.1, () => synth.play('rope_creak'));
    tl.add(at, 0.8, linear, (u) => { if (u) { c.style.transform = `translate(${(i - 1) * 34 * u}px, ${210 * u * u}px) rotate(${(i % 2 ? -1 : 1) * 38 * u}deg)`; c.style.opacity = String(Math.min(1, (1 - u) * 3)); } });
  });
  // the bridge comes down and bounces once
  const down = breakAt + 1.05, land = down + 0.75;
  tl.cue(down, () => synth.play('rope_creak'));
  tl.add(down, 0.75, inQuad, (u) => tilt(RAISED * (1 - u)));
  tl.cue(land, () => { synth.play('rope_thunk'); synth.play('barrel_place'); });
  tl.add(land, 0.45, linear, (u) => { if (u) tilt(-9 * Math.sin(u * Math.PI) * (1 - u)); });
  // light
  const lit = land + 0.2;
  tl.cue(lit, () => { synth.play('shield'); island.style.transition = 'none'; });
  tl.add(lit, 0.9, inOutSine, (u) => { for (const l of lights) l.style.opacity = String(u); if (u) island.style.filter = `brightness(${0.8 + 0.2 * u + 0.45 * Math.sin(u * Math.PI)}) saturate(${0.85 + 0.15 * u})`; });
  const flash = group(`<defs><radialGradient id="ci-flash"><stop offset="0" stop-color="#e9ffe8"/><stop offset=".35" stop-color="#9dffb0" stop-opacity=".7"/><stop offset="1" stop-color="#b06bff" stop-opacity="0"/></radialGradient></defs><circle cx="${CAVE.x}" cy="${CAVE.y}" r="260" fill="url(#ci-flash)"/>`);
  fx.append(flash);
  tl.add(lit, 0.9, linear, (u) => { flash.style.opacity = String(Math.sin(Math.min(1, u) * Math.PI)); });
  // the banner
  const b = banner(), say = lit + 0.35;
  fx.append(b);
  b.style.transformOrigin = '960px 300px';
  tl.cue(say, () => synth.play('win'));
  tl.add(say, 0.4, linear, (u) => { b.style.opacity = String(Math.min(1, u * 4)); b.style.transform = `scale(${0.3 + 0.7 * outBack(u)})`; });
  tl.add(say + 3, 0.4, linear, (u) => { if (u) b.style.opacity = String(1 - u); });
  tl.end(() => {
    for (const g of [padlock, shackle, ...chains, ...lights, island]) for (const k of ['transform', 'opacity', 'filter', 'transition'] as const) g.style[k] = '';
    b.remove(); flash.remove(); done();
  });

  let last = performance.now();
  const step = (now: number) => {
    if (!layer.isConnected) return; // the menu was drawn again: it shows the island unlocked
    tl.advance(Math.min(0.1, (now - last) / 1000)); last = now;
    if (!tl.finished) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Sparks where the padlock breaks. */
function sparks(tl: Timeline, fx: SVGSVGElement, at: number): void {
  const N = 14, g = group(Array.from({ length: N }, (_, i) => `<path d="M0 -13L4 -4L13 0L4 4L0 13L-4 4L-13 0L-4 -4Z" fill="${i % 3 ? '#ffd75e' : '#fff6c8'}" stroke="#2a1a2e" stroke-width="3.500"/>`).join(''));
  fx.append(g);
  tl.add(at, 0.7, linear, (u) => {
    g.style.display = u > 0 && u < 1 ? '' : 'none';
    [...g.children].forEach((s, i) => { const a = (i / N) * Math.PI * 2, r = 30 + (90 + (i % 3) * 40) * outCubic(u); s.setAttribute('transform', `translate(${LOCK.x + Math.cos(a) * r} ${LOCK.y + Math.sin(a) * r * 0.85 + 90 * u * u}) rotate(${u * 200}) scale(${1.25 * (1 - u)})`); });
  });
  tl.end(() => g.remove());
}

/** Red ribbon across the sky. */
function banner(): SVGGElement {
  return group(`<g stroke="#2a1a2e" stroke-width="9" stroke-linejoin="round"><path d="M470 262H640V372H470L512 317Z" fill="#8c1d43"/><path d="M1450 262H1280V372H1450L1408 317Z" fill="#8c1d43"/><path d="M560 340L640 340V372Z" fill="#4c1030"/><path d="M1360 340L1280 340V372Z" fill="#4c1030"/><path d="M548 236Q960 206 1372 236V342Q960 312 548 342Z" fill="#d9383a"/></g><path d="M560 250Q960 220 1360 250" fill="none" stroke="#ff9a8c" stroke-width="7" stroke-linecap="round"/><path d="M556 332Q960 302 1364 332" fill="none" stroke="#8c1d43" stroke-width="9"/><text x="960" y="277" ${TEXT} stroke-width="14" font-size="63" letter-spacing="1.500" fill="#ffe07a">CHEST ISLAND UNLOCKED!</text>`);
}
