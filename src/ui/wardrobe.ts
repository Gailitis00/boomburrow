/**
 * Wardrobe (Home > the shirt button): a full screen of its own, in layers on one stage that is scaled to the window:
 * the room (SVG), the two cabinets (SVG), the hero, and in HTML the masks and artifacts on the shelves, badges, name,
 * XP and stats. Everything in HTML comes from the profile. Tap an item to put it on, tap it again to take it off.
 */
import { ITEMS, priceValue } from '../data/items';
import { craftedClass } from '../data/recipes';
import { getRace } from '../data/races';
import type { Item, Profile } from '../data/types';
import { achievementsReady, allocatePoint, equip, respec, unequip } from '../rpg/shop';
import { computeStats, owns, STAT_POINT_VALUES, xpToNext } from '../rpg/progression';
import { affixText, forgedName, forgedStats, tierOf } from '../rpg/forge';
import { portraitURL } from '../render/critters';
import { iconURL, maskURL } from '../render/icons';
import { h, toast } from './dom';
import type { AppCtx } from './context';
import { homeNav, type HomeTab } from './homeNav';
import { countdown, fmtStat, hideTip, showTip, STAT_LABEL, statBlockEl, timeLeftText } from './widgets';
import { serverNow } from '../core/serverClock';
import { synth } from '../audio/synth';
import shirtUrl from '../assets/home/wardrobe.svg?url';
import roomUrl from '../assets/wardrobe/room.svg?url';
import maskCabinetUrl from '../assets/wardrobe/cabinet-masks.svg?url';
import artifactCabinetUrl from '../assets/wardrobe/cabinet-artifacts.svg?url';
import mannequinUrl from '../assets/wardrobe/mannequin.svg?url';

/**
 * Where items stand, measured from the cabinet drawings: the middle of each column on the left cabinet (x, and how far
 * away it is as a scale) and the height of each shelf at scale 1, below eye level. The right cabinet is the mirror image.
 */
const EYE = 150, COLS = [{ x: 121, s: 0.889 }, { x: 229, s: 0.816 }, { x: 325, s: 0.751 }], SHELVES = [128, 268, 408];
export const PER_PAGE = COLS.length * SHELVES.length;

/** Spot `i` of a page, filled row by row from the left. */
export function spot(side: 'mask' | 'artifact', i: number): { x: number; y: number; s: number } {
  const c = i % COLS.length, col = COLS[side === 'mask' ? c : COLS.length - 1 - c];
  return { x: side === 'mask' ? col.x : 1280 - col.x, y: EYE + SHELVES[Math.floor(i / COLS.length)] * col.s, s: col.s };
}

/** Hours left on a borrowed mask, rounded up: "24h" right after the win, "1h" in the last hour. */
export const hoursLeft = (expiresAt: number, now = serverNow()): string => `${Math.max(1, Math.ceil((expiresAt - now) / 3600_000))}h`;

const CROSS = '<svg viewBox="0 0 28 28" fill="none" stroke-linecap="round"><path d="M5 5L23 23M23 5L5 23" stroke="#2a1a2e" stroke-width="12"/><path d="M5 5L23 23M23 5L5 23" stroke="#fff" stroke-width="6"/></svg>';
const arrowSvg = (d: string, lit: string) => `<svg viewBox="0 0 44 44" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="currentColor" stroke="#2a1a2e" stroke-width="7"/><path d="${lit}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4"/></svg>`;
const PREV = arrowSvg('M34 6V38L8 22Z', 'M28 15L18 21'), NEXT = arrowSvg('M10 6V38L36 22Z', 'M15 15V25');
const HERO_PX = 664, HERO_ZOOM = 0.232; // drawn at twice its size on the stage, so it stays sharp

/** The page each cabinet was left on. */
const pages = { mask: 0, artifact: 0 };
type Side = keyof typeof pages;

