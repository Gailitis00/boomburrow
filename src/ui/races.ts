/**
 * Races (Home > the cat button): a full screen of its own, in layers on one stage that is scaled to the window: the
 * recruitment hall, the price sign, the cork board and the barrel (SVG), the race's character, and in HTML the name,
 * notes, level, price and buttons. Everything in HTML comes from the race data and the profile.
 */
import { RACES } from '../data/races';
import type { PerkIcon, Profile, RaceDef } from '../data/types';
import { achievementsReady, buyRace, raceState, setRace, type RaceState } from '../rpg/shop';
import { portraitURL } from '../render/critters';
import { h, toast } from './dom';
import type { AppCtx } from './context';
import { homeNav, type HomeTab } from './homeNav';
import { hideTip } from './widgets';
import { synth } from '../audio/synth';
import catUrl from '../assets/home/race.svg?url';
import roomUrl from '../assets/races/room.svg?url';
import barrelUrl from '../assets/races/barrel.svg?url';
import boardUrl from '../assets/races/cork-board.svg?url';
import signUrl from '../assets/races/price-sign.svg?url';
import levelUrl from '../assets/races/level.svg?url';
import coinUrl from '../assets/workbench/icons/ui-coin.svg?url';
import gemUrl from '../assets/workbench/icons/ui-gem.svg?url';
import lockUrl from '../assets/workbench/icons/ui-lock.svg?url';

const ICONS = import.meta.glob<string>('../assets/races/icons/*.svg', { query: '?url', import: 'default', eager: true });
const perkIcon = (id: PerkIcon): string => ICONS[`../assets/races/icons/${id}.svg`];

const CROSS = '<svg viewBox="0 0 28 28" fill="none" stroke-linecap="round"><path d="M5 5L23 23M23 5L5 23" stroke="#2a1a2e" stroke-width="12"/><path d="M5 5L23 23M23 5L5 23" stroke="#fff" stroke-width="6"/></svg>';
const CHECK = '<svg viewBox="0 0 40 40" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M7 21L16 30L33 10" stroke="#2a1a2e" stroke-width="15"/><path d="M7 21L16 30L33 10" stroke="#a6f03c" stroke-width="7"/></svg>';
const arrowSvg = (d: string, shade: string, lit: string) => `<svg viewBox="0 0 92 92" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="#7cc142"/><path d="${shade}" fill="#3f7d4c"/><path d="${d}" fill="none" stroke="#2a1a2e" stroke-width="8"/><path d="${lit}" fill="none" stroke="#d3f58c" stroke-width="6"/></svg>`;
const PREV = arrowSvg('M8 46L48 8V29H84V63H48V84Z', 'M14 52L48 84V63H84V52Z', 'M20 44L41 24');
const NEXT = arrowSvg('M84 46L44 8V29H8V63H44V84Z', 'M78 52L44 84V63H8V52Z', 'M16 37H40');
const HERO_PX = 664, HERO_ZOOM = 0.232; // drawn at twice its size on the stage, so it stays sharp

/** What the price sign and the two buttons say for a race in this state. */
export function raceButtons(r: RaceDef, st: RaceState): { owned: boolean; canBuy: boolean; canPlay: boolean; play: string } {
  const owned = st === 'active' || st === 'owned';
  return { owned, canBuy: st === 'ok', canPlay: st === 'owned', play: st === 'active' ? 'SELECTED' : `PLAY AS ${r.name.toUpperCase()}` };
}

/** What the race costs, and whether the player has enough of each. */
export function priceLines(r: RaceDef, p: Pick<Profile, 'coins' | 'gems'>): { kind: 'coins' | 'gems'; amount: number; enough: boolean }[] {
  return (['coins', 'gems'] as const).flatMap((kind) => { const amount = r.cost[kind] ?? 0; return amount ? [{ kind, amount, enough: p[kind] >= amount }] : []; });
}

const fmt = (n: number) => n.toLocaleString('en-US');

