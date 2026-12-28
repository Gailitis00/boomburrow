/**
 * Opening a chest, step by step: the camera moves in, the key flies into the lock and turns, the chest shakes harder and harder,
 * the lid swings open in a burst of light and the rewards fly out as cards. One Timeline; a click jumps to its end.
 * The rewards are in the profile and saved before the first frame, so nothing is lost if the game closes meanwhile.
 */
import { CHESTS, type ChestId } from '../data/chestSettings';
import { serverNow } from '../core/serverClock';
import { getItem } from '../data/items';
import { openChest, specialCount, type ChestReward } from '../rpg/chests';
import { chestGlow, keyholeAt, mouthAt } from '../render/chest3d';
import { keyArt, keyUrl } from '../render/chestKey';
import { iconURL } from '../render/icons';
import { synth } from '../audio/synth';
import { resultSound } from '../audio/resultSounds';
import { Timeline, inOutSine, inQuad, linear, outBack, outCubic } from '../anim/timeline';
import { h } from './dom';
import { timeLeftText } from './widgets';
import type { AppCtx } from './context';
import { SPOTS, img, type Cave } from './chestCave';
import raysUrl from '../assets/results/rays.svg?url';
import coinsUrl from '../assets/results/coins.svg?url';
import gemsUrl from '../assets/results/gems.svg?url';

export interface Opening { /** Esc: first to the end of the show, then collect */ back: () => void; stop: () => void }

/** Where the camera brings the chest, and how large: its open lid stays clear of the cards. */
const FOCUS = { x: 640, y: 588 }, SIZE = 1.28;
const CARD = { w: 212, h: 246, gap: 64, y: 106 };
const INK = '#2a1a2e';

// ---------------------------------------------------------------- particles
interface Bit { kind: 'coin' | 'spark' | 'smoke' | 'gem'; x: number; y: number; vx: number; vy: number; g: number; age: number; life: number; size: number; turn: number; spin: number; color: string }

/** Coins, sparkles and smoke on a canvas over the room, in stage units. */
class Bits {
  readonly el = h('canvas', { class: 'cc-fx' });
  private list: Bit[] = [];
  private g = this.el.getContext('2d')!;
  private k = Math.min(2, Math.max(1, (window.devicePixelRatio || 1) * Math.min(window.innerWidth / 1280, window.innerHeight / 720)));
  constructor() { this.el.width = 1280 * this.k; this.el.height = 720 * this.k; }

