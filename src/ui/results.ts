/**
 * The victory and defeat screens. The window is 640 x 430 in the middle of the screen; only the character and the
 * ribbon stick out, over its top edge. Every number comes from the MatchResult (rpg/matchResult.ts).
 * The rewards play as one sequence (anim/timeline.ts): a tap anywhere jumps to its end.
 */
import type { CharacterLook } from '../data/types';
import type { MatchResult } from '../rpg/matchResult';
import { getItem } from '../data/items';
import { craftedClass } from '../data/recipes';
import { Timeline, inOutSine, inQuad, linear, outBack, outCubic, part } from '../anim/timeline';
import { PIVOT } from '../anim/characterAnim';
import { drawLook } from '../anim/characterRig';
import { dizzyPose, drawDizzyStars, victoryPose } from '../anim/resultPoses';
import { drawHeldArt, isLevel } from '../render/heldWeapons';
import { SVG_R } from '../render/svgCritters';
import { iconURL } from '../render/icons';
import { preloadResultSounds, resultSound } from '../audio/resultSounds';
import { CHESTS } from '../data/chestSettings';
import { keyUrl } from '../render/chestKey';
import { synth } from '../audio/synth';
import { h } from './dom';
import { uiPic } from './workbenchParts';
import bannerVictory from '../assets/results/banner-victory.svg?raw';
import bannerDefeat from '../assets/results/banner-defeat.svg?raw';
import raysUrl from '../assets/results/rays.svg?url';
import coinsUrl from '../assets/results/coins.svg?url';
import xpUrl from '../assets/results/xp.svg?url';
import gemsUrl from '../assets/results/gems.svg?url';
import starUrl from '../assets/results/star.svg?url';
import noStarUrl from '../assets/results/star-empty.svg?url';

/** The window, and how far the character and ribbon reach above it (less on a phone held sideways). */
export const WINDOW = { w: 640, h: 430 };
const ABOVE = 270, ABOVE_LOW = 150, LOW_SCREEN = 620;
/** The canvases, in window units: the character's, and the one for confetti and flying coins. */
const HERO = { x: 80, y: -300, w: 480, h: 370, feet: -40, scale: 0.8 };
const FX = { x: -200, y: -300, w: 1040, h: 790 };
const INK = '#2a1a2e';
/** pixels per window unit on the canvases */
const SHARP = () => Math.min(3, Math.max(1, window.devicePixelRatio || 1));

/** How each currency looks, flies and sounds. `pieces` is the most that fly in. */
const MONEY = {
  coins: { name: 'Coins', pic: coinsUrl, light: '#ffe45c', pieces: 16, tick: 'coin-tick', land: 'coins-land', rate: 1 },
  xp: { name: 'XP', pic: xpUrl, light: '#8fdcff', pieces: 12, tick: 'xp-tick', land: 'xp-land', rate: 1.25 },
  gems: { name: 'Gems', pic: gemsUrl, light: '#ffb3c4', pieces: 8, tick: 'gem-tick', land: 'gems-land', rate: 1.5 },
} as const;
type Currency = keyof typeof MONEY;

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const img = (cls: string, src: string) => h('img', { class: cls, src, alt: '', draggable: 'false' });
const scale = (el: HTMLElement, s: number, more = '') => { el.style.transform = `${more} scale(${s})`; };

export interface ResultsOptions {
  result: MatchResult;
  look: CharacterLook;
  weaponId: string;
  /** offer a rematch (not in co-op, and not without a token) */
  rematch: boolean;
  onExit: (rematch: boolean) => void;
  /** false: nothing moves until frame() is called (for pictures and tests) */
  clock?: boolean;
}
export interface ResultsView { root: HTMLElement; main: Timeline; frame: (dt: number) => void; close: () => void }

interface Flight { at: number; secs: number; from: { x: number; y: number }; to: { x: number; y: number }; bend: number; kind: Currency }
interface Burst { at: number; x: number; y: number; color: string; big: boolean; turn: number }