/** `onClose` gets the Home screen the player picked, or nothing for the close button. */
export function openRaces(ctx: AppCtx, onClose: (to?: HomeTab) => void): void {
  const art = (cls: string, src: string) => h('img', { class: cls, src, alt: '', draggable: 'false' });
  const svgButton = (cls: string, label: string, svg: string, onclick: () => void) => { const b = h('button', { class: cls, 'aria-label': label, title: label, onclick }); b.innerHTML = svg; return b; };
  let idx = Math.max(0, RACES.findIndex((r) => r.id === ctx.profile.race));

  const hero = art('rc-hero', ''), name = h('h2', { class: 'rc-name', 'aria-live': 'polite' }), padlock = art('rc-padlock', lockUrl);
  const dots = h('div', { class: 'rc-dots' }), play = h('div', { class: 'rc-play-row' }), notes = h('div', { class: 'rc-notes' }), sign = h('div', { class: 'rc-sign' });
  const nav = h('div', {});
  const stage = h('div', { class: 'wbs rc' },
    art('wbs-room', roomUrl), art('rc-sign-art', signUrl), art('rc-board-art', boardUrl), art('rc-barrel', barrelUrl),
    hero, padlock, h('div', { class: 'rc-beam' }), name,
    svgButton('rc-arrow', 'Previous race', PREV, () => flip(-1)), svgButton('rc-arrow next', 'Next race', NEXT, () => flip(1)),
    dots, play, sign, notes,
    h('header', { class: 'home-bar' }, art('home-bar-pic', catUrl), h('h1', {}, 'RACES')),
    nav, svgButton('wbs-close', 'Close', CROSS, () => close()));
  const root = h('div', { class: 'wbs-screen rc-screen', role: 'dialog', 'aria-label': 'Races' }, stage);

  // ---- window ----
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.min(W / 1280, H / 720), x = (W - 1280 * s) / 2, y = (H - 720 * s) / 2;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    // the window's edges in stage units: the header reaches them
    for (const [k, v] of Object.entries({ left: -x / s, top: -y / s, right: 1280 - (W - x) / s })) stage.style.setProperty(`--${k}`, `${v}px`);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') flip(-1);
    else if (e.key === 'ArrowRight') flip(1);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  };
  const close = (to?: HomeTab) => { hideTip(); root.remove(); window.removeEventListener('resize', fit); document.removeEventListener('keydown', keys, true); onClose(to); };
  const show = (i: number) => { idx = (i + RACES.length) % RACES.length; synth.play('click'); draw(); };
  const flip = (by: number) => show(idx + by);

  const act = (fn: () => { ok: boolean; msg: string }, sound: 'win' | 'click') => () => {
    const r = fn();
    toast(r.msg, r.ok ? 'ok' : 'bad');
    if (r.ok) { synth.play(sound); ctx.save(); }
    draw();
  };

  // ---- drawing ----
  const check = () => { const c = h('i', { class: 'rc-check' }); c.innerHTML = CHECK; return c; };
  const note = (i: number, cls: string, ...kids: (Node | string)[]) => h('div', { class: `rc-note ${cls}`, 'data-i': i }, ...kids);

  const drawSign = (r: RaceDef, st: RaceState) => {
    const p = ctx.profile, { owned, canBuy } = raceButtons(r, st), price = priceLines(r, p);
    sign.replaceChildren(
      h('div', { class: `rc-level ${st === 'level' ? 'short' : ''}` }, h('span', {}, art('', levelUrl), h('b', {}, String(r.unlockLevel))), h('p', {}, 'Requires', h('br'), `level ${r.unlockLevel}`)),
      h('div', { class: 'rc-price' },
        h('div', {}, ...(price.length ? price.map((c) => h('span', { class: owned || c.enough ? '' : 'short', 'aria-label': `${fmt(c.amount)} ${c.kind}` }, art('', c.kind === 'coins' ? coinUrl : gemUrl), fmt(c.amount))) : ['FREE'])),
        owned ? '' : h('small', {}, `You have ${price.map((c) => `${fmt(p[c.kind])} ${c.kind}`).join(', ')}`)),
      owned ? h('div', { class: 'rc-owned' }, check(), 'OWNED')
        // still tappable when it is grey: the message says what is missing
        : h('button', { class: `rc-unlock ${canBuy ? '' : 'off'}`, 'aria-disabled': String(!canBuy), onclick: act(() => buyRace(p, r.id), 'win') }, 'UNLOCK'));
  };

  function draw(): void {
    const p = ctx.profile, r = RACES[idx], st = raceState(p, r.id), b = raceButtons(r, st);
    name.textContent = r.name;
    hero.src = portraitURL({ ...r.look, size: 13 }, HERO_PX, HERO_ZOOM);
    padlock.hidden = b.owned;
    dots.replaceChildren(...RACES.map((x, i) => h('button', { class: `${i === idx ? 'on' : ''} ${p.races.includes(x.id) ? '' : 'locked'}`, 'aria-label': x.name, title: x.name, 'aria-current': i === idx ? 'true' : undefined, onclick: () => show(i) })));
    play.replaceChildren(st === 'active' ? h('div', { class: 'rc-play on' }, check(), b.play)
      : h('button', { class: 'rc-play', disabled: !b.canPlay, onclick: act(() => setRace(p, r.id), 'click') }, b.play));
    notes.replaceChildren(note(0, 'title', h('b', {}, r.name), h('p', {}, r.lore)), ...r.perks.map((k, i) => note(i + 1, '', art('', perkIcon(k.icon)), h('p', {}, k.text))));
    drawSign(r, st);
  }

  document.getElementById('ui')!.append(root);
  window.addEventListener('resize', fit);
  document.addEventListener('keydown', keys, true);
  fit();
  nav.replaceChildren(homeNav('races', achievementsReady(ctx.profile), (to) => close(to)));
  draw();
}