  burst(kind: Bit['kind'], n: number, x: number, y: number, power: number, colors: string[], spread = 1.25): void {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2 * spread, v = power * (0.45 + Math.random() * 0.75), smoke = kind === 'smoke';
      this.list.push({ kind, x: x + (Math.random() - 0.5) * 120, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: smoke ? -60 : kind === 'spark' ? 260 : 900, age: -Math.random() * (smoke ? 0.5 : 0.18), life: smoke ? 1.6 + Math.random() : kind === 'spark' ? 0.8 + Math.random() * 0.8 : 1.5, size: smoke ? 26 + Math.random() * 26 : kind === 'spark' ? 7 + Math.random() * 9 : 12 + Math.random() * 5, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 12, color: colors[i % colors.length] });
    }
  }

  frame(dt: number): void {
    const g = this.g;
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    g.clearRect(0, 0, 1280, 720);
    g.strokeStyle = INK; g.lineJoin = 'round';
    this.list = this.list.filter((b) => b.age < b.life && b.y < 780);
    for (const b of this.list) {
      b.age += dt;
      if (b.age < 0) continue;
      const u = b.age / b.life;
      b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
      if (b.kind === 'smoke' || b.kind === 'spark') { b.vx *= 1 - 1.8 * dt; b.vy *= 1 - 1.8 * dt; }
      g.save(); g.translate(b.x, b.y); g.beginPath();
      if (b.kind === 'smoke') {
        g.globalAlpha = Math.min(1, u * 6) * (1 - u) * 0.75; g.fillStyle = b.color;
        g.arc(0, 0, b.size * (0.6 + u * 1.3), 0, 7); g.fill();
      } else if (b.kind === 'coin') {
        g.rotate(Math.sin(b.turn) * 0.4); g.lineWidth = 3.5;
        g.ellipse(0, 0, Math.max(2.5, Math.abs(Math.cos(b.turn)) * b.size), b.size, 0, 0, 7); g.fillStyle = '#ffc93c'; g.fill(); g.stroke();
        g.beginPath(); g.ellipse(0, 0, Math.max(1, Math.abs(Math.cos(b.turn)) * b.size * 0.5), b.size * 0.55, 0, 0, 7); g.lineWidth = 2; g.strokeStyle = '#b5702c'; g.stroke();
      } else if (b.kind === 'gem') {
        g.rotate(Math.sin(b.turn) * 0.5); g.lineWidth = 3.5; const s = b.size;
        g.moveTo(-s, -s * 0.35); g.lineTo(-s * 0.5, -s * 0.9); g.lineTo(s * 0.5, -s * 0.9); g.lineTo(s, -s * 0.35); g.lineTo(0, s); g.closePath(); g.fillStyle = '#ff4a68'; g.fill(); g.stroke();
      } else {
        const s = b.size * Math.sin(Math.min(1, (1 - u) * 1.3) * Math.PI * 0.5);
        g.rotate(b.turn * 0.3); g.moveTo(0, -s * 1.5);
        for (const [x, y] of [[0.35, -0.35], [1.5, 0], [0.35, 0.35], [0, 1.5], [-0.35, 0.35], [-1.5, 0], [-0.35, -0.35]]) g.lineTo(x * s, y * s);
        g.closePath(); g.lineWidth = 2.5; g.fillStyle = b.color; g.fill(); if (s > 7) g.stroke();
      }
      g.restore();
    }
  }
}

