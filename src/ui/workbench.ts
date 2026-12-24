/**
 * Workbench: a full screen of its own, opened from Home. Three layers on a 1280x720 stage that is scaled to
 * the window: the room (SVG), the paper panel (HTML, everything in it comes from the profile) and the rat
 * blacksmith (SVG). Weapons follow an upgrade tree; masks and artifacts merge two items into one.
 */
import { getItem } from '../data/items';
import { RECIPES } from '../data/recipes';
import type { Item, Recipe } from '../data/types';
import { achievementsReady, craft, craftState, discardCrafted, usesText, usesToBuy, type Pay } from '../rpg/shop';
import { hadItem, owns } from '../rpg/progression';
import { clear, h, toast } from './dom';
import type { AppCtx } from './context';
import { renderForge } from './forge';
import { homeNav, type HomeTab } from './homeNav';
import { shortestFit } from './numbers';
import { hideTip } from './widgets';
import { benchCard, cardRow, itemTip, payButtons } from './workbenchParts';
import { synth } from '../audio/synth';
import roomUrl from '../assets/workbench/room.svg?url';
import smithSvg from '../assets/workbench/blacksmith.svg?raw';

const MATERIALS = ['scrap', 'powder', 'wire', 'hide', 'oil', 'toxin', 'crystal', 'ember', 'storm', 'core'];
type Tab = 'weapon' | 'mask' | 'artifact' | 'forge' | 'materials';
const TABS: [Tab, string][] = [['weapon', 'WEAPONS'], ['mask', 'MASKS'], ['artifact', 'ARTIFACTS'], ['forge', 'FORGE'], ['materials', 'RESOURCES']];

/** Items of a category that start an upgrade path (the main input of a recipe, not crafted themselves). */
export function upgradeRoots(cat: string): string[] {
  const outputs = new Set(RECIPES.map((r) => r.output));
  const seen: string[] = [];
  for (const r of RECIPES) { const id = r.inputs[0]; if (!outputs.has(id) && getItem(id)?.category === cat && !seen.includes(id)) seen.push(id); }
  return seen;
}

/** Columns of the upgrade tree that starts at `root`: column 0 is the root, then every step it leads to. */
export function upgradeColumns(root: string): { id: string; from: string; recipe: Recipe | null }[][] {
  const cols: { id: string; from: string; recipe: Recipe | null }[][] = [[{ id: root, from: '', recipe: null }]];
  const placed = new Set([root]);
  while (cols.length < 6) {
    const next: { id: string; from: string; recipe: Recipe | null }[] = [];
    for (const n of cols[cols.length - 1]) for (const r of RECIPES) if (r.inputs[0] === n.id && !placed.has(r.output)) { placed.add(r.output); next.push({ id: r.output, from: n.id, recipe: r }); }
    if (!next.length) break;
    cols.push(next);
  }
  return cols;
}

/** The weapon the player has now on the path that starts at `root` (the root itself if nothing was upgraded). */
export function pathTip(inventory: AppCtx['profile']['inventory'], root: string): string {
  let id = root;
  for (let i = 0; i < 6 && inventory[id]?.replacedBy; i++) id = inventory[id].replacedBy!;
  return id;
}

const from = (id: string): Recipe[] => RECIPES.filter((r) => r.inputs[0] === id);

