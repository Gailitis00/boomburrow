/**
 * Shop: a full screen of its own, in layers on one stage that is scaled to the window: the room, the rack or shelves and
 * the shopkeeper behind the counter (SVG), the item pictures, and in HTML the tab signs, tags, prices, the paper sheet
 * with the details, and the buttons. Everything in HTML comes from the item catalog and the profile.
 * Buy-only: items unlock permanently, and every price can be paid in coins or in gems.
 */
import type { Item, Profile } from '../data/types';
import { ITEMS, isWeapon, maxUses, priceGrade, priceValue, startUses, SUBCATEGORY_LABEL } from '../data/items';
import { buy, buyState, canBuyMoreUses, canPay, compareEquip, equip, gemPrice, shopPrice, unequip, usesText, type Pay } from '../rpg/shop';
import { owns, weaponUses } from '../rpg/progression';
import { iconURL, maskURL } from '../render/icons';
import { h, toast } from './dom';
import type { AppCtx } from './context';
import { openHome } from './home';
import { shortestFit } from './numbers';
import { damageText, fmtStat, STAT_LABEL } from './widgets';
import { openWorkbench, upgradeRoots } from './workbench';
import { benchIcon, uiPic } from './workbenchParts';
import { synth } from '../audio/synth';
import shopUrl from '../assets/shop/shop.svg?url';
import roomUrl from '../assets/shop/room.svg?url';
import rackUrl from '../assets/shop/rack.svg?url';
import shelvesUrl from '../assets/shop/shelves.svg?url';
import keeperUrl from '../assets/shop/shopkeeper.svg?url';
import hookUrl from '../assets/shop/hook.svg?url';
import pedestalUrl from '../assets/shop/pedestal.svg?url';
import mannequinUrl from '../assets/wardrobe/mannequin.svg?url';

export type ShopTab = 'close_range' | 'special' | 'long_range' | 'mask' | 'artifact';
const TABS: [ShopTab, string][] = [['close_range', SUBCATEGORY_LABEL.close_range], ['special', SUBCATEGORY_LABEL.special], ['long_range', SUBCATEGORY_LABEL.long_range], ['mask', 'Masks'], ['artifact', 'Artifacts']];

const CROSS = '<svg viewBox="0 0 28 28" fill="none" stroke-linecap="round"><path d="M5 5L23 23M23 5L5 23" stroke="#2a1a2e" stroke-width="12"/><path d="M5 5L23 23M23 5L5 23" stroke="#fff" stroke-width="6"/></svg>';
const arrowSvg = (d: string, shade: string, lit: string) => `<svg viewBox="0 0 44 56" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="#7cc142" stroke="#2a1a2e" stroke-width="11"/><path d="${d}" fill="#7cc142"/><path d="${shade}" fill="#3f7d4c"/><path d="${lit}" fill="none" stroke="#c8f07a" stroke-width="4"/></svg>`;
const PREV = arrowSvg('M38 6V50L6 28Z', 'M38 34V50L12 32Z', 'M16 24L32 13'), NEXT = arrowSvg('M6 6V50L38 28Z', 'M6 40V50L38 28Z', 'M11 14V29');

const fmt = (n: number) => n.toLocaleString('en-US');
const ARROW = () => h('i', {}, '→');
const STRIP_W = 664; // width of the shelves between the posts

export const itemsFor = (t: ShopTab): Item[] => ITEMS.filter((i) => !i.shopHidden && (isWeapon(i) ? i.subCategory === t : i.category === t)).sort((a, b) => priceValue(a) - priceValue(b));

/** Two shelves. Few items get wider places; at most 4 columns (8 items) show at once, and the rest scroll in from the side. */
export function shelfLayout(count: number): { columns: number; visible: number } {
  const columns = Math.max(2, Math.ceil(count / 2));
  return { columns, visible: Math.min(4, columns) };
}

/** Uses per battle: "∞", or what you have (or would get with the first purchase) out of the most you can buy. */
export const usesBadge = (it: Item, p: Profile): string =>
  it.weapon?.uses === -1 ? '∞' : `${owns(p, it.id) ? weaponUses(p, it.id) : startUses(it)}/${maxUses(it)}`;

/** Which buttons the details sheet shows. */
export function sheetButtons(it: Item, p: Profile): { owned: boolean; upgrade: boolean; wear: 'WEAR' | 'HOLD' | 'TAKE OFF' | null; buy: 'first' | 'more' | null; level: number | null } {
  const st = buyState(p, it), owned = owns(p, it.id) || st === 'upgraded', more = canBuyMoreUses(p, it);
  const on = p.loadout.mask === it.id || p.loadout.artifact === it.id;
  return {
    owned,
    upgrade: owned && isWeapon(it) && upgradeRoots('weapon').includes(it.id),
    wear: !owned || isWeapon(it) ? null : on ? 'TAKE OFF' : it.category === 'mask' ? 'WEAR' : 'HOLD',
    buy: more ? 'more' : owned ? null : 'first',
    level: st === 'level' ? it.requiredLevel : null,
  };
}