// ---------------------------------------------------------------- the opening
export function playOpening(cave: Cave, id: ChestId, onDone: () => void): Opening | null {
  const { ctx, stage, scene, money } = cave, p = ctx.profile, chest = cave.chests[id], at = SPOTS[id];
  const singles = { ...p.specials };
  const rewards = openChest(p, id);
  if (!rewards) return null;
  ctx.save();

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const color = chestGlow(id), jackpot = rewards.some((r) => r.kind === 'jackpot');
  const tl = new Timeline(), bits = new Bits();
  let stopped = false;

  // stage units of a point of the chest, once the camera is there
  const s = SIZE, ZOOM = SIZE / at.s, spot = ([x, y]: readonly [number, number]) => ({ x: FOCUS.x + x * s, y: FOCUS.y + y * s });
  const hole = spot(keyholeAt(id)), mouth = spot(mouthAt(id));

  // ---- pieces ----
  const flash = h('div', { class: 'cc-flash', style: `--glow:${color};left:${mouth.x}px;top:${mouth.y}px` });
  const rays = h('div', { class: `cc-rays ${jackpot ? 'jackpot' : id}` }, img('', raysUrl));
  const key = h('div', { class: 'cc-key' });
  key.innerHTML = `<svg viewBox="-60 -70 120 130" aria-hidden="true">${keyArt(id, '-fly')}</svg>`;
  const cardsEl = h('div', { class: 'cc-cards' }), buttons = h('div', { class: 'cc-buttons' });
  const title = h('div', { class: 'cc-jackpot' }, 'JACKPOT!');
  const layer = h('div', { class: 'cc-show', role: 'dialog', 'aria-label': `Opening the ${CHESTS.chests[id].name} chest`, onclick: (e: Event) => { if (!(e.target as Element).closest('button')) tl.skip(); } }, h('div', { class: 'cc-dim' }), key, flash, bits.el, cardsEl, jackpot ? title : '', buttons);
  stage.classList.add('opening');
  chest.el.classList.add('opening');
  // behind the show, in front of the other chests
  scene.after(layer);
  chest.glow.after(rays); // light behind the chest
  cave.update();

  // ---- camera ----
  const cam = (u: number) => { const z = 1 + (ZOOM - 1) * u, x = at.x + (FOCUS.x - at.x) * u, y = at.y + (FOCUS.y - at.y) * u; scene.style.transform = u ? `translate(${x - at.x * z}px, ${y - at.y * z}px) scale(${z})` : ''; };
  tl.add(0, calm ? 0.01 : 0.6, inOutSine, cam);

  // ---- key ----
  const from = { x: 640, y: 690 }, inAt = 1.05;
  tl.cue(0.35, () => synth.play('swing'));
  tl.add(0.35, inAt - 0.35, linear, (u) => {
    // an arc over the chest, ending with its tip at the keyhole
    const e = inOutSine(u), x = from.x + (hole.x - from.x) * e - Math.sin(u * Math.PI) * 230, y = from.y + (hole.y - from.y) * e - Math.sin(u * Math.PI) * 190;
    key.style.opacity = String(Math.min(1, u * 5));
    key.style.transform = `translate(${x}px, ${y}px) rotate(${-300 * (1 - e)}deg) scale(${1.15 - 0.2 * e})`;
  });
  // it goes in, tip first, then turns
  const turnAt = inAt + 0.16, turned = turnAt + 0.3;
  tl.add(inAt, 0.16, inQuad, (u) => {
    if (!u) return;
    key.classList.add('in'); (key.firstElementChild as SVGElement).style.transform = `translateY(${u * 58}px)`;
    key.style.transform = `translate(${hole.x}px, ${hole.y}px) scale(${0.95 - 0.15 * u})`;
  });
  tl.cue(turnAt, () => synth.play('key_turn'));
  tl.add(turnAt, turned - turnAt, outBack, (u) => { if (u) key.style.transform = `translate(${hole.x}px, ${hole.y}px) rotate(${88 * u}deg) scale(.8)`; });

  // ---- shakes ----
  const shakes = calm ? 1 : 3, burstAt = turned + 0.2 + shakes * 0.42;
  for (let i = 0; i < shakes; i++) {
    const t = turned + 0.2 + i * 0.42, power = calm ? 0 : 3 + i * 3.5;
    tl.cue(t, () => { synth.play('barrel_place'); if (i) synth.play('barrel_ping'); });
    tl.add(t, 0.34, linear, (u) => {
      if (!u) return;
      const w = Math.sin(u * Math.PI * 4) * (1 - u) * power;
      chest.body.style.transform = u < 1 ? `translate(${w}px, ${-Math.abs(w) * 0.9}px) rotate(${w * 0.45}deg)` : '';
      chest.draw(u < 1 ? Math.abs(w) * 0.006 : 0);
    });
  }
  tl.add(turned, burstAt - turned, inQuad, (u) => { chest.glow.style.opacity = u ? String(0.35 + 0.65 * u) : ''; chest.glow.style.transform = `scale(${0.9 + 0.6 * u})`; });

  // ---- the lid ----
  tl.cue(burstAt, () => {
    synth.play('chest_open'); if (jackpot) synth.play('fanfare');
    if (calm) return;
    bits.burst('coin', jackpot ? 60 : 20, mouth.x, mouth.y, jackpot ? 900 : 700, ['']);
    if (jackpot) bits.burst('gem', 14, mouth.x, mouth.y, 820, ['']);
    bits.burst('spark', jackpot ? 90 : 34, mouth.x, mouth.y, jackpot ? 760 : 560, [color, '#fff6c8', '#ffffff', color], 1.6);
    if (id === 'boss') bits.burst('smoke', 26, mouth.x, mouth.y + 10, 260, ['#3a2a48', '#5a2a3c', '#241a31'], 1.7);
  });
  if (jackpot && !calm) for (const t of [0.5, 1, 1.5]) tl.cue(burstAt + t, () => { for (const x of [210, 1070]) { bits.burst('coin', 14, x, 300, 520, [''], 3); bits.burst('spark', 16, x, 280, 420, ['#ffd75e', '#fff6c8'], 3.1); } });
  tl.add(burstAt, 0.55, linear, (u) => { if (!u) return; chest.draw(outBack(u)); key.style.opacity = '0'; chest.body.style.transform = u < 1 && !calm ? `translateY(${-Math.sin(u * Math.PI) * 10}px)` : ''; });
  tl.add(burstAt, 0.6, linear, (u) => { flash.style.opacity = calm ? '0' : String(u ? Math.min(1, (1 - u) * 1.4) * 0.9 : 0); flash.style.transform = `scale(${0.3 + outCubic(u) * 0.8})`; });
  tl.add(burstAt + 0.05, 0.5, outCubic, (u) => { rays.style.opacity = String(u * (jackpot ? 1 : 0.55)); rays.style.transform = `scale(${(jackpot ? 1.35 : 0.95) * (0.3 + 0.7 * u)})`; });
  if (jackpot) tl.add(burstAt + 0.35, 0.45, linear, (u) => { title.style.opacity = String(Math.min(1, u * 4)); title.style.transform = `translateX(-50%) rotate(-3deg) scale(${1 + 1.4 * (1 - outBack(u))})`; });

  // ---- the cards ----
  const count = (kind: 'coins' | 'gems', amount: number, t: number, show: (n: number) => void) => {
    const start = kind === 'coins' ? shown.coins : shown.gems, secs = Math.min(1, 0.35 + amount / 300), steps = Math.min(12, amount);
    shown[kind] += amount;
    for (let i = 0; i < steps; i++) tl.cue(t + (secs * i) / steps, () => resultSound(kind === 'coins' ? 'coin-tick' : 'gem-tick', 0.5, 0.85 + (0.7 * i) / steps));
    tl.cue(t + secs, () => resultSound(kind === 'coins' ? 'coins-land' : 'gems-land', 0.8));
    tl.add(t, secs, outCubic, (u) => {
      if (!u) return;
      const n = Math.round(amount * u); show(n); money[kind] = start + n; cave.update();
      cave.counters[kind].style.transform = u < 1 ? `scale(${1 + 0.12 * Math.sin(u * Math.PI)})` : '';
    });
    return secs;
  };
  const shown = { ...money };
  let t = burstAt + 0.45;
  rewards.forEach((r, i) => {
    const card = rewardCard(r, singles, ctx), x = 640 + (i - (rewards.length - 1) / 2) * (CARD.w + CARD.gap), y = CARD.y + CARD.h / 2 + (jackpot ? 48 : 0);
    cardsEl.append(card.el);
    tl.cue(t, () => resultSound('coin-fly', 0.8, 0.9 + i * 0.15));
    tl.add(t, 0.55, linear, (u) => {
      const e = outCubic(u), px = mouth.x + (x - mouth.x) * e, py = mouth.y + (y - mouth.y) * outBack(u);
      card.el.style.opacity = String(Math.min(1, u * 6));
      card.el.style.transform = `translate(${px - CARD.w / 2}px, ${py - CARD.h / 2}px) rotate(${(1 - e) * (i ? 24 : -24) + (rewards.length > 1 ? (i ? 2 : -2) : 0)}deg) scale(${0.15 + 0.85 * outBack(u)})`;
    });
    tl.cue(t + 0.4, () => resultSound('loot', 0.9, 1 + i * 0.1));
    t += 0.55;
    if (r.kind === 'coins' || r.kind === 'gems') t += count(r.kind, r.amount, t, card.set);
    else if (r.kind === 'jackpot') { const from = t; t += Math.max(count('coins', r.coins, from, (n) => card.set(n)), count('gems', r.gems, from, (n) => card.set2?.(n))); }
    else { const stamp = card.stamp!; tl.cue(t, () => resultSound('star', 0.7)); tl.add(t, 0.3, linear, (u) => { if (u) card.set(1); stamp.style.transform = `scale(${u ? 0.4 + 0.6 * outBack(u) : 1})`; }); t += 0.3; }
    t += 0.1;
  });

  // ---- buttons ----
  const more = p.keys[id] > 0;
  const again = h('button', { class: 'ar-btn', onclick: () => { stop(); cave.open(id); } }, 'OPEN ANOTHER', h('span', {}, img('', keyUrl(id)), `x${p.keys[id]}`));
  const collect = h('button', { class: `ar-btn ${more ? 'gold' : ''}`, onclick: () => { synth.play('click'); stop(); } }, 'COLLECT');
  buttons.append(...(more ? [again, collect] : [collect]));
  buttons.style.visibility = 'hidden';
  tl.add(t + 0.1, 0.3, linear, (u) => { buttons.style.visibility = u ? '' : 'hidden'; buttons.style.opacity = String(u); buttons.style.transform = `scale(${0.6 + 0.4 * outBack(u)})`; });
  tl.cue(t + 0.1, () => resultSound('buttons', 0.8));
  tl.end(() => { money.coins = p.coins; money.gems = p.gems; cave.update(); (more ? again : collect).focus({ preventScroll: true }); });

  // ---- clock ----
  let last = performance.now();
  const step = (now: number) => {
    if (stopped || !layer.isConnected) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    tl.advance(dt); bits.frame(dt);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    layer.remove(); rays.remove();
    stage.classList.remove('opening'); chest.el.classList.remove('opening');
    cam(0); chest.draw(0);
    chest.body.style.transform = chest.glow.style.opacity = chest.glow.style.transform = cave.counters.coins.style.transform = cave.counters.gems.style.transform = '';
    onDone();
  };
  return { back: () => { if (tl.finished) stop(); else tl.skip(); }, stop };
}

