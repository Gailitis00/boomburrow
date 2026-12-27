/**
 * The Chest Cave: a Home-style room with the five chests on rocky pedestals in a slight arc. A chest with a key glows and has an
 * OPEN button, a click on any chest shows what can be in it, and opening plays in the same room (chestOpening.ts).
 * The room is src/assets/chests/cave.svg, the chests and pedestals are drawn by render/chest3d.ts, the rules are in rpg/chests.ts.
 */
import { CHEST_IDS, CHESTS, type ChestId, type ChestLine } from '../data/chestSettings';
import { getItem } from '../data/items';
import { keyCount } from '../rpg/chests';
import { chestGlow, chestSvg, footprint, pedestalSvg } from '../render/chest3d';
import { keyUrl } from '../render/chestKey';
import { iconURL } from '../render/icons';
import { preloadResultSounds } from '../audio/resultSounds';
import { synth } from '../audio/synth';
import { h } from './dom';
import { shortestFit } from './numbers';
import { uiPic } from './workbenchParts';
import { playOpening, type Opening } from './chestOpening';
import type { AppCtx } from './context';
import caveUrl from '../assets/chests/cave.svg?url';
import flameUrl from '../assets/chests/flame.svg?url';

/** Where each chest stands (the middle of its base) and how large: the middle one is nearest. */
export const SPOTS: Record<ChestId, { x: number; y: number; s: number }> = {
  common: { x: 146, y: 432, s: 0.88 }, rare: { x: 388, y: 455, s: 0.96 }, epic: { x: 640, y: 482, s: 1.12 }, boss: { x: 892, y: 455, s: 0.96 }, coop: { x: 1134, y: 432, s: 0.88 },
};
/** The drawing around a chest and its pedestal, in chest units; (0, 0) is the middle of the chest's base. */
export const BOX = { x: -170, y: -225, w: 340, h: 350 };
/** The torches of the room picture (tools/chests/cave.py). */
const TORCHES = [[270, 236], [516, 214], [764, 214], [1010, 236]] as const;
const CROSS = '<svg viewBox="0 0 28 28" fill="none" stroke-linecap="round"><path d="M5 5L23 23M23 5L5 23" stroke="#2a1a2e" stroke-width="12"/><path d="M5 5L23 23M23 5L5 23" stroke="#fff" stroke-width="6"/></svg>';

export const img = (cls: string, src: string): HTMLImageElement => h('img', { class: cls, src, alt: '', draggable: 'false' });
const drawing = (cls: string, body: string): HTMLElement => {
  const el = h('div', { class: cls });
  el.innerHTML = `<svg viewBox="${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}" aria-hidden="true">${body}</svg>`;
  return el;
};

export interface CaveChest { id: ChestId; /** the whole thing on its spot */ el: HTMLElement; /** the chest alone */ body: HTMLElement; glow: HTMLElement; draw: (lid: number) => void }
/** What the opening needs from the room. */
export interface Cave {
  ctx: AppCtx; stage: HTMLElement; scene: HTMLElement; chests: Record<ChestId, CaveChest>;
  /** the counters in the header show these, which may lag behind the profile while rewards fly in */
  money: { coins: number; gems: number };
  counters: { coins: HTMLElement; gems: HTMLElement };
  /** draw keys, buttons and counters again */
  update: () => void;
  open: (id: ChestId) => void;
}

