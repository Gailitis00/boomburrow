/**
 * Workbench: first pick the weapon, mask or artifact you want to upgrade, then its upgrade path opens
 * as a blueprint tree (left to right). Click a step to see what it needs and craft it.
 * Input items are kept; only materials (from supply crates) and coins are spent.
 */
import { getItem } from '../data/items';
import { RECIPES } from '../data/recipes';
import type { Item, Recipe } from '../data/types';
import { craft, craftState, discardCrafted, usesText } from '../rpg/shop';
import { hadItem, owns } from '../rpg/progression';
import { clear, h, tabs, toast } from './dom';
import { iconURL } from '../render/icons';
import type { AppCtx } from './context';
import { renderForge } from './forge';
import { coinImg, damageEl, damageText, hideTip, showTip, statBlockEl } from './widgets';
import { smithyScene, type HookNeed } from './smithy';

const MATERIALS = ['scrap', 'powder', 'wire', 'hide', 'oil', 'toxin', 'crystal', 'ember', 'storm', 'core'];
type Tab = 'weapon' | 'mask' | 'artifact' | 'forge' | 'materials';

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

export function renderWorkbench(host: HTMLElement, ctx: AppCtx): void {
  tabs<Tab>(host, [['weapon', 'Weapons'], ['mask', 'Masks'], ['artifact', 'Artifacts'], ['forge', 'Forge'], ['materials', 'Materials']], 'weapon', (tab, panel) => {
    if (tab === 'materials') return renderMaterials(panel, ctx);
    if (tab === 'forge') return renderForge(panel, ctx);
    if (tab === 'mask' || tab === 'artifact') return renderMerges(panel, ctx, tab);
    const pick = () => {
      hideTip();
      clear(panel);
      const p = ctx.profile;
      const roots = upgradeRoots(tab);
      panel.append(
        h('p', { class: 'hint wb-lead' }, `Choose ${tab === 'weapon' ? 'a weapon' : tab === 'mask' ? 'a mask' : 'an artifact'} to see how it can be upgraded.`),
        h('div', { class: 'wb-pick' }, ...roots.map((id) => {
          const it = getItem(id)!;
          const steps = upgradeColumns(id).flat().length - 1;
          const have = hadItem(p, id);
          const el = h('button', { class: `wb-item ${have ? 'have' : 'locked'}`, onclick: () => openTree(id) },
            h('div', { class: 'wb-pic' }, h('img', { src: iconURL(it, 128), alt: '' }), have ? '' : lockEl()), h('b', {}, it.name), h('small', {}, `${steps} upgrade${steps === 1 ? '' : 's'}${have ? '' : ' · not owned'}`));
          if (it.weapon) { el.addEventListener('mousemove', (e) => showTip(e, h('div', {}, h('b', {}, it.name), damageEl(it)))); el.addEventListener('mouseleave', hideTip); }
          return el;
        })),
      );
    };
    const openTree = (root: string) => {
      hideTip();
      clear(panel);
      const board = h('div', { class: 'bp-board big' });
      panel.append(
        h('div', { class: 'wb-head' }, h('button', { class: 'btn', onclick: pick }, '← Back'), h('b', {}, `${getItem(root)!.name}: upgrade path`), h('small', { class: 'wb-tip' }, 'Click a weapon to take it to the anvil.')),
        board,
      );
      const p = ctx.profile;
      const cols = upgradeColumns(root);
      const grid = h('div', { class: 'bp-cols' });
      const nodes = new Map<string, HTMLElement>();
      for (const col of cols) {
        grid.append(h('div', { class: 'bp-col' }, ...col.map((n) => {
          const it = getItem(n.id)!;
          const have = hadItem(p, n.id);
          const st = n.recipe ? craftState(p, n.recipe.id) : have ? 'owned' : 'inputs';
          const el = h('button', { class: `bp-node ${have ? 'have' : st === 'ok' ? 'ready' : st === 'branch' ? 'locked branch' : 'locked'}`, title: it.weapon ? `${it.name}\nDamage: ${damageText(it)}` : it.name, onclick: () => anvil(root, n.id) },
            h('div', { class: 'wb-pic' }, h('img', { src: iconURL(it, 128), alt: '' }), have ? '' : lockEl()), h('small', {}, it.name),
            st === 'ok' ? h('span', { class: 'ready-tag' }, 'Ready') : st === 'branch' ? h('span', { class: 'ready-tag off' }, 'Other path') : '');
          nodes.set(n.id, el);
          return el;
        })));
      }
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'bp-lines');
      board.append(svg, grid);
      requestAnimationFrame(() => {
        const b = board.getBoundingClientRect();
        svg.setAttribute('width', String(b.width)); svg.setAttribute('height', String(b.height));
        for (const col of cols) for (const n of col) {
          if (!n.from) continue;
          const a = nodes.get(n.from)!.getBoundingClientRect(), c = nodes.get(n.id)!.getBoundingClientRect();
          const x1 = a.right - b.left, y1 = a.top + a.height / 2 - b.top, x2 = c.left - b.left, y2 = c.top + c.height / 2 - b.top, mx = (x1 + x2) / 2;
          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('d', `M${x1},${y1} H${mx} V${y2} H${x2}`);
          path.setAttribute('class', hadItem(p, n.id) ? 'on' : '');
          svg.append(path);
        }
      });
    };
    // the anvil screen for one weapon of the path
    const anvil = (root: string, id: string) => {
      hideTip();
      clear(panel);
      const p = ctx.profile;
      const it = getItem(id)!;
      panel.append(h('div', { class: 'wb-head' }, h('button', { class: 'btn', onclick: () => openTree(root) }, '← Blueprint'), h('b', {}, it.name)));
      const info: (HTMLElement | string)[] = [h('p', { class: 'small' }, describe(it, p)), damageEl(it)];
      const r = RECIPES.find((x) => x.output === id);
      if (!r) {
        info.push(h('p', { class: 'small' }, hadItem(p, id) ? 'This is where the path starts.' : `Buy ${it.name} in the Shop to start this path.`));
        panel.append(smithyScene({ itemImg: iconURL(it, 192), title: it.name, info, needs: [], button: hadItem(p, id) ? 'Start of the path' : 'Buy it in the Shop', canCraft: false, onCraft: () => {} }));
        return;
      }
      info.push(h('p', { class: 'small' }, 'Upgrading replaces the previous weapon and keeps its uses per battle. Only one branch of a path can be forged at a time.'));
      const st = craftState(p, r.id);
      const label = { ok: 'Forge it!', owned: 'Already forged', branch: 'Other path taken', level: `Needs level ${r.requiredLevel}`, inputs: 'Needs the previous weapon', materials: 'Needs materials', coins: 'Needs coins' }[st];
      // the weapon blocking this branch (the other path), or this one if it was forged: either can be thrown away
      const toDiscard = st === 'branch' ? p.inventory[r.inputs[0]]?.replacedBy : st === 'owned' ? id : undefined;
      let extra: HTMLElement | undefined;
      if (toDiscard) {
        const name = getItem(toDiscard)!.name;
        let armed = false;
        extra = h('button', { class: 'btn small discard-btn', onclick: () => {
          if (!armed) { armed = true; extra!.textContent = `Click again to throw away ${name}`; return; }
          const res = discardCrafted(p, toDiscard); toast(res.msg, res.ok ? 'ok' : 'bad'); if (res.ok) ctx.save(); anvil(root, id);
        } }, st === 'branch' ? `Discard ${name} to forge this` : `Discard ${name}`);
      }
      panel.append(smithyScene({ itemImg: iconURL(it, 192), title: it.name, info, needs: recipeNeeds(p, r, true), button: label, canCraft: st === 'ok', locked: st === 'level' || st === 'branch', extra,
        onCraft: () => { const res = craft(p, r.id); toast(res.msg, res.ok ? 'ok' : 'bad'); if (res.ok) ctx.save(); anvil(root, id); } }));
    };
    pick();
  });
}