function weaponRows(it: Item, p: Profile): [string, string][] {
  const w = it.weapon!, max = maxUses(it);
  return [
    ['Uses per battle', w.uses === -1 ? 'Unlimited' : max === 1 ? '1 (maximum)' : owns(p, it.id) ? `${weaponUses(p, it.id)} of ${max}${canBuyMoreUses(p, it) ? ' (+1 per purchase)' : ''}` : `${startUses(it)} of ${max} (+1 per purchase)`],
    ['Damage', damageText(it)],
    ['Blast radius', w.radius ? `${w.radius}px` : '-'],
    ['Wind effect', w.windFactor ? `${Math.round(w.windFactor * 100)}%` : 'None'],
    ['Ends turn', w.endsTurn ? 'Yes' : 'No'],
    ...(w.status ? [['Effect', `${w.status.id} (${w.status.turns} turn${w.status.turns > 1 ? 's' : ''})`] as [string, string]] : []),
    ...(w.cluster ? [['Bomblets', `${w.cluster.count} × ${w.cluster.damage}`] as [string, string]] : []),
    ...(w.chain ? [['Chain lightning', `${w.chain.damage} within ${w.chain.range}px`] as [string, string]] : []),
  ];
}

export function openShop(ctx: AppCtx, startTab: ShopTab = 'close_range', startItem: string | null = null): void {
  const art = (cls: string, src: string) => h('img', { class: cls, src, alt: '', draggable: 'false' });
  const svgButton = (cls: string, label: string, svg: string, onclick: () => void) => { const b = h('button', { class: cls, 'aria-label': label, title: label, onclick }); b.innerHTML = svg; return b; };
  let tab = startTab, selected = startItem;

  const coins = h('b', { title: 'Coins' }), gems = h('b', { title: 'Gems' });
  const tabs = h('div', { class: 'sp-tabs', role: 'tablist' }), display = art('sp-display', rackUrl);
  const strip = h('div', { class: 'sp-strip' }), sheet = h('div', { class: 'sp-sheet' });
  const prev = svgButton('sp-arrow', 'Previous items', PREV, () => scrollBy(-1)), next = svgButton('sp-arrow next', 'More items', NEXT, () => scrollBy(1));
  const stage = h('div', { class: 'wbs sp' },
    art('wbs-room', roomUrl), display, art('sp-keeper', keeperUrl),
    strip, prev, next, sheet,
    h('p', { class: 'sp-foot' }, 'Purchases are permanent. Better items cost more and can be used more times per battle. Materials can’t be bought: find them in supply crates during fights.'),
    h('header', { class: 'home-bar' }, art('home-bar-pic', shopUrl), h('h1', {}, 'SHOP')),
    tabs,
    h('div', { class: 'sp-money' }, h('div', {}, uiPic('ui-coin', ''), coins), h('div', {}, uiPic('ui-gem', ''), gems)),
    svgButton('wbs-close', 'Close', CROSS, () => { close(); ctx.refresh(); }));
  const root = h('div', { class: 'wbs-screen sp-screen', role: 'dialog', 'aria-label': 'Shop' }, stage);

  // ---- window ----
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.min(W / 1280, H / 720), x = (W - 1280 * s) / 2, y = (H - 720 * s) / 2;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    // the window's edges in stage units: the header reaches them
    for (const [k, v] of Object.entries({ left: -x / s, top: -y / s, right: 1280 - (W - x) / s })) stage.style.setProperty(`--${k}`, `${v}px`);
  };
  const esc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    close(); ctx.refresh();
  };
  const close = () => { root.remove(); window.removeEventListener('resize', fit); document.removeEventListener('keydown', esc, true); };
  const toWorkbench = (it: Item) => {
    close();
    openWorkbench(ctx, (to) => (to ? openHome(ctx, to) : openShop(ctx, tab, it.id)), it.id);
  };

  // ---- shelves ----
  const scrollBy = (dir: -1 | 1) => strip.scrollBy({ left: dir * STRIP_W, behavior: 'smooth' });
  let hiddenWidth = 0; // how far the shelves can scroll
  const sync = () => {
    const end = hiddenWidth;
    prev.hidden = next.hidden = end < 4;
    prev.disabled = strip.scrollLeft < 4;
    next.disabled = strip.scrollLeft > end - 4;
  };
  strip.addEventListener('scroll', sync);
  strip.addEventListener('wheel', (e) => { if (e.deltaY && !e.deltaX) { e.preventDefault(); strip.scrollBy({ left: Math.sign(e.deltaY) * STRIP_W / 4 }); } }, { passive: false });

  const picture = (it: Item): HTMLElement[] =>
    isWeapon(it) ? [art('sp-ic', benchIcon(it))]
      : it.category === 'mask' ? [art('sp-ic', mannequinUrl), art('sp-ic', maskURL(it, 280))]
        : [art('sp-pedestal', pedestalUrl), art('sp-ic', iconURL(it, 280))];

  const priceTag = (it: Item): HTMLElement => {
    const p = ctx.profile, st = buyState(p, it), price = shopPrice(it);
    if (st === 'upgraded') return h('span', { class: 'sp-price owned' }, h('small', {}, it.name), h('b', {}, 'UPGRADED'));
    if (owns(p, it.id)) return h('span', { class: 'sp-price owned' }, h('small', {}, it.name), h('b', {}, 'OWNED'));
    const part = (pay: Pay, n: number) => h('i', { class: canPay(p, price, pay) ? '' : 'short' }, uiPic(pay === 'coins' ? 'ui-coin' : 'ui-gem', ''), fmt(n));
    return h('span', { class: 'sp-price' }, h('small', {}, it.name), h('b', {}, ...(price ? [part('coins', price), part('gems', gemPrice(price))] : ['FREE'])));
  };

  const place = (it: Item, i: number, columns: number, width: number): HTMLElement => {
    const p = ctx.profile, row = i < columns ? 0 : 1, grade = priceGrade(it);
    const locked = buyState(p, it) === 'level';
    return h('button', {
      class: `sp-item ${it.category} row${row} ${it.id === selected ? 'on' : ''}`, 'data-item': it.id, 'aria-pressed': String(it.id === selected), 'aria-label': it.name,
      style: `left:${(i % columns) * width}px;width:${width}px`, onclick: () => { selected = it.id; synth.play('click'); draw(); },
    },
    isWeapon(it) && row === 0 ? art('sp-hook', hookUrl) : '',
    h('span', { class: 'sp-pic' }, ...picture(it)),
    isWeapon(it) ? h('b', { class: `sp-tier ${grade.toLowerCase()}` }, grade) : '',
    isWeapon(it) ? h('b', { class: `sp-uses ${it.weapon.uses === -1 ? 'endless' : ''}`, title: 'Uses per battle' }, usesBadge(it, p)) : '',
    locked ? h('b', { class: 'sp-lock' }, uiPic('ui-lock', ''), `Lv ${it.requiredLevel}`) : '',
    priceTag(it));
  };

  const drawShelves = (keepScroll: boolean) => {
    const items = itemsFor(tab), { columns, visible } = shelfLayout(items.length), width = STRIP_W / visible;
    const at = keepScroll ? strip.scrollLeft : 0;
    display.src = tab === 'mask' || tab === 'artifact' ? shelvesUrl : rackUrl;
    strip.replaceChildren(...items.map((it, i) => place(it, i, columns, width)), h('span', { class: 'sp-end', style: `left:${columns * width - 1}px` }));
    strip.classList.toggle('wide', visible < 4);
    hiddenWidth = (columns - visible) * width;
    strip.scrollLeft = at;
    if (!keepScroll) strip.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    sync();
  };

  // ---- details ----
  const act = (fn: () => { ok: boolean; msg: string }, sound: 'win' | 'click') => () => {
    const r = fn();
    toast(r.msg, r.ok ? 'ok' : 'bad');
    if (r.ok) { synth.play(sound); ctx.save(); }
    draw();
  };
  const buyButton = (it: Item, pay: Pay, locked: boolean) => {
    const price = shopPrice(it), n = fmt(pay === 'coins' ? price : gemPrice(price)), can = !locked && canPay(ctx.profile, price, pay);
    // still tappable when it is grey: the message says what is missing
    return h('button', { class: `sp-btn ${can ? '' : 'off'}`, 'aria-disabled': String(!can), 'aria-label': `Buy for ${n} ${pay}`, onclick: act(() => buy(ctx.profile, it.id, pay), 'win') }, 'BUY', uiPic(pay === 'coins' ? 'ui-coin' : 'ui-gem', ''), n);
  };

  const drawSheet = (it: Item) => {
    const p = ctx.profile, b = sheetButtons(it, p), price = shopPrice(it), weapon = isWeapon(it);
    const changes = weapon ? [] : compareEquip(p, it.id);
    const bonuses = weapon ? [] : Object.entries(it.stats).filter(([, v]) => v) as [string, number][];
    const pay = !b.buy ? '' : h('div', { class: 'sp-row' },
      b.buy === 'more' ? h('b', { class: 'sp-more' }, '+1 USE') : '',
      ...(price ? [buyButton(it, 'coins', b.level !== null), buyButton(it, 'gems', b.level !== null)]
        : [h('button', { class: 'sp-btn', onclick: act(() => buy(p, it.id), 'win') }, 'GET IT FREE')]));
    const ownedTag = b.owned ? h('span', { class: 'sp-owned' }, buyState(p, it) === 'upgraded' ? 'UPGRADED' : 'OWNED') : '';
    const alone = b.owned && !b.upgrade && !b.wear && b.buy !== null; // no button to stand next to: the tag goes under the name
    const body = h('div', { class: 'sp-body' },
      h('div', { class: 'sp-head' },
        h('div', { class: `sp-thumb ${it.category}` }, ...(weapon ? [art('', benchIcon(it))] : it.category === 'mask' ? [art('', mannequinUrl), art('', maskURL(it, 280))] : [art('', iconURL(it, 280))])),
        h('div', {}, h('h2', {}, it.name),
          h('div', { class: 'sp-kind' }, weapon ? `${priceGrade(it)} · ${usesText(it, p)} per battle` : it.category === 'mask' ? 'Mask (worn)' : 'Artifact (held in hand)'), alone ? ownedTag : '')),
      h('p', {}, it.description),
      bonuses.length ? h('div', { class: 'sp-bonuses' }, ...bonuses.map(([k, v]) => h('span', { class: v < 0 ? 'down' : '' }, `${STAT_LABEL[k] ?? k} ${fmtStat(k, v, true)}`))) : '',
      it.passiveEffect ? h('div', { class: 'sp-effect' }, it.passiveEffect.text) : '',
      weapon ? h('table', {}, ...weaponRows(it, p).map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v)))) : '',
      changes.length ? h('div', { class: `sp-compare ${changes.length > 3 ? 'two' : ''}` }, h('small', {}, 'Equipped', ARROW(), 'With this'),
        ...changes.map((r) => h('div', { class: r.after > r.before ? 'up' : 'down' }, h('span', {}, STAT_LABEL[r.key] ?? r.key), h('b', {}, fmtStat(r.key, r.before), ARROW(), fmtStat(r.key, r.after))))) : '');
    const buttons = h('div', { class: `sp-buttons ${b.upgrade && b.buy ? 'both' : ''}` },
      b.owned && !alone ? h('div', { class: 'sp-row' }, ownedTag,
        b.upgrade ? h('button', { class: 'sp-btn small', onclick: () => toWorkbench(it) }, 'Upgrade at the Workbench') : '',
        b.wear ? h('button', { class: `sp-btn ${b.wear === 'TAKE OFF' ? 'red' : ''}`, onclick: act(() => (b.wear === 'TAKE OFF' ? unequip(p, it.id) : equip(p, it.id)), 'click') }, b.wear) : '') : '',
      b.level !== null ? h('div', { class: 'sp-need' }, `Requires level ${b.level}`) : '',
      pay);
    sheet.replaceChildren(body, buttons);
    fitSheet();
  };
  /** Long descriptions get smaller letters instead of being cut off. */
  const fitSheet = () => {
    const body = sheet.querySelector<HTMLElement>('.sp-body');
    if (!body) return;
    for (let px = 19; px >= 12; px -= 0.5) { body.style.fontSize = `${px}px`; if (body.scrollHeight <= body.clientHeight) return; }
  };

  function draw(newTab = false): void {
    const p = ctx.profile, items = itemsFor(tab);
    const it = items.find((i) => i.id === selected) ?? items[0];
    selected = it.id;
    shortestFit(coins, p.coins, 88);
    shortestFit(gems, p.gems, 88);
    tabs.replaceChildren(...TABS.map(([t, label]) => h('button', { class: `sp-tab ${t === tab ? 'on' : ''}`, role: 'tab', 'data-tab': t, 'aria-selected': String(t === tab), onclick: () => { if (t === tab) return; tab = t; selected = null; synth.play('click'); draw(true); } }, label)));
    drawShelves(!newTab);
    drawSheet(it);
  }

  document.getElementById('ui')!.append(root);
  window.addEventListener('resize', fit);
  document.addEventListener('keydown', esc, true);
  fit();
  draw(true);
  document.fonts?.ready.then(() => { if (root.isConnected) { shortestFit(coins, ctx.profile.coins, 88); shortestFit(gems, ctx.profile.gems, 88); fitSheet(); } });
}