/** `onClose` gets the Home screen the player picked, or nothing for the close button. */
export function openWardrobe(ctx: AppCtx, onClose: (to?: HomeTab) => void): void {
  const art = (cls: string, src: string) => h('img', { class: cls, src, alt: '', draggable: 'false' });
  const shelves = h('div', {}), hero = art('wr-hero', ''), plate = h('div', { class: 'wr-plate' }), stats = h('div', { class: 'wr-stats' }), nav = h('div', {});
  const closeButton = h('button', { class: 'wbs-close', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => close() });
  closeButton.innerHTML = CROSS;
  const stage = h('div', { class: 'wbs wr' },
    art('wbs-room', roomUrl),
    art('wr-cabinet', maskCabinetUrl), art('wr-cabinet right', artifactCabinetUrl),
    h('h2', { class: 'wr-sign' }, 'MASKS'), h('h2', { class: 'wr-sign right' }, 'ARTIFACTS'),
    hero, h('div', { class: 'wr-beam' }),
    shelves, plate, stats,
    h('header', { class: 'home-bar' }, art('home-bar-pic', shirtUrl), h('h1', {}, 'WARDROBE')),
    nav, closeButton);
  const root = h('div', { class: 'wbs-screen wr-screen', role: 'dialog', 'aria-label': 'Wardrobe' }, stage);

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
    close();
  };
  const close = (to?: HomeTab) => {
    (document.activeElement as HTMLElement | null)?.blur?.(); // saves a name that is still being typed
    hideTip(); root.remove(); window.removeEventListener('resize', fit); window.removeEventListener('items-changed', draw); document.removeEventListener('keydown', esc, true); clearInterval(clock); onClose(to);
  };

  const act = (fn: () => { ok: boolean; msg: string }) => () => {
    const r = fn();
    toast(r.msg, r.ok ? 'ok' : 'bad');
    if (r.ok) { synth.play('click'); ctx.save(); }
    draw();
  };

  // ---- shelves ----
  const tip = (it: Item) => {
    const p = ctx.profile, until = p.inventory[it.id]?.expiresAt, left = it.chestOnly && until ? countdown(until) : timeLeftText(p, it.id);
    return h('div', {}, h('b', {}, forgedName(p, it.id)), it.chestOnly ? h('span', { class: 'tip-chest' }, 'CHEST') : '', it.chestOnly ? h('div', { class: 'tip-text' }, it.description) : '', left ? h('div', { class: 'tip-time' }, `⏳ ${left}`) : '', statBlockEl(forgedStats(p, it.id)),
      it.passiveEffect ? h('div', { class: 'passive' }, it.passiveEffect.text) : '', ...(p.inventory[it.id]?.affixes ?? []).map((a) => h('div', { class: 'passive' }, affixText(a))));
  };
  const shelfItem = (it: Item, side: Side, i: number): HTMLElement => {
    const p = ctx.profile, on = p.loadout[side] === it.id, at = spot(side, i);
    const until = p.inventory[it.id]?.expiresAt, tier = tierOf(p, it.id);
    const el = h('button', {
      class: `wr-item ${side} ${it.chestOnly ? 'chest' : ''} ${craftedClass(it)} ${on ? 'on' : ''}`, 'data-item': it.id, 'aria-pressed': String(on), 'aria-label': forgedName(p, it.id),
      style: `left:${at.x}px;top:${at.y}px;--s:${at.s}`, onclick: act(() => (on ? unequip(p, it.id) : equip(p, it.id))),
    },
    h('span', { class: 'wr-pic' }, ...(side === 'mask' ? [art('', mannequinUrl), art('', maskURL(it, 280))] : [art('', iconURL(it, 280))])),
    it.chestOnly && until ? h('b', { class: 'wr-chest' }, 'CHEST') : '',
    it.chestOnly && until ? h('b', { class: 'wr-left', 'data-until': String(until) }, countdown(until)) : until ? h('b', { class: 'wr-badge time' }, hoursLeft(until)) : tier ? h('b', { class: 'wr-badge' }, `+${tier}`) : '',
    on && side === 'artifact' ? h('b', { class: 'wr-held' }, 'HELD') : '');
    el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') showTip(e, tip(it)); });
    el.addEventListener('pointerleave', hideTip);
    return el;
  };
  const cabinet = (side: Side): HTMLElement[] => {
    const p = ctx.profile;
    const items = ITEMS.filter((it) => it.category === side && owns(p, it.id)).sort((a, b) => priceValue(a) - priceValue(b));
    const count = Math.max(1, Math.ceil(items.length / PER_PAGE));
    const page = pages[side] = Math.min(pages[side], count - 1);
    const turn = (label: string, svg: string, by: number) => {
      const b = h('button', { class: 'wr-arrow', 'aria-label': label, disabled: page + by < 0 || page + by >= count, onclick: () => { pages[side] += by; synth.play('click'); draw(); } });
      b.innerHTML = svg;
      return b;
    };
    const what = side === 'mask' ? 'masks' : 'artifacts';
    return [
      ...items.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((it, i) => shelfItem(it, side, i)),
      items.length ? '' : h('p', { class: `wr-empty ${side}` }, side === 'mask' ? 'No masks yet: buy, craft, or beat a boss.' : 'No artifacts yet: buy or craft them.'),
      h('div', { class: `wr-pages ${side}` }, turn(`Previous ${what}`, PREV, -1), h('b', {}, `${page + 1}/${count}`), turn(`More ${what}`, NEXT, 1)),
    ].filter((el): el is HTMLElement => el !== '');
  };

  // ---- hero, name, XP ----
  const drawPlate = () => {
    const p = ctx.profile, need = xpToNext(p.level);
    const name = h('input', { value: p.name, maxlength: 16, 'aria-label': 'Your name', title: 'Tap to change your name', spellcheck: 'false', onchange: () => { p.name = name.value.trim().slice(0, 16) || 'Rookie'; name.value = p.name; ctx.save(); } });
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
    // long names get smaller letters instead of being cut off
    const fitName = () => { for (let px = 27; px >= 12; px--) { name.style.fontSize = `${px}px`; if (name.scrollWidth <= name.clientWidth) return; } };
    name.addEventListener('input', fitName);
    plate.replaceChildren(
      h('div', { class: 'wr-name' }, name, h('span', {}, getRace(p.race).name)),
      h('div', { class: 'wr-xp' }, h('div', { style: `width:${Math.min(100, (p.xp / need) * 100)}%` }), h('b', {}, `${p.xp} / ${need} XP`)));
    fitName();
    document.fonts?.ready.then(fitName);
  };

  // ---- stats ----
  const drawStats = () => {
    const p = ctx.profile, st = computeStats(p), points = p.statPoints;
    const chip = (label: string, value: string, title: string, k?: keyof Profile['allocated']) => h('div', { class: 'wr-stat', title },
      h('small', {}, label), h('b', {}, value),
      k && points > 0 ? h('button', { class: 'wr-plus', 'aria-label': `Add a point to ${label}`, onclick: act(() => allocatePoint(p, k)) }, '+') : '');
    const buyable = (k: 'hp' | 'armor' | 'damage', value: string) => chip(STAT_LABEL[k], value, `${p.allocated[k]} points spent, +${fmtStat(k, STAT_POINT_VALUES[k])} each`, k);
    stats.replaceChildren(
      h('div', { class: `wr-points ${points > 0 ? 'some' : ''}` }, `Stat points: ${points}`),
      buyable('hp', fmtStat('maxHp', st.maxHp)), buyable('armor', fmtStat('armor', st.armor)), buyable('damage', fmtStat('damageMult', st.damageMult)),
      chip(STAT_LABEL.mobility, fmtStat('mobility', st.mobility), 'Mobility comes from your race and gear, not stat points'),
      chip(STAT_LABEL.critChance, fmtStat('critChance', st.critChance), 'Crit comes from your gear, not stat points'),
      h('button', { class: 'wr-reset', onclick: act(() => respec(p)) }, 'Reset points', h('br'), '(1 gem)'));
  };

  function draw(): void {
    const p = ctx.profile;
    hideTip();
    hero.src = portraitURL({ ...getRace(p.race).look, size: 13, mask: p.loadout.mask ?? undefined, artifact: p.loadout.artifact ?? undefined }, HERO_PX, HERO_ZOOM);
    shelves.replaceChildren(...cabinet('mask'), ...cabinet('artifact'));
    drawStats();
  }

  // the countdowns run while you look at them
  const clock = setInterval(() => { for (const el of shelves.querySelectorAll<HTMLElement>('.wr-left')) el.textContent = countdown(Number(el.dataset.until)); }, 1000);
  window.addEventListener('items-changed', draw);
  document.getElementById('ui')!.append(root);
  window.addEventListener('resize', fit);
  document.addEventListener('keydown', esc, true);
  fit();
  nav.replaceChildren(homeNav('loadout', achievementsReady(ctx.profile), (to) => close(to)));
  drawPlate();
  draw();
}
