/**
 * The victory and defeat screens. The window is 640 x 430 in the middle of the screen; only the character and the
 * ribbon stick out, over its top edge. Every number comes from the MatchResult (rpg/matchResult.ts).
 * The rewards play as one sequence (anim/timeline.ts): a tap anywhere jumps to its end.
 */
import type { CharacterLook } from '../data/types';
import type { BonusCard } from '../rpg/rewards';
import type { MatchResult } from '../rpg/matchResult';
import { CARD_MASK_HOURS } from '../rpg/rewards';
import { getItem } from '../data/items';
import { Timeline, inOutSine, inQuad, linear, outBack, outCubic, part } from '../anim/timeline';
import { PIVOT } from '../anim/characterAnim';
import { drawLook } from '../anim/characterRig';
import { dizzyPose, drawDizzyStars, victoryPose } from '../anim/resultPoses';
import { drawHeldArt, isLevel } from '../render/heldWeapons';
import { SVG_R } from '../render/svgCritters';
import { iconURL } from '../render/icons';
import { preloadResultSounds, resultSound } from '../audio/resultSounds';
import { synth } from '../audio/synth';
import { h } from './dom';
import { uiPic } from './workbenchParts';
import bannerVictory from '../assets/results/banner-victory.svg?raw';
import bannerDefeat from '../assets/results/banner-defeat.svg?raw';
import raysUrl from '../assets/results/rays.svg?url';
import starUrl from '../assets/results/star.svg?url';
import noStarUrl from '../assets/results/star-empty.svg?url';
import backUrl from '../assets/results/card-back.svg?url';
import frontUrl from '../assets/results/card-front.svg?url';

/** The window, and how far the character and ribbon reach above it (less on a phone held sideways). */
export const WINDOW = { w: 640, h: 430 };
const ABOVE = 270, ABOVE_LOW = 150, LOW_SCREEN = 620;
/** The canvases, in window units: the character's, and the one for confetti and flying coins. */
const HERO = { x: 80, y: -300, w: 480, h: 370, feet: -40, scale: 0.8 };
const FX = { x: -200, y: -300, w: 1040, h: 790 };
const INK = '#2a1a2e';
/** pixels per window unit on the canvases */
const SHARP = () => Math.min(3, Math.max(1, window.devicePixelRatio || 1));

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const img = (cls: string, src: string) => h('img', { class: cls, src, alt: '', draggable: 'false' });
const scale = (el: HTMLElement, s: number, more = '') => { el.style.transform = `${more} scale(${s})`; };

export interface ResultsOptions {
  result: MatchResult;
  look: CharacterLook;
  weaponId: string;
  /** offer a rematch (not in co-op, and not without a token) */
  rematch: boolean;
  /** the player's card: add it to the profile */
  onCard: (card: BonusCard) => void;
  onExit: (rematch: boolean) => void;
  /** false: nothing moves until frame() is called (for pictures and tests) */
  clock?: boolean;
}
export interface ResultsView { root: HTMLElement; main: Timeline; frame: (dt: number) => void; close: () => void }

interface Flight { at: number; secs: number; from: { x: number; y: number }; to: { x: number; y: number }; bend: number; xp: boolean }