/** One line of a reward list, in words, with its picture. */
function listRow(l: ChestLine): HTMLElement[] {
  const row = (pics: HTMLElement[], text: string, cls = '', note = '') => h('li', { class: cls }, h('span', { class: 'cc-pics' }, ...pics), h('span', {}, text, note ? h('small', {}, note) : ''));
  const span = (a: number, b: number) => (a === b ? `${a}` : `${a}-${b}`);
  if (l.kind === 'coins') return [row([uiPic('ui-coin')], `${span(l.min, l.max)} coins`)];
  if (l.kind === 'gems') return [row([uiPic('ui-gem')], `${span(l.min, l.max)} ${l.max === 1 ? 'ruby' : 'rubies'}`)];
  if (l.kind === 'jackpot') return [row([uiPic('ui-coin'), uiPic('ui-gem')], `JACKPOT: ${l.coins.toLocaleString('en-US')} coins`, 'jackpot', `and ${l.gems} rubies`)];
  if (l.kind === 'exclusive') { const it = getItem(l.id)!; return [row([img('', iconURL(it, 96))], it.name, 'exclusive', `Exclusive ${it.category === 'artifact' ? 'artifact' : 'mask'}, ${CHESTS.exclusiveHours} h`)]; }
  const items = l.ids.map((id) => getItem(id)!);
  return [row(items.map((it) => img('', iconURL(it, 96))), items.map((it) => it.name).join(', '), 'weapons', 'One of these, single-use')];
}