/**
 * Masks and artifacts: pick the item you want to make; it shows the two items you need to own
 * (both are merged into it), plus coins and level. No upgrade tree.
 */
function renderMerges(panel: HTMLElement, ctx: AppCtx, cat: 'mask' | 'artifact'): void {
  const recipes = RECIPES.filter((r) => getItem(r.output)?.category === cat);
  const grid = () => {
    hideTip();
    clear(panel);
    const p = ctx.profile;
    panel.append(
      h('p', { class: 'hint wb-lead' }, `Choose the ${cat} you want to make to see which two items it needs.`),
      h('div', { class: 'wb-pick' }, ...recipes.map((r) => {
        const it = getItem(r.output)!;
        const have = hadItem(p, it.id);
        const st = craftState(p, r.id);
        const el = h('button', { class: `wb-item ${have ? 'have' : 'locked'}`, onclick: () => open(r) },
          h('div', { class: 'wb-pic' }, h('img', { src: iconURL(it, 128), alt: '' }), have ? '' : lockEl()), h('b', {}, it.name),
          h('small', {}, have ? 'Made' : st === 'ok' ? 'Ready to make' : r.inputs.map((x) => getItem(x)!.name).join(' + ')));
        el.addEventListener('mousemove', (e) => showTip(e, h('div', {}, h('b', {}, it.name), statBlockEl(it.stats), it.passiveEffect ? h('div', { class: 'passive' }, it.passiveEffect.text) : '')));
        el.addEventListener('mouseleave', hideTip);
        return el;
      })),
    );
  };
  const open = (r: Recipe) => {
    hideTip();
    clear(panel);
    const p = ctx.profile;
    const out = getItem(r.output)!;
    const made = hadItem(p, out.id);
    const st = craftState(p, r.id);
    const inputs = r.inputs.map((id) => {
      const x = getItem(id)!;
      const ok = owns(p, id) || made;
      const where = x.shopHidden ? (RECIPES.some((rr) => rr.output === id) ? 'Make it here first' : 'Boss trophy') : `Buy in the Shop (level ${x.requiredLevel})`;
      return h('div', { class: `mg-in ${ok ? 'ok' : 'no'}` },
        h('div', { class: 'wb-pic' }, h('img', { src: iconURL(x, 128), alt: '' }), ok ? '' : lockEl()),
        h('b', {}, x.name), statBlockEl(x.stats), x.passiveEffect ? h('small', { class: 'passive' }, x.passiveEffect.text) : '',
        h('span', { class: 'st' }, ok ? (made ? 'Used' : '✓ You own it') : where));
    });
    void inputs;
    const levelOk = p.level >= r.requiredLevel;
    const button: (HTMLElement | string)[] = st === 'owned' ? ['Already forged'] : !levelOk ? [`Level ${r.requiredLevel} required`]
      : st === 'inputs' ? ['You need both items'] : st === 'branch' ? ['Not available'] : [coinImg(26), ` ${r.coins.toLocaleString('en-US')} coins`];
    panel.append(
      h('div', { class: 'wb-head' }, h('button', { class: 'btn', onclick: grid }, '← Back'), h('b', {}, `Forge ${out.name}`)),
      smithyScene({ itemImg: iconURL(out, 256), title: out.name,
        info: [h('p', { class: 'small' }, 'The two items on the hooks are melted into this one: it keeps both of their stats, 15% stronger. Both originals are used up.'), statBlockEl(out.stats), out.passiveEffect ? h('div', { class: 'passive' }, out.passiveEffect.text) : ''],
        needs: recipeNeeds(p, r, false), button, canCraft: st === 'ok', locked: !levelOk,
        onCraft: () => { const res = craft(p, r.id); toast(res.msg, res.ok ? 'ok' : 'bad'); if (res.ok) ctx.save(); open(r); } }),
    );
  };
  grid();
}