interface Card { el: HTMLElement; set: (n: number) => void; set2?: (n: number) => void; stamp?: HTMLElement }
const fmt = (n: number) => n.toLocaleString('en-US');

/** A card: icon, name, amount. */
function rewardCard(r: ChestReward, before: Record<string, number>, ctx: AppCtx): Card {
  const card = (cls: string, pics: HTMLElement[], name: string, ...rest: HTMLElement[]) => h('div', { class: `cc-card ${cls}` }, h('i', { class: 'cc-shine' }), h('div', { class: 'cc-icon' }, ...pics), h('h3', { class: name.length > 13 ? 'long' : '' }, name), ...rest);
  if (r.kind === 'coins' || r.kind === 'gems') {
    const n = h('b', {}, '+0');
    return { el: card(r.kind, [img('', r.kind === 'coins' ? coinsUrl : gemsUrl)], r.kind === 'coins' ? 'Coins' : r.amount === 1 ? 'Ruby' : 'Rubies', n), set: (v) => { n.textContent = `+${fmt(v)}`; } };
  }
  if (r.kind === 'jackpot') {
    const c = h('b', {}, '+0'), g = h('b', {}, '+0');
    return { el: card('jackpot', [img('', coinsUrl), img('', gemsUrl)], 'Jackpot', h('div', { class: 'cc-two' }, h('span', {}, c, h('small', {}, 'coins')), h('span', {}, g, h('small', {}, 'rubies')))), set: (v) => { c.textContent = `+${fmt(v)}`; }, set2: (v) => { g.textContent = `+${fmt(v)}`; } };
  }
  const it = getItem(r.id)!, pic = img('', iconURL(it, 256));
  if (r.kind === 'weapon') {
    const had = before[r.id] ?? 0, n = h('em', {}, String(had)), stamp = h('b', {}, '+1');
    return { el: card('weapon', [pic], it.name, stamp, h('p', {}, 'In your Arsenal: ', n)), stamp, set: () => { n.textContent = String(Math.max(had + 1, specialCount(ctx.profile, r.id))); n.classList.add('up'); } };
  }
  const stamp = h('b', {}, `${r.hours} h`), left = timeLeftText(ctx.profile, r.id, serverNow() - 30_000);
  return { el: card('exclusive', [pic], it.name, stamp, h('p', {}, left || 'Exclusive')), stamp, set: () => {} };
}