export function openChestCave(ctx: AppCtx): void {
  if (document.querySelector('.cc-screen')) return;
  preloadResultSounds();
  let opening: Opening | null = null, listed: ChestId | null = null;
  const money = { coins: ctx.profile.coins, gems: ctx.profile.gems };

  // ---- header ----
  const keysEl = h('div', { class: 'cc-keys' });
  const coins = h('b', { title: 'Coins' }), gems = h('b', { title: 'Rubies' });
  const counters = { coins: h('div', { class: 'cc-money coins' }, uiPic('ui-coin', ''), coins), gems: h('div', { class: 'cc-money gems' }, uiPic('ui-gem', ''), gems) };
  const closeButton = h('button', { class: 'wbs-close', 'aria-label': 'Back to the main menu', title: 'Back (Esc)', onclick: () => close() });
  closeButton.innerHTML = CROSS;

  // ---- the chests ----
  const chests = {} as Record<ChestId, CaveChest>;
  CHEST_IDS.forEach((id, i) => {
    const at = SPOTS[id], glowColor = chestGlow(id);
    const body = drawing('cc-chest', chestSvg(id)), svg = body.firstElementChild!;
    const glow = h('div', { class: 'cc-glow', style: `--glow:${glowColor}` });
    const el = h('div', { class: 'cc-spot', 'data-chest': id, style: `left:${at.x + BOX.x * at.s}px;top:${at.y + BOX.y * at.s}px;width:${BOX.w * at.s}px;height:${BOX.h * at.s}px;--glow:${glowColor}` },
      drawing('cc-ped', `<g transform="translate(30 56) scale(1.15 1)"><path d="${footprint(id, 1.75)}" fill="#120b22" fill-opacity=".42"/></g>${pedestalSvg(i + 1)}<path d="${footprint(id, 1.2)}" fill="#120b22" fill-opacity=".25"/><path d="${footprint(id, 1.09)}" fill="#120b22" fill-opacity=".55"/>`),
      glow, body, h('div', { class: 'cc-lock' }, uiPic('ui-lock', '')));
    chests[id] = { id, el, body, glow, draw: (lid) => { svg.innerHTML = chestSvg(id, lid); } };
  });
  const scene = h('div', { class: 'cc-scene' }, img('wbs-room', caveUrl),
    ...TORCHES.map(([x, y], i) => h('i', { class: 'cc-flame', style: `left:${x - 120}px;top:${y - 150}px;background-image:url("${flameUrl}");animation-delay:${-i * 0.37}s` })),
    ...CHEST_IDS.map((id) => chests[id].el));

  // ---- under each chest, and the button that covers it ----
  const labels = h('div', { class: 'cc-labels' });
  const sheet = h('div', { class: 'cc-sheet', role: 'dialog' });
  sheet.style.display = 'none';
  const update = () => {
    const p = ctx.profile;
    shortestFit(coins, money.coins, 80); shortestFit(gems, money.gems, 80);
    keysEl.replaceChildren(...CHEST_IDS.map((id) => h('span', { class: p.keys[id] ? '' : 'none', title: `${CHESTS.chests[id].name} keys: ${p.keys[id]}` }, img('', keyUrl(id)), h('b', {}, String(p.keys[id])))));
    labels.replaceChildren(...CHEST_IDS.map((id) => {
      const def = CHESTS.chests[id], n = p.keys[id], at = SPOTS[id], c = chests[id];
      c.el.classList.toggle('ready', n > 0);
      return h('section', { class: `cc-label ${n ? 'ready' : ''}`, 'data-chest': id, style: `left:${at.x - 118}px;top:${at.y + 100 * at.s}px` },
        h('button', { class: 'cc-hit', style: `top:${-100 * at.s - 160 * at.s}px;height:${240 * at.s}px`, 'aria-label': `${def.name} chest: show its rewards`, onclick: () => { synth.play('click'); showList(listed === id ? null : id); } }),
        h('div', { class: 'cc-name' }, h('h2', {}, def.name), h('span', {}, img('', keyUrl(id)), `x${n}`)),
        n ? h('button', { class: 'ar-btn cc-open', 'aria-label': `Open the ${def.name} chest`, onclick: () => cave.open(id) }, 'OPEN') : h('p', {}, def.hint));
    }));
  };

  // ---- the parchment with what can be inside ----
  const showList = (id: ChestId | null) => {
    listed = id;
    sheet.style.display = id ? '' : 'none';
    for (const c of CHEST_IDS) chests[c].el.classList.toggle('picked', c === id);
    if (!id) return;
    const def = CHESTS.chests[id], at = SPOTS[id], right = at.x < 640 || id === 'epic';
    const x = h('button', { class: 'cc-x', 'aria-label': 'Close', onclick: () => showList(null) });
    x.innerHTML = CROSS;
    sheet.setAttribute('aria-label', `${def.name} chest rewards`);
    sheet.className = `cc-sheet ${right ? 'right' : 'left'}`;
    sheet.style.left = `${right ? at.x + 100 * at.s + 14 : at.x - 100 * at.s - 14 - 350}px`;
    sheet.replaceChildren(h('h3', {}, `${def.name} CHEST`), h('p', {}, '1 or 2 of these:'), h('ul', {}, ...def.list.flatMap(listRow)), x);
  };

  const stage = h('div', { class: 'wbs cc' }, scene, labels, sheet,
    h('header', { class: 'home-bar' }, img('home-bar-pic', keyUrl('epic')), h('h1', {}, 'CHEST CAVE')),
    h('div', { class: 'cc-top' }, keysEl, counters.coins, counters.gems), closeButton);
  const root = h('div', { class: 'wbs-screen cc-screen', role: 'dialog', 'aria-label': `Chest Cave, ${keyCount(ctx.profile)} keys` }, stage);
  stage.addEventListener('click', (e) => { if (listed && !(e.target as Element).closest('.cc-sheet, .cc-hit')) showList(null); });

  const cave: Cave = {
    ctx, stage, scene, chests, money, counters, update,
    open: (id) => {
      if (opening) return;
      showList(null);
      opening = playOpening(cave, id, () => { opening = null; Object.assign(money, { coins: ctx.profile.coins, gems: ctx.profile.gems }); update(); });
    },
  };

  // ---- window ----
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.min(W / 1280, H / 720), x = (W - 1280 * s) / 2, y = (H - 720 * s) / 2;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    // the window's edges in stage units: the header reaches them
    for (const [k, v] of Object.entries({ left: -x / s, top: -y / s, right: 1280 - (W - x) / s, bottom: 720 - (H - y) / s })) stage.style.setProperty(`--${k}`, `${v}px`);
  };
  const esc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (opening) opening.back(); else if (listed) showList(null); else close();
  };
  const onKeys = () => { if (!opening) update(); };
  const close = () => {
    opening?.stop(); root.remove();
    window.removeEventListener('resize', fit); window.removeEventListener('chest-keys', onKeys); document.removeEventListener('keydown', esc, true);
    ctx.refresh();
  };

  document.getElementById('ui')!.append(root);
  window.addEventListener('resize', fit); window.addEventListener('chest-keys', onKeys); document.addEventListener('keydown', esc, true);
  fit(); update();
  document.fonts?.ready.then(() => { if (!opening) update(); });
}