export function showResults(o: ResultsOptions): ResultsView {
  const r = o.result, calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const main = new Timeline();
  let time = 0;
  const flights: Flight[] = [];
  preloadResultSounds();

  // ---------------------------------------------------------------- window
  const [hero, hg] = layer('rs-hero', HERO), [fx, fg] = layer('rs-fx', FX);
  const win = h('div', { class: 'rs-win' });
  const banner = h('div', { class: 'rs-banner' });
  banner.innerHTML = r.win ? bannerVictory : bannerDefeat;
  const rays = h('div', { class: 'rs-rays' }, img('', raysUrl));
  const stage = h('div', { class: `rs-stage ${r.win ? 'win' : 'lose'}` }, r.win ? rays : '', hero, win, banner, fx);
  const root = h('div', { class: 'modal-back rs-back', role: 'dialog', 'aria-label': r.win ? 'Victory' : 'Defeat' }, stage);
  /** put something in the window, at window units */
  const put = <T extends HTMLElement>(el: T, x: number, y: number, w: number, hh: number): T => {
    Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${hh}px` });
    win.append(el);
    return el;
  };

  // ---------------------------------------------------------------- building blocks
  /** A thing pops into its place. */
  const pop = (el: HTMLElement, at: number, secs = 0.28, from = 0.3) => main.add(at, secs, linear, (u) => { el.style.opacity = String(Math.min(1, u * 3)); scale(el, from + (1 - from) * outBack(u)); });
  /** A thing is stamped on from above: big first, then flat on the paper. */
  const stampOn = (el: HTMLElement, at: number, tilt: number) => main.add(at, 0.24, linear, (u) => { el.style.opacity = String(Math.min(1, u * 4)); scale(el, 1 + 1.3 * (1 - outBack(u)), `rotate(${tilt}deg)`); });

  // what else was won: small tiles in one row under the currencies
  interface Tile { el: HTMLElement; wish: number }
  const tiles: Tile[] = [];
  const tile = (cls: string, pic: HTMLElement, value: string, label: string, wish: number) => {
    const el = h('div', { class: `rs-tile ${cls}`, title: label }, pic, h('b', {}, value), h('small', {}, label));
    tiles.push({ el, wish });
    return el;
  };
  const itemTile = (id: string, value: string, wish = 104) => { const it = getItem(id)!; return tile(`${it.category} ${craftedClass(it)}`, img('', iconURL(it, 128)), value, it.name, wish); };
  const placeTiles = () => {
    const gap = 9, wish = tiles.reduce((n, t) => n + t.wish, 0), k = Math.min(1, (552 - gap * (tiles.length - 1)) / wish);
    let x = 320 - (wish * k + gap * (tiles.length - 1)) / 2;
    for (const t of tiles) { put(t.el, x, 249, t.wish * k, 70); x += t.wish * k + gap; }
  };

  // the currencies: big plaques that get filled by what flies in
  const money = (['coins', 'xp', 'gems'] as const).filter((kind) => kind !== 'gems' || r.gems > 0).map((kind) => {
    const icon = img('', MONEY[kind].pic), number = h('b', {}, '+0'), flash = h('i', { class: 'rs-flash' });
    const el = h('div', { class: `rs-money ${kind} ${r[kind] > 999 ? 'long' : ''}`, title: MONEY[kind].name }, h('i', { class: 'rs-shine' }), flash, h('span', { class: 'rs-pile' }, icon), h('div', {}, number, h('small', {}, MONEY[kind].name)));
    return { kind, amount: r[kind], el, icon, number, flash, at: { x: 0, y: 0 } };
  });
  type Money = (typeof money)[number];
  /** One centred row, larger when there is nothing under it. Its sizes are in em. */
  const placeMoney = () => {
    const alone = !tiles.length, em = !alone ? 10 : money.length > 2 ? 10.4 : 13, w = 17 * em, gap = 1.5 * em, y = !alone ? 134 : r.win ? 158 : 140;
    // the pile hangs over the left edge, so the row is centred with it
    let x = 320 + 0.5 * em - (w * money.length + gap * (money.length - 1)) / 2;
    for (const m of money) { put(m.el, x, y, w, 8.2 * em).style.fontSize = `${em}px`; m.at = { x: x + 3 * em, y: y + 3.8 * em }; x += w + gap; }
  };

  /** Where the coins came from, on one line under the currencies. */
  const placeParts = (y: number, at: number) => {
    const sign = (n: number) => `${n < 0 ? '−' : '+'}${fmt(Math.abs(n))}`;
    const parts = r.breakdown.map((q) => h('span', { class: q.coins < 0 ? 'less' : q.coins ? '' : 'none' }, q.label, ' ', h('b', {}, sign(q.coins))));
    pop(put(h('div', { class: 'rs-parts', 'aria-label': 'Where the coins came from' }, img('', coinsUrl), ...parts), 40, y, 560, 26), at);
  };

  /** Sparks, and a ring for the last one, where currency lands. */
  const bursts: Burst[] = [];
  const burst = (m: Money, big: boolean) => { if (!calm) bursts.push({ at: time, x: m.at.x, y: m.at.y, color: MONEY[m.kind].light, big, turn: bursts.length * 2.4 }); };
  /** A currency flies in piece by piece, each piece knocks the pile, and the full amount lands with a punch. Returns when it lands. */
  const collect = (m: Money, at: number, froms: { x: number; y: number }[]): number => {
    const look = MONEY[m.kind], n = Math.max(1, Math.min(look.pieces, m.amount)), gap = 0.42 / look.pieces, first = at + 0.36, last = first + gap * (n - 1), secs = Math.max(0.12, last - first);
    for (let i = 0; i < n; i++) {
      flights.push({ at: at + i * gap, secs: 0.36, from: froms[i % froms.length], to: m.at, bend: ((i * 37) % 11 - 5) * 16, kind: m.kind });
      main.cue(first + i * gap, () => { resultSound(look.tick, 0.5, 0.8 + (0.9 * i) / n); if (i % 3 === 0) burst(m, false); });
    }
    main.cue(at, () => resultSound('coin-fly', 0.8, look.rate));
    main.add(first, secs, linear, (u) => { if (u > 0) m.number.textContent = `+${fmt(m.amount * u)}`; if (u < 1) scale(m.icon, 1 + 0.1 * Math.abs(Math.sin(u * n * 1.6))); });
    main.add(first + secs, 0.34, linear, (u) => {
      if (u <= 0) return;
      const k = Math.sin(Math.PI * Math.sqrt(u)) * (1 - u * 0.5);
      scale(m.icon, 1 + 0.34 * k, `rotate(${-10 * k}deg)`); scale(m.number, 1 + 0.25 * k); m.flash.style.opacity = String(0.5 * (1 - u));
    });
    main.cue(first + secs, () => { resultSound(look.land, 0.8); burst(m, true); });
    return first + secs;
  };

  // ---------------------------------------------------------------- buttons
  const buttons: HTMLButtonElement[] = [];
  const button = (cls: string, label: string, rematch: boolean) => { const el = h('button', { class: `rs-btn ${cls}`, disabled: true, onclick: () => leave(rematch) }, h('span', {}, label)); buttons.push(el); return el; };
  const buttonRow = (list: [string, string, boolean][], y: number, height: number, at: number) => {
    const widths = list.map(([cls]) => (cls === 'side' ? 190 : 260)), all = widths.reduce((n, w) => n + w, 0) + 16 * (list.length - 1);
    let x = 320 - all / 2;
    list.forEach(([cls, label, rematch], i) => { pop(put(button(cls, label, rematch), x, y, widths[i], height), at + i * 0.08); x += widths[i] + 16; });
    main.cue(at, () => resultSound('buttons', 0.8));
  };

  // ---------------------------------------------------------------- the two sequences
  const bannerIn = (at: number) => {
    if (r.win) {
      main.add(at, 0.2, inQuad, (u) => { banner.style.opacity = String(Math.min(1, u * 3)); banner.style.transform = `translateY(${-260 * (1 - u)}px)`; });
      main.add(at + 0.2, 0.42, linear, (u) => { if (u > 0) banner.style.transform = `translateY(${-16 * Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u) ** 1.5}px) scale(${1 + 0.1 * (1 - part(u, 0, 0.3))}, ${1 - 0.16 * (1 - part(u, 0, 0.3))})`; });
      if (!calm) main.add(at + 0.2, 0.3, linear, (u) => { const k = u > 0 ? (1 - u) ** 2 * 9 : 0; stage.style.translate = `${Math.sin(u * 40) * k}px ${Math.cos(u * 52) * k}px`; });
      main.cue(at + 0.04, () => resultSound('banner-slam'));
    } else {
      main.add(at, 0.7, outCubic, (u) => { banner.style.opacity = String(Math.min(1, u * 1.6)); banner.style.transform = `translateY(${-70 * (1 - u)}px) rotate(${-3 * Math.sin(u * Math.PI * 2) * (1 - u)}deg)`; });
      main.cue(at, () => resultSound('defeat-drop', 0.8));
    }
  };
  /** the clock of the character, which starts later than the window's */
  const heroAt = r.win ? 0.4 : 0.35;

  /** The currencies one after another. Returns when the last one has landed. */
  function countUp(t: number, from: { x: number; y: number }[]): number {
    money.forEach((m, i) => { pop(m.el, t - 0.2 + i * 0.06); t = collect(m, t, from) - 0.18; });
    return t + 0.36;
  }

  function victory(): void {
    bannerIn(0);
    main.add(0.2, 0.5, outCubic, (u) => { rays.style.opacity = String(u); rays.style.scale = String(0.6 + 0.4 * u); });
    main.cue(heroAt, () => resultSound('hero-pop', 0.7));

    // stars
    const starAt = [{ x: 224, y: 92, s: 62 }, { x: 320, y: 88, s: 78 }, { x: 416, y: 92, s: 62 }];
    r.stars.forEach((q, i) => {
      const { x, y, s } = starAt[i], hole = put(h('div', { class: 'rs-star', title: q.label, role: 'img', 'aria-label': `${q.label}: ${q.earned ? 'earned' : 'not earned'}` }, img('', noStarUrl)), x - s / 2, y - s / 2, s, s);
      pop(hole, 0.5, 0.2, 0.6);
      if (!q.earned) return;
      const gold = img('rs-gold', starUrl), before = r.stars.slice(0, i).filter((v) => v.earned).length, at = 0.66 + before * 0.18;
      hole.append(gold);
      stampOn(gold, at, [-8, 0, 8][i]);
      main.cue(at + 0.08, () => resultSound('star', 0.8, [1, 1.122, 1.335][before]));
    });
    let t = 0.72 + 0.18 * r.stars.filter((q) => q.earned).length;

    // rewards
    const loot: HTMLElement[] = [];
    for (const [id, n] of Object.entries(r.materials)) loot.push(itemTile(id, `+${n}`));
    if (r.exclusive) loot.push(itemTile(r.exclusive, 'NEW!', 140));
    if (r.mask) loot.push(itemTile(r.mask.id, `${r.mask.hours}h`, 140));
    if (r.key) loot.push(tile('key', img('', keyUrl(r.key)), 'KEY!', CHESTS.chests[r.key].name + ' chest key', 140));
    placeTiles(); placeMoney();
    t = countUp(t, starAt.filter((_s, i) => r.stars[i].earned));
    placeParts(loot.length ? 219 : 278, t - 0.1);
    loot.forEach((el, i) => { pop(el, t - 0.1 + i * 0.08); main.cue(t - 0.1 + i * 0.08, () => resultSound('loot', 0.8, 1 + i * 0.08)); });
    t += loot.length * 0.08;

    buttonRow([['main', 'CONTINUE', false], ...(o.rematch ? [['side', 'REMATCH', true] as [string, string, boolean]] : [])], 326, 58, t);
  }

  function defeat(): void {
    bannerIn(0);
    main.cue(heroAt + 0.35, () => resultSound('dizzy', 0.6));
    placeMoney();
    if (r.note) pop(put(h('div', { class: 'rs-note' }, r.note), 40, 288, 560, 30), 0.8);
    const t = countUp(0.95, [{ x: 320, y: 60 }]);
    placeParts(259, t - 0.1);
    buttonRow(o.rematch ? [['main revenge', 'REVENGE', true], ['side', 'BACK TO HUB', false]] : [['main', 'BACK TO HUB', false]], 326, 58, t);
  }
  if (r.win) victory(); else defeat();
  main.end(() => { for (const b of buttons) b.disabled = false; });

  // ---------------------------------------------------------------- canvases
  const pieces = r.win && !calm ? confetti() : [];
  const coinPic = uiPic('ui-coin'), gemPic = uiPic('ui-gem');

  function drawHero(): void {
    const t = time - heroAt;
    clean(hg, HERO);
    if (t < 0) return;
    const pose = r.win ? victoryPose(t) : dizzyPose(t), k = HERO.scale;
    hg.save(); hg.translate(320, HERO.feet); hg.scale(k * low, k * low); hg.translate(-128, -236);
    if (!r.win) drawDizzyStars(hg, t, pose, true);
    drawLook(hg, o.look, pose, false, undefined, r.win ? () => {
      hg.translate(PIVOT.handFront.x, PIVOT.handFront.y);
      if (isLevel(o.weaponId)) hg.rotate(-pose.weapon);
      drawHeldArt(hg, o.weaponId, SVG_R * 0.68);
    } : undefined);
    if (!r.win) drawDizzyStars(hg, t, pose, false);
    hg.restore();
  }

  function drawFx(): void {
    clean(fg, FX);
    for (const p of pieces) {
      const t = time - 0.2 - p.wait;
      if (t < 0 || t > p.life) continue;
      const slow = (1 - Math.exp(-t * 2.2)) / 2.2;
      fg.save(); fg.translate(p.x + p.vx * slow + Math.sin(t * 5 + p.turn) * 8, p.y + p.vy * slow + 130 * t * t);
      fg.rotate(p.turn + t * p.spin); fg.scale(1, Math.cos(t * p.flip)); fg.globalAlpha = Math.min(1, (p.life - t) / 0.35);
      fg.fillStyle = p.color; fg.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64); fg.lineWidth = 2; fg.strokeStyle = INK; fg.strokeRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
      fg.restore();
    }
    drawBursts();
    if (main.finished) return;
    for (const f of flights) {
      const t = main.t - f.at;
      if (t < 0 || t > f.secs) continue;
      const u = inOutSine(t / f.secs), v = 1 - u, mx = (f.from.x + f.to.x) / 2 + f.bend, my = Math.min(f.from.y, f.to.y) - 24 + Math.abs(f.bend) * 0.3;
      const s = 30 * Math.min(1, t / 0.08) * (1 - 0.25 * u);
      fg.save(); fg.translate(v * v * f.from.x + 2 * v * u * mx + u * u * f.to.x, v * v * f.from.y + 2 * v * u * my + u * u * f.to.y);
      if (f.kind === 'xp') { fg.beginPath(); fg.arc(0, 0, s * 0.42, 0, Math.PI * 2); fg.lineWidth = 5; fg.strokeStyle = INK; fg.stroke(); fg.fillStyle = '#4aa3ea'; fg.fill(); fg.beginPath(); fg.arc(-s * 0.13, -s * 0.13, s * 0.13, 0, Math.PI * 2); fg.fillStyle = '#e4f6ff'; fg.fill(); }
      else {
        const pic = f.kind === 'gems' ? gemPic : coinPic;
        // coins flip as they fly
        if (f.kind === 'coins') fg.scale(Math.max(0.25, Math.abs(Math.cos(t * 13 + f.bend))), 1);
        if (pic.complete) fg.drawImage(pic, -s / 2, -s / 2, s, s);
      }
      fg.restore();
    }
  }

  function drawBursts(): void {
    for (const b of bursts) {
      const life = b.big ? 0.6 : 0.32, u = (time - b.at) / life;
      if (u < 0 || u >= 1) continue;
      const out = 1 - (1 - u) ** 3, n = b.big ? 10 : 4, reach = b.big ? 86 : 58;
      fg.save(); fg.translate(b.x, b.y); fg.strokeStyle = b.color; fg.fillStyle = b.color;
      if (b.big) { fg.globalAlpha = 1 - u; fg.lineWidth = 9 * (1 - u); fg.beginPath(); fg.arc(0, 0, 22 + 52 * out, 0, Math.PI * 2); fg.stroke(); fg.globalAlpha = 1; }
      for (let i = 0; i < n; i++) {
        const a = b.turn + (i * Math.PI * 2) / n, d = 34 + (reach - 34) * out * (i % 2 ? 0.7 : 1), s = (b.big ? 11 : 7) * (1 - u);
        const x = Math.cos(a) * d, y = Math.sin(a) * d;
        // a four-pointed sparkle
        fg.beginPath(); fg.moveTo(x, y - s); fg.quadraticCurveTo(x, y, x + s, y); fg.quadraticCurveTo(x, y, x, y + s); fg.quadraticCurveTo(x, y, x - s, y); fg.quadraticCurveTo(x, y, x, y - s);
        fg.lineWidth = 4; fg.strokeStyle = INK; fg.stroke(); fg.fill();
      }
      fg.restore();
    }
  }

  // ---------------------------------------------------------------- running it
  function frame(dt: number): void {
    time += dt;
    main.advance(dt);
    drawHero(); drawFx();
  }
  function skip(): void {
    if (main.finished) return;
    main.skip();
    time = Math.max(time, heroAt + 0.5);
    resultSound('coins-land', 0.8);
    for (const m of money) burst(m, true);
  }

  /** smaller character on low screens, so the ribbon and the window keep their size */
  let low = 1;
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight, above = H < LOW_SCREEN ? ABOVE_LOW : ABOVE;
    low = H < LOW_SCREEN ? 0.52 : 1;
    const s = Math.min(1, (W * 0.96) / WINDOW.w, (H - 10) / (WINDOW.h + above));
    // in the middle like every other window, or lower when the character needs the room
    stage.style.transform = `translate(${(W - WINDOW.w * s) / 2}px, ${Math.max((H - WINDOW.h * s) / 2, above * s)}px) scale(${s})`;
  };

  let gone = false;
  function close(): void {
    if (gone) return;
    gone = true;
    root.remove(); window.removeEventListener('resize', fit); document.removeEventListener('keydown', key, true);
  }
  let leaving = false;
  function leave(rematch: boolean): void {
    if (leaving) return;
    leaving = true;
    synth.play('click');
    close(); o.onExit(rematch);
  }
  const key = (e: KeyboardEvent) => {
    if (!['Enter', 'Escape', ' '].includes(e.key)) return;
    // a focused button does its own thing
    if (e.key !== 'Escape' && main.finished && (e.target as HTMLElement).closest?.('.rs-back button')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (!main.finished) skip();
    else if (e.key === 'Enter') leave(!r.win && o.rematch);
    else if (e.key === 'Escape') leave(false);
  };
  root.addEventListener('click', skip);
  document.addEventListener('keydown', key, true);
  window.addEventListener('resize', fit);
  document.getElementById('ui')!.append(root);
  fit(); frame(0);
  if (o.clock !== false) {
    let last = performance.now();
    const tick = (now: number) => { if (gone) return; frame(Math.min(0.1, Math.max(0, now - last) / 1000)); last = now; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  return { root, main, frame, close };
}

type Box = { x: number; y: number; w: number; h: number };
/** A canvas over part of the stage, drawn on in window units. */
function layer(cls: string, b: Box): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = h('canvas', { class: cls, style: `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px` }), k = SHARP();
  c.width = b.w * k; c.height = b.h * k;
  return [c, c.getContext('2d')!];
}
function clean(g: CanvasRenderingContext2D, b: Box): void {
  const k = g.canvas.width / b.w;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  g.setTransform(k, 0, 0, k, -b.x * k, -b.y * k);
}

const COLORS = ['#e23b3b', '#ffd23f', '#4aa3ea', '#7cc142', '#fff8e2', '#f2914a'];
/** Two bursts from the ends of the ribbon. */
function confetti() {
  return Array.from({ length: 84 }, (_v, i) => {
    const right = i % 2, a = -Math.PI / 2 + (right ? 1 : -1) * (0.1 + Math.random() * 0.95), v = 260 + Math.random() * 520;
    return { x: right ? 510 : 130, y: 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 9, flip: 4 + Math.random() * 7,
      size: 9 + Math.random() * 7, color: COLORS[i % COLORS.length], wait: Math.random() * 0.08, life: 1.5 + Math.random() * 0.9 };
  });
}