/** `onClose` gets the Home screen the player picked, or nothing for the close button. `weapon` = the upgrade path to show first. */
export function openWorkbench(ctx: AppCtx, onClose: (to?: HomeTab) => void, weapon?: string): void {
  let tab: Tab = 'weapon';
  const picked: Partial<Record<Tab, string>> = weapon ? { weapon } : {};
  let branch: string | null = null; // chosen upgrade when a weapon can go two ways
  let scroll: Partial<Record<Tab, number>> = {};

  const level = h('b', { class: 'wbs-level', title: 'Level' }), coins = h('b', { class: 'wbs-coins', title: 'Coins' }), gems = h('b', { class: 'wbs-gems', title: 'Gems' });
  const paper = h('div', { class: 'wbs-paper' });
  const strip = h('div', { class: 'wbs-tabs', role: 'tablist' });
  const nav = h('div', {});
  const smith = document.importNode(new DOMParser().parseFromString(smithSvg, 'image/svg+xml').documentElement, true);
  smith.setAttribute('class', 'wbs-smith');
  const stage = h('div', { class: 'wbs' },
    h('img', { class: 'wbs-room', src: roomUrl, alt: '' }),
    h('div', { class: 'wbs-hud' }, level, coins, gems),
    nav,
    h('button', { class: 'wbs-close', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => close() }),
    h('div', { class: 'wbs-panel' }, paper, strip),
    smith);
  stage.querySelector('.wbs-close')!.innerHTML = '<svg viewBox="0 0 28 28" fill="none" stroke-linecap="round"><path d="M5 5L23 23M23 5L5 23" stroke="#2a1a2e" stroke-width="12"/><path d="M5 5L23 23M23 5L5 23" stroke="#fff" stroke-width="6"/></svg>';
  const root = h('div', { class: 'wbs-screen', role: 'dialog', 'aria-label': 'Workbench' }, stage);

  // ---- window ----
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight;
    const tall = W / H < 1.2; // upright phone or tablet: fill the width with the panel, the blacksmith stands below it
    const s = tall ? Math.min(W / 900, H / 1230) : Math.min(W / 1280, H / 720);
    const x = tall ? (W - 860 * s) / 2 - 124 * s : (W - 1280 * s) / 2;
    const y = tall ? (H - 1200 * s) / 2 : (H - 720 * s) / 2;
    stage.classList.toggle('tall', tall);
    stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    // the window's corners in stage units: the counters and the close button sit there
    for (const [k, v] of Object.entries({ left: -x / s, top: -y / s, right: 1280 - (W - x) / s, w: W / s, h: H / s })) stage.style.setProperty(`--${k}`, `${v}px`);
  };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  const close = (to?: HomeTab) => { hideTip(); root.remove(); window.removeEventListener('resize', fit); document.removeEventListener('keydown', esc, true); onClose(to); };

  // ---- drawing ----
  const S = 122;
  const title = (t: string) => h('h2', { class: 'wbs-title' }, t);
  const at = <T extends HTMLElement>(el: T, x: number, y: number): T => { el.style.left = `${x}px`; el.style.top = `${y}px`; return el; };
  const node = (id: string, x: number, cy: number, o: Parameters<typeof benchCard>[1] = {}, note = '') => {
    const it = getItem(id)!;
    return at(benchCard(it, { tip: () => itemTip(it, note), ...o }), x, cy - S / 2);
  };
  const lines = (d: string) => {
    const el = h('div', { class: 'wbs-lines' });
    el.innerHTML = `<svg fill="none" stroke-linejoin="round"><path d="${d}" stroke="#a98260" stroke-width="16" transform="translate(0 3)"/><path d="${d}" stroke="#d8b985" stroke-width="14"/></svg>`;
    return el;
  };
  const says = (text: string) => h('button', { class: 'wbs-btn wbs-says', disabled: true }, h('span', {}, text));

  /** What to press for a recipe: the two prices, or the one thing that is missing. */
  const action = (r: Recipe): HTMLElement[] => {
    const st = craftState(ctx.profile, r.id);
    const weapon = getItem(r.output)!.category === 'weapon';
    if (st === 'level') return [says(`LEVEL ${r.requiredLevel}`)];
    if (st === 'inputs') return [says(weapon ? 'BUY IT IN THE SHOP' : 'YOU NEED BOTH')];
    if (st === 'uses') { const [have, max] = usesToBuy(ctx.profile, r.id)!; return [says(`BUY ALL USES IN THE SHOP ${have}/${max}`)]; }
    if (st === 'branch') return [says('OTHER PATH TAKEN')];
    if (st === 'owned') return [says('ALREADY MADE')];
    return payButtons(ctx.profile, r.coins, (pay) => make(r, pay));
  };
  const make = (r: Recipe, pay: Pay) => {
    const res = craft(ctx.profile, r.id, pay);
    if (!res.ok) { toast(res.msg, 'bad'); return; }
    ctx.save();
    branch = null;
    hideTip();
    // the hammer falls twice, then the new item shows
    paper.classList.add('busy');
    smith.classList.remove('swing'); void smith.getBoundingClientRect(); smith.classList.add('swing');
    synth.play('anvil');
    setTimeout(() => synth.play('anvil'), 380);
    setTimeout(() => { smith.classList.remove('swing'); synth.play('win'); toast(res.msg, 'ok'); if (root.isConnected) draw(); }, 800);
  };
  /** Take a crafted weapon apart again: asks for a second press, because the price is not paid back. */
  const undo = (id: string) => {
    const b = h('button', { class: 'wbs-btn wbs-undo', onclick: () => {
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'SURE?'; return; }
      const res = discardCrafted(ctx.profile, id);
      toast(res.msg, res.ok ? 'ok' : 'bad');
      if (res.ok) ctx.save();
      branch = null;
      draw();
    } }, 'DISCARD');
    b.title = `Throw away ${getItem(id)!.name} and get the weapon it was made from back. The price is not refunded.`;
    return b;
  };

  const drawTree = (rootId: string) => {
    const p = ctx.profile;
    const has = hadItem(p, rootId);
    const now = pathTip(p.inventory, rootId);
    const made = RECIPES.find((r) => r.output === now);
    const next = from(now);
    const lvl = (r: Recipe) => `Requires level ${r.requiredLevel}.`;
    const own = has ? `You have ${usesText(getItem(now)!, p)} per battle.` : 'Buy it in the Shop first.';
    paper.append(title(`Upgrade: ${getItem(now)!.name}`));
    if (next.length > 1) {
      // two ways to go: pick one, the prices are beside it
      const pick = next.find((r) => r.output === branch) ?? next.find((r) => craftState(p, r.id) === 'ok') ?? next[0];
      const ys = [100, 266];
      paper.append(lines(ys.map((y) => `M188 183H309V${y}H430`).join('')), node(now, 66, 183, {}, own));
      next.forEach((r, i) => paper.append(node(r.output, 430, ys[i], { selected: r === pick, locked: craftState(p, r.id) === 'level', onclick: () => { branch = r.output; draw(); } }, lvl(r))));
      paper.append(at(h('div', { class: 'wbs-actions stack' }, ...action(pick)), 580, ys[next.indexOf(pick)] - 69));
    } else if (next.length) {
      const r = next[0], later = from(r.output);
      const x = later.length ? [66, 326] : [233, 493], ys = later.length > 1 ? [100, 266] : [183];
      paper.append(lines(`M${x[0] + S} 183H${x[1]}` + later.map((_, i) => `M${x[1] + S} 183H616V${ys[i]}H670`).join('')),
        node(now, x[0], 183, { locked: !has }, own),
        node(r.output, x[1], 183, { selected: true, locked: !has }, lvl(r)),
        ...later.map((l, i) => node(l.output, 670, ys[i], { locked: true }, lvl(l))),
        at(h('div', { class: 'wbs-actions under' }, ...action(r)), x[1] + S / 2, 262));
    } else if (made) {
      // end of the path
      const ways = from(made.inputs[0]);
      const ys = ways.length > 1 ? [100, 266] : [183];
      paper.append(lines(ys.map((y) => `M188 183H309V${y}H430`).join('')), node(made.inputs[0], 66, 183, {}, 'Upgraded.'),
        ...ways.map((r, i) => (r === made ? node(now, 430, ys[i], { selected: true }, own) : node(r.output, 430, ys[i], { locked: true }, `Discard ${getItem(now)!.name} to take this path.`))),
        at(h('div', { class: 'wbs-actions stack' }, says('FULLY UPGRADED'), undo(now)), 580, ys[ways.indexOf(made)] - 61));
      return;
    }
    if (made) paper.append(at(undo(now), 66, 262));
  };

  const drawMerge = (r: Recipe) => {
    const p = ctx.profile;
    const made = hadItem(p, r.output);
    const st = craftState(p, r.id);
    const ys = [136, 294], mid = 215; // lower than the trees: the title sits above the first item
    paper.append(title(`Craft: ${getItem(r.output)!.name}`), lines(ys.map((y) => `M188 ${y}H309V${mid}H430`).join('')));
    r.inputs.forEach((id, i) => {
      const x = getItem(id)!, ok = owns(p, id) || made;
      const where = made ? 'Melted into the new one.' : ok ? 'You own it.' : x.shopHidden ? (RECIPES.some((q) => q.output === id) ? 'Make it here first.' : 'Boss trophy.') : `Buy it in the Shop (level ${x.requiredLevel}).`;
      paper.append(node(id, 66, ys[i], { locked: !ok }, where));
    });
    paper.append(node(r.output, 430, mid, { selected: true, locked: st === 'inputs' || st === 'level' }, `Keeps the stats of both, 15% stronger. Both originals are used up. Requires level ${r.requiredLevel}.`),
      at(h('div', { class: 'wbs-actions stack' }, ...action(r)), 580, mid - (st === 'ok' || st === 'funds' ? 69 : 31)));
  };

  const drawResources = () => {
    const p = ctx.profile;
    paper.append(title('Resources'), h('div', { class: 'wbs-res' }, ...MATERIALS.map((id) => {
      const it = getItem(id)!, n = p.materials[id] ?? 0;
      return h('div', { class: `wbs-res-item ${n ? '' : 'none'}` }, benchCard(it, { badge: String(n), tip: () => itemTip(it) }), h('span', {}, it.name));
    })), h('p', { class: 'wbs-hint' }, 'Found in supply crates during fights. Used in the Forge.'));
  };

  const addRow = (items: { it: Item; id: string; locked: boolean; badge?: string }[], id: string) => {
    const row = cardRow(items.map((x) => benchCard(x.it, { selected: x.id === id, locked: x.locked, badge: x.badge, label: x.it.name, tip: () => h('div', {}, h('b', {}, x.it.name)), onclick: () => { picked[tab] = x.id; branch = null; draw(); } })),
      items.findIndex((x) => x.id === id), scroll[tab] ?? null);
    paper.append(row.el);
    row.settle();
  };

  const draw = () => {
    hideTip();
    const p = ctx.profile;
    const old = paper.querySelector('.wbs-strip');
    if (old && paper.dataset.tab === tab) scroll[tab] = old.scrollLeft;
    level.textContent = String(p.level);
    shortestFit(coins, p.coins, 78);
    shortestFit(gems, p.gems, 54);
    nav.replaceChildren(homeNav('workbench', achievementsReady(p), close)); // crafting can complete an achievement
    clear(strip);
    for (const [id, label] of TABS) strip.append(h('button', { class: `wbs-tab ${id === tab ? 'on' : ''}`, role: 'tab', 'data-tab': id, 'aria-selected': String(id === tab), onclick: () => { tab = id; branch = null; draw(); } }, label));
    clear(paper);
    paper.classList.remove('busy');
    paper.dataset.tab = tab;
    if (tab === 'materials') return drawResources();
    if (tab === 'forge') return renderForge(paper, ctx, draw, (items, id, pick) => {
      picked.forge = id;
      const row = cardRow(items.map((x) => benchCard(x.it, { selected: x.it.id === id, badge: x.badge, tip: () => h('div', {}, h('b', {}, x.it.name)), onclick: () => pick(x.it.id) })), items.findIndex((x) => x.it.id === id), scroll.forge ?? null);
      paper.append(row.el); row.settle();
    });
    if (tab === 'weapon') {
      const roots = upgradeRoots('weapon');
      const id = picked.weapon ??= roots.find((r) => from(pathTip(p.inventory, r)).some((q) => craftState(p, q.id) === 'ok')) ?? roots.find((r) => hadItem(p, r)) ?? roots[0];
      drawTree(id);
      return addRow([...roots].sort((a, b) => Number(hadItem(p, b)) - Number(hadItem(p, a))).map((r) => ({ id: r, it: getItem(pathTip(p.inventory, r))!, locked: !hadItem(p, r) })), id);
    }
    const recipes = RECIPES.filter((r) => getItem(r.output)?.category === tab);
    const id = picked[tab] ??= (recipes.find((r) => craftState(p, r.id) === 'ok') ?? recipes[0]).output;
    drawMerge(recipes.find((r) => r.output === id)!);
    addRow(recipes.map((r) => ({ id: r.output, it: getItem(r.output)!, locked: !hadItem(p, r.output) && !['ok', 'funds'].includes(craftState(p, r.id)) })), id);
  };

  document.getElementById('ui')!.append(root);
  window.addEventListener('resize', fit);
  document.addEventListener('keydown', esc, true);
  fit();
  draw();
  document.fonts?.ready.then(() => { if (root.isConnected) { shortestFit(coins, ctx.profile.coins, 78); shortestFit(gems, ctx.profile.gems, 54); } });
}