/** Everything a recipe needs, as tags hanging on the smithy hooks. */
function recipeNeeds(p: AppCtx['profile'], r: Recipe, full: boolean): HookNeed[] {
  const made = hadItem(p, r.output);
  const out: HookNeed[] = r.inputs.map((iid) => { const x = getItem(iid)!; return { img: iconURL(x, 72), label: x.name, amount: owns(p, iid) || made ? '✓' : '✗', ok: owns(p, iid) || made }; });
  for (const [m, n] of Object.entries(r.materials)) { const x = getItem(m)!; const have = p.materials[m] ?? 0; out.push({ img: iconURL(x, 72), label: x.name, amount: `${have}/${n}`, ok: have >= n || made }); }
  if (!full) return out;
  out.push({ icon: coinImg(30), label: 'Coins', amount: String(r.coins), ok: p.coins >= r.coins || made });
  out.push({ icon: h('span', { class: 'hook-star' }, '★'), label: 'Level', amount: String(r.requiredLevel), ok: p.level >= r.requiredLevel });
  return out;
}

/** Big gold padlock drawn over the greyed-out picture of an item you don't own yet. */
function lockEl(): HTMLElement {
  const el = h('div', { class: 'big-lock' });
  el.innerHTML = `<svg viewBox="0 0 64 64"><defs><linearGradient id="lkb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe58a"/><stop offset=".5" stop-color="#e8b430"/><stop offset="1" stop-color="#a8721a"/></linearGradient>
    <linearGradient id="lks" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a7f86"/><stop offset=".35" stop-color="#e8ecf0"/><stop offset="1" stop-color="#5a5f66"/></linearGradient></defs>
    <path d="M20 30 V21 a12 12 0 0 1 24 0 V30" fill="none" stroke="#2a1c0c" stroke-width="10" stroke-linecap="round"/>
    <path d="M20 30 V21 a12 12 0 0 1 24 0 V30" fill="none" stroke="url(#lks)" stroke-width="6" stroke-linecap="round"/>
    <rect x="11" y="28" width="42" height="30" rx="6" fill="url(#lkb)" stroke="#2a1c0c" stroke-width="3"/>
    <rect x="15" y="31" width="34" height="4" rx="2" fill="rgba(255,255,255,.55)"/>
    <circle cx="32" cy="42" r="4.5" fill="#3a2410"/><path d="M30 44 h4 l1.5 8 h-7z" fill="#3a2410"/></svg>`;
  return el;
}

function describe(it: Item, p: AppCtx['profile']): string {
  if (it.weapon) {
    if (owns(p, it.id) || it.weapon.uses === -1) return `${it.description} (${usesText(it, p)} per battle)`;
    const prev = RECIPES.find((r) => r.output === it.id)?.inputs[0];
    return prev ? `${it.description} (keeps the uses per battle of your ${getItem(prev)!.name})` : it.description;
  }
  return it.passiveEffect?.text ?? it.description;
}

function renderMaterials(host: HTMLElement, ctx: AppCtx): void {
  const p = ctx.profile;
  host.append(h('div', { class: 'mat-grid' }, ...MATERIALS.map((id) => {
    const it = getItem(id)!;
    const n = p.materials[id] ?? 0;
    return h('div', { class: `mat-card ${n ? '' : 'none'}` }, h('img', { src: iconURL(it, 128), alt: '' }), h('b', {}, it.name), h('div', { class: 'count' }, `× ${n}`), h('small', {}, it.description));
  })), h('p', { class: 'hint' }, 'Supply crates have a small chance to drop at the start of any turn. Walk into one to collect it before an enemy smashes it.'));
}