export function showResults(o: ResultsOptions): ResultsView {
  const r = o.result, calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const main = new Timeline();
  /** short animations beside the main one (a card turning) */
  let side: Timeline[] = [];
  const beside = (): Timeline => { const t = new Timeline(); side.push(t); return t; };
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

  // the rewards stand in one row: coins, XP, then what else was won
  interface Tile { el: HTMLElement; wish: number; fixed: boolean }
  const tiles: Tile[] = [];
  const ROW = r.win ? { y: 140, h: 86, gap: 9 } : { y: 146, h: 118, gap: 18 };
  const tile = (cls: string, pic: HTMLElement, value: string, label: string, wish: number, fixed = false) => {
    const number = h('b', {}, value), el = h('div', { class: `rs-tile ${cls}`, title: label }, pic, number, h('small', {}, label));
    tiles.push({ el, wish, fixed });
    return { el, number };
  };
  const itemTile = (id: string, value: string, wish = 90) => { const it = getItem(id)!; return tile(it.category, img('', iconURL(it, 128)), value, it.name, wish); };
  /** Centre the row. A long one gets narrower tiles, and very narrow ones lose their names. */
  const placeTiles = () => {
    const crowded = tiles.length > 7, gap = crowded ? 5 : ROW.gap;
    if (crowded) for (const t of tiles) if (t.fixed) t.wish = 90;
    const sum = (list: Tile[]) => list.reduce((n, t) => n + t.wish, 0), fixed = sum(tiles.filter((t) => t.fixed)), rest = sum(tiles.filter((t) => !t.fixed));
    const room = 584 - gap * (tiles.length - 1), k = rest ? Math.min(1, (room - fixed) / rest) : 1;
    let x = 320 - (fixed + rest * k + gap * (tiles.length - 1)) / 2;
    for (const t of tiles) { const w = t.wish * (t.fixed ? 1 : k); put(t.el, x, ROW.y, w, ROW.h).classList.toggle('narrow', w < 72); x += w + gap; }
  };
  const middle = (el: HTMLElement) => ({ x: parseFloat(el.style.left) + parseFloat(el.style.width) / 2, y: ROW.y + ROW.h * 0.32 });

  const counter = (cls: string, icon: HTMLElement, label: string) => {
    const { el, number } = tile(cls, icon, '+0', label, r.win ? 104 : 160, true);
    let shown = 0;
    const set = (n: number) => { shown = n; number.textContent = `+${fmt(n)}`; };
    const bump = (t: Timeline, at: number, size = 0.14) => t.add(at, 0.24, linear, (u) => scale(el, 1 + size * Math.sin(Math.PI * u) * (1 - u * 0.4)));
    /** Count from one number to another, ticking higher and higher. */
    const count = (t: Timeline, at: number, secs: number, from: number, to: number, sound: 'coin-tick' | 'xp-tick', low = 0.8, high = 1.7) => {
      t.add(at, secs, outCubic, (u) => { if (u > 0) set(from + (to - from) * u); });
      const ticks = Math.min(Math.round(secs / 0.045), Math.max(1, Math.abs(to - from)));
      for (let i = 0; i < ticks; i++) t.cue(at + (secs * i) / ticks, () => resultSound(sound, 0.5, low + ((high - low) * i) / ticks));
    };
    return { el, bump, count, now: () => shown };
  };
  const coins = counter('coins', uiPic('ui-coin', ''), 'Coins');
  const xp = counter('xp', h('i', { class: 'rs-xp' }, 'XP'), 'XP');

  /** Coins or XP fly along an arc from some places to a box. */
  const fly = (at: number, froms: { x: number; y: number }[], to: { x: number; y: number }, n: number, isXp: boolean) => {
    for (let i = 0; i < n; i++) flights.push({ at: at + i * 0.028, secs: 0.36, from: froms[i % froms.length], to, bend: ((i * 37) % 11 - 5) * 14, xp: isXp });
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

  // ---------------------------------------------------------------- the bonus card
  const cards: { el: HTMLButtonElement; card: BonusCard; open: boolean }[] = [];
  const cardLabel = h('div', { class: 'rs-pick' }, 'PICK A CARD!');
  let picked = false;
  const cardFace = (c: BonusCard): Node[] => {
    if (c.kind === 'coins') return [uiPic('ui-coin', ''), h('b', {}, `+${fmt(c.coins)}`)];
    return [img('', iconURL(getItem(c.id)!, 96)), h('b', {}, c.kind === 'mask' ? `${CARD_MASK_HOURS}h` : `x${c.count}`)];
  };
  const cardName = (c: BonusCard) => (c.kind === 'coins' ? `${fmt(c.coins)} coins` : c.kind === 'mask' ? `${getItem(c.id)!.name} for ${CARD_MASK_HOURS} hours` : `${c.count} ${getItem(c.id)!.name}`);
  const turn = (t: Timeline, at: number, c: (typeof cards)[number]) => t.add(at, 0.34, linear, (u) => {
    if (u >= 0.4 && !c.open) { c.open = true; c.el.replaceChildren(img('rs-face', frontUrl), ...cardFace(c.card)); c.el.setAttribute('aria-label', cardName(c.card)); c.el.title = cardName(c.card); }
    c.el.style.transform = `translateY(${-8 * Math.sin(Math.PI * u)}px) scaleX(${u < 0.4 ? 1 - u / 0.4 : outBack((u - 0.4) / 0.6)})`;
  });
  function pick(i: number): void {
    if (picked) return;
    picked = true;
    const mine = cards[i], c = mine.card, t = beside();
    o.onCard(c);
    mine.el.classList.add('mine');
    cardLabel.textContent = c.kind === 'mask' ? 'LUCKY! A MASK!' : 'YOU GOT:';
    for (const q of cards) q.el.disabled = true;
    turn(t, 0, mine);
    t.cue(0, () => resultSound('card-flip'));
    if (c.kind === 'coins') {
      // counted on top of whatever the box shows by then
      t.cue(0.34, () => { main.skip(); const n = coins.now(), more = beside(); coins.bump(more, 0, 0.2); coins.count(more, 0, 0.35, n, n + c.coins, 'coin-tick', 1.2, 1.9); });
    } else t.cue(0.34, () => {
      const { el } = c.kind === 'mask' ? itemTile(c.id, `${CARD_MASK_HOURS}h`, 120) : itemTile(c.id, `+${c.count}`);
      main.skip(); placeTiles();
      beside().add(0, 0.3, linear, (u) => scale(el, outBack(u)));
    });
    cards.forEach((q, k) => { if (k !== i) { turn(t, 0.55 + k * 0.08, q); q.el.classList.add('other'); } });
  }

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

  /** Coins, then XP, fly from somewhere into their tiles and count up. Returns when they are done. */
  function countUp(t: number, from: { x: number; y: number }[]): number {
    pop(coins.el, t - 0.2); pop(xp.el, t - 0.14);
    fly(t, from, middle(coins.el), 11, false);
    main.cue(t, () => resultSound('coin-fly', 0.8));
    coins.count(main, t + 0.3, 0.42, 0, r.coins, 'coin-tick'); coins.bump(main, t + 0.7);
    t += 0.46;
    fly(t, from, middle(xp.el), 9, true);
    main.cue(t, () => resultSound('coin-fly', 0.6, 1.25));
    xp.count(main, t + 0.3, 0.32, 0, r.xp, 'xp-tick'); xp.bump(main, t + 0.6);
    return t + 0.6;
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
    if (r.gems) loot.push(tile('gems', uiPic('ui-gem', ''), `+${r.gems}`, 'Gems', 90).el);
    for (const [id, n] of Object.entries(r.materials)) loot.push(itemTile(id, `+${n}`).el);
    if (r.exclusive) loot.push(itemTile(r.exclusive, 'NEW!', 120).el);
    if (r.mask) loot.push(itemTile(r.mask.id, `${r.mask.hours}h`, 120).el);
    placeTiles();
    t = countUp(t, starAt.filter((_s, i) => r.stars[i].earned));
    loot.forEach((el, i) => { pop(el, t - 0.1 + i * 0.08); main.cue(t - 0.1 + i * 0.08, () => resultSound('loot', 0.8, 1 + i * 0.08)); });
    t += loot.length * 0.08;

    // cards
    if (r.cards.length) {
      put(cardLabel, 212, 235, 216, 20); pop(cardLabel, t);
      r.cards.forEach((card, i) => {
        const el = h('button', { class: 'rs-card', 'aria-label': `Card ${i + 1}`, onclick: () => pick(i) }, img('rs-face', backUrl));
        cards.push({ el, card, open: false });
        put(el, 201 + i * 86, 258, 66, 85);
        main.add(t + i * 0.07, 0.3, linear, (u) => { if (!picked) { el.style.opacity = String(Math.min(1, u * 3)); el.style.transform = `translate(${(1 - u) * (1 - i) * 40}px, ${(1 - outBack(u)) * -40}px) rotate(${(1 - u) * 20}deg)`; } });
        main.cue(t + i * 0.07, () => resultSound('card-deal', 0.7, 1 + i * 0.1));
      });
      t += 0.3;
    }
    buttonRow([['main', 'CONTINUE', false], ...(o.rematch ? [['side', 'REMATCH', true] as [string, string, boolean]] : [])], 356, 48, t);
  }

  function defeat(): void {
    bannerIn(0);
    main.cue(heroAt + 0.35, () => resultSound('dizzy', 0.6));
    placeTiles();
    const t = countUp(0.95, [{ x: 320, y: 60 }]);
    buttonRow(o.rematch ? [['main revenge', 'REVENGE', true], ['side', 'BACK TO HUB', false]] : [['main', 'BACK TO HUB', false]], 326, 58, t);
  }
  if (r.win) victory(); else defeat();
  main.end(() => { for (const b of buttons) b.disabled = false; });

  // ---------------------------------------------------------------- canvases
  const pieces = r.win && !calm ? confetti() : [];
  const coinPic = new Image(); coinPic.src = (uiPic('ui-coin') as HTMLImageElement).src;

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
    if (main.finished) return;
    for (const f of flights) {
      const t = main.t - f.at;
      if (t < 0 || t > f.secs) continue;
      const u = inOutSine(t / f.secs), v = 1 - u, mx = (f.from.x + f.to.x) / 2 + f.bend, my = Math.min(f.from.y, f.to.y) - 24 + Math.abs(f.bend) * 0.3;
      const s = 24 * Math.min(1, t / 0.08) * (1 - 0.25 * u);
      fg.save(); fg.translate(v * v * f.from.x + 2 * v * u * mx + u * u * f.to.x, v * v * f.from.y + 2 * v * u * my + u * u * f.to.y);
      if (f.xp) { fg.beginPath(); fg.arc(0, 0, s * 0.42, 0, Math.PI * 2); fg.lineWidth = 5; fg.strokeStyle = INK; fg.stroke(); fg.fillStyle = '#4aa3ea'; fg.fill(); fg.beginPath(); fg.arc(-s * 0.13, -s * 0.13, s * 0.13, 0, Math.PI * 2); fg.fillStyle = '#e4f6ff'; fg.fill(); }
      else if (coinPic.complete) fg.drawImage(coinPic, -s / 2, -s / 2, s, s);
      fg.restore();
    }
  }

  // ---------------------------------------------------------------- running it
  function frame(dt: number): void {
    time += dt;
    main.advance(dt);
    for (const t of side) t.advance(dt);
    side = side.filter((t) => !t.finished);
    drawHero(); drawFx();
  }
  function skip(): void {
    if (main.finished) return;
    main.skip();
    time = Math.max(time, heroAt + 0.5);
    resultSound('buttons', 0.8);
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
    const go = () => { close(); o.onExit(rematch); };
    // the bonus is never lost: without a pick, the middle card is turned
    if (cards.length && !picked) { pick(1); const t = beside(); t.add(0, 1.5, linear, () => {}); t.end(go); } else go();
  }
  const key = (e: KeyboardEvent) => {
    if (!['Enter', 'Escape', ' '].includes(e.key)) return;
    // a focused button or card does its own thing
    if (e.key !== 'Escape' && main.finished && (e.target as HTMLElement).closest?.('.rs-back button')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (!main.finished) skip();
    else if (e.key === 'Enter') leave(!r.win && o.rematch);
    else if (e.key === 'Escape') leave(false);
  };
  root.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('.rs-card')) skip(); });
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
