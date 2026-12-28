/**
 * Battle HUD: player cards (top corners), turn timer and wind (top middle), the turn banner and the
 * charge bar. One see-through dark colour like the arsenal panel; colour only where it means something.
 * Everything is read from the battle each frame; the DOM is only touched when a value changes.
 */
import phoenixUrl from '../assets/phoenix-badge.svg?url';
import type { Battle } from '../game/battle';
import type { Character, CharacterLook } from '../data/types';
import { getItem } from '../data/items';
import { passiveValue } from '../game/factory';
import { PHYS } from '../physics/constants';
import { drawCritterBody } from '../render/critters';
import { lookReady } from '../render/svgCritters';
import { iconURL } from '../render/icons';
import { synth } from '../audio/synth';
import { h } from './dom';
import '../battleHud.css';

const NS = 'http://www.w3.org/2000/svg';
const RING_R = 26, RING_C = 2 * Math.PI * RING_R;

/** White line icons for the side buttons and the arsenal slot. */
export const HUD_ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  center: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  bug: '<rect x="8" y="7" width="8" height="12" rx="4"/><path d="M12 7v12M9 4l1.5 2.5M15 4l-1.5 2.5M4 11h4M16 11h4M4 17l4-1.5M20 17l-4-1.5"/>',
  skip: '<path d="M5 6l8 6-8 6zM15 6l0 12" /><path d="M19 6v12"/>',
  menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" fill="currentColor" stroke="none"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1.2"/><rect x="14" y="4" width="6" height="6" rx="1.2"/><rect x="4" y="14" width="6" height="6" rx="1.2"/><rect x="14" y="14" width="6" height="6" rx="1.2"/>',
} as const;
export function hudIcon(name: keyof typeof HUD_ICONS, size = 20): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', String(size)); s.setAttribute('height', String(size));
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2.2');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = HUD_ICONS[name];
  return s;
}

/** The character's face, race and mask, filling a round portrait. */
function faceURL(look: CharacterLook, px = 112): string {
  const c = document.createElement('canvas');
  c.width = px; c.height = px;
  const g = c.getContext('2d')!;
  const S = px * 0.36;
  g.translate(px / 2, px / 2 + S * 0.95);
  drawCritterBody(g, { ...look, artifact: undefined, size: S }, { facing: 1, t: 0 });
  return c.toDataURL();
}

const hpColor = (f: number) => (f > 0.6 ? '#5fd068' : f > 0.3 ? '#f0c541' : '#e8473f');

interface CardState {
  c: Character;
  el: HTMLElement; pic: HTMLImageElement; fill: HTMLElement; ghost: HTMLElement; hpText: HTMLElement;
  arm: HTMLElement; armFill: HTMLElement; armText: HTMLElement; dmg: HTMLElement; heal: HTMLElement;
  lastHp: number; ghostHp: number; hold: number; armMax: number;
  dmgSum: number; healSum: number; chipTurn: number;
  /** the Phoenix Mask's Rebirth, until it is used */
  phoenix: HTMLElement;
  faceDone: boolean; faceWait: number; sig: string;
}

const hasRebirth = (c: Character): boolean => !c.rebirthUsed && passiveValue(c, 'rebirth') > 0;

export class BattleHud {
  readonly root: HTMLElement;
  private left = h('div', { class: 'hud-team left' });
  private right = h('div', { class: 'hud-team right' });
  private cards = new Map<string, CardState>();
  // middle
  private mid = h('div', { class: 'hud-mid' });
  private timer = h('div', { class: 'hud-timer' });
  private ring: SVGCircleElement;
  private secs = h('b', {});
  private who = h('div', { class: 'hud-who' });
  private wind = h('div', { class: 'hud-wind' });
  private windArrow = h('span', { class: 'hud-wind-arrow' });
  private windSegs: HTMLElement[] = [];
  private banner = h('div', { class: 'hud-banner' });
  private charge = h('div', { class: 'hud-charge' });
  private chargeFill = h('i', {});
  private chargeText = h('span', {});
  private lastBanner: Battle['banner'] = null;
  private lastTick = -1;
  private turnSeen = -1;
  private midSig = '';

  constructor(host: HTMLElement, private b: Battle) {
    // timer: a ring that empties as time runs out
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    const bg = document.createElementNS(NS, 'circle');
    for (const [k, v] of Object.entries({ cx: 32, cy: 32, r: RING_R, class: 'bg' })) bg.setAttribute(k, String(v));
    this.ring = document.createElementNS(NS, 'circle');
    for (const [k, v] of Object.entries({ cx: 32, cy: 32, r: RING_R, class: 'fg', 'stroke-dasharray': `${RING_C} ${RING_C}`, transform: 'rotate(-90 32 32)' })) this.ring.setAttribute(k, String(v));
    svg.append(bg, this.ring);
    this.timer.append(svg, this.secs);
    const segs = h('span', { class: 'hud-wind-segs' });
    for (let i = 0; i < 5; i++) { const s = h('i', {}); this.windSegs.push(s); segs.append(s); }
    this.windArrow.append(hudIcon('plus', 14)); // replaced on first update
    const lines = h('span', { class: 'hud-wind-lines' }, h('i', {}), h('i', {}), h('i', {}));
    this.wind.append(this.windArrow, segs, lines);
    this.mid.append(this.timer, h('div', { class: 'hud-mid-pill' }, this.who, this.wind));
    this.charge.append(this.chargeText, h('div', { class: 'hud-charge-bar' }, this.chargeFill));
    this.root = h('div', { class: 'hud' }, this.left, this.mid, this.right, this.banner, this.charge);
    host.append(this.root);
  }

  dispose(): void { this.root.remove(); }

  update(dt: number): void {
    const b = this.b;
    if (b.turnNo !== this.turnSeen) {
      // a new round: last round's damage chips fade out
      this.turnSeen = b.turnNo;
      for (const s of this.cards.values()) this.clearChips(s);
    }
    this.updateCards(dt);
    this.updateMiddle();
    this.updateBanner();
    this.updateCharge();
  }

  // ------------------------------------------------------------------ cards
  private card(c: Character): CardState {
    let s = this.cards.get(c.id);
    if (s) return s;
    const pic = h('img', { class: 'hc-face', alt: '', draggable: 'false' }) as HTMLImageElement;
    const fill = h('i', { class: 'fill' }), ghost = h('i', { class: 'ghost' }), hpText = h('span', {});
    const armFill = h('i', {}), armText = h('span', {});
    const arm = h('div', { class: 'hc-arm', title: 'Armor' }, h('span', { class: 'hc-arm-val' }, hudIcon('shield', 11), armText), h('div', { class: 'hc-arm-bar' }, armFill));
    const dmg = h('span', { class: 'hc-chip dmg' }), heal = h('span', { class: 'hc-chip heal' });
    const phoenix = h('img', { class: 'hc-phoenix', src: phoenixUrl, alt: 'Rebirth ready', title: 'Rebirth: saves you once this match', draggable: 'false' });
    const art = c.artifact ? getItem(c.artifact) : undefined;
    const el = h('div', { class: `hc ${c.team === 'player' ? 'ally' : 'foe'}` },
      h('div', { class: 'hc-pic' }, pic, h('span', { class: 'hc-x' }), art ? h('img', { class: 'hc-art', src: iconURL(art, 48), alt: '', title: art.name }) : ''),
      h('div', { class: 'hc-main' },
        h('div', { class: 'hc-top' }, h('b', { class: 'hc-name' }, c.name), phoenix, dmg, heal),
        h('div', { class: 'hc-hp' }, ghost, fill, hpText),
        arm));
    s = { c, el, pic, fill, ghost, hpText, arm, armFill, armText, dmg, heal, phoenix, lastHp: c.hp, ghostHp: c.hp, hold: 0, armMax: 0, dmgSum: 0, healSum: 0, chipTurn: this.b.turnNo, faceDone: false, faceWait: 0, sig: '' };
    this.cards.set(c.id, s);
    (c.team === 'player' ? this.left : this.right).append(el);
    return s;
  }

  private updateCards(dt: number) {
    const b = this.b;
    const shown = b.chars.filter((c) => !c.totem);
    const count = { player: 0, enemy: 0 } as Record<string, number>;
    for (const c of shown) count[c.team] = (count[c.team] ?? 0) + 1;
    for (const c of shown) {
      const s = this.card(c);
      s.c = c; // lockstep resync swaps in fresh objects
      const max = Math.max(1, c.stats.maxHp), hp = Math.max(0, Math.min(max, c.hp));
      // damage and heal chips add up through the round
      const d = hp - s.lastHp;
      if (Math.abs(d) >= 0.5) {
        if (s.chipTurn !== b.turnNo) { s.dmgSum = 0; s.healSum = 0; s.chipTurn = b.turnNo; }
        if (d < 0) { s.dmgSum -= d; this.chip(s.dmg, `-${Math.round(s.dmgSum)}`); s.hold = 0.45; s.ghostHp = Math.max(s.ghostHp, s.lastHp); }
        else { s.healSum += d; this.chip(s.heal, `+${Math.round(s.healSum)}`); s.ghostHp = hp; }
        s.lastHp = hp;
      }
      // lost HP drains slowly: the light part waits a moment, then shrinks
      if (s.ghostHp > hp) {
        if (s.hold > 0) s.hold -= dt;
        else s.ghostHp = Math.max(hp, s.ghostHp - Math.max(max * 0.25, (s.ghostHp - hp) * 3) * dt);
      } else s.ghostHp = hp;
      const f = hp / max;
      s.fill.style.width = `${f * 100}%`;
      s.ghost.style.width = `${(s.ghostHp / max) * 100}%`;
      const armor = Math.round(c.plating ?? c.stats.armor ?? 0);
      const sig = `${Math.ceil(hp)}|${max}|${c.alive}|${c.id === b.currentId}|${count[c.team] > 1}|${armor}|${hasRebirth(c)}`;
      if (sig !== s.sig) {
        s.sig = sig;
        s.fill.style.background = hpColor(f);
        s.hpText.textContent = `${c.alive ? Math.ceil(hp) : 0} / ${max}`;
        s.el.classList.toggle('active', c.alive && c.id === b.currentId);
        s.el.classList.toggle('ko', !c.alive);
        s.el.classList.toggle('compact', count[c.team] > 1);
        s.phoenix.classList.toggle('on', c.alive && hasRebirth(c));
        s.arm.style.display = armor > 0 ? '' : 'none';
        s.armText.textContent = String(armor);
        // full while it lasts; GR-1ND's plating shrinks as it chips away
        s.armMax = Math.max(s.armMax, armor);
        s.armFill.style.width = `${s.armMax ? (armor / s.armMax) * 100 : 0}%`;
      }
      // the portrait waits for the SVG art (a few frames at the start)
      if (!s.faceDone && (s.faceWait -= dt) <= 0) {
        s.pic.src = faceURL(c.look);
        s.faceDone = lookReady({ ...c.look, artifact: undefined });
        s.faceWait = 0.25;
      }
    }
  }

  private chip(el: HTMLElement, text: string) {
    el.textContent = text;
    el.classList.remove('out', 'pop');
    void el.offsetWidth; // restart the bounce
    el.classList.add('show', 'pop');
  }

  private clearChips(s: CardState) {
    for (const el of [s.dmg, s.heal]) if (el.classList.contains('show')) {
      el.classList.add('out');
      setTimeout(() => { if (el.classList.contains('out')) el.classList.remove('show', 'out', 'pop'); }, 450);
    }
    s.dmgSum = 0; s.healSum = 0; s.chipTurn = this.b.turnNo;
  }

  // ------------------------------------------------------------------ timer + wind
  private updateMiddle() {
    const b = this.b, cur = b.current();
    const timed = b.phase === 'aim' || b.phase === 'retreat';
    const left = timed ? Math.max(0, b.timer) : 0;
    const frac = b.phase === 'aim' ? left / PHYS.TURN_TIME : b.phase === 'retreat' ? left / PHYS.RETREAT_TIME : 0;
    const secs = timed && left > 0 ? Math.ceil(left) : 0;
    const urgent = b.phase === 'aim' && secs > 0 && secs <= 5;
    this.ring.setAttribute('stroke-dashoffset', String(RING_C * (1 - Math.max(0, Math.min(1, frac)))));
    if (urgent && secs !== this.lastTick) { this.lastTick = secs; synth.play('tick'); }
    if (!urgent) this.lastTick = -1;
    const n = Math.min(5, Math.round(Math.abs(b.wind) * 5)), dir = Math.sign(b.wind);
    const whoText = cur ? (cur.id === b.localHero()?.id ? 'YOUR TURN' : cur.name) : '';
    const sig = `${secs}|${urgent}|${whoText}|${n}|${dir}|${cur?.team}`;
    if (sig === this.midSig) return;
    this.midSig = sig;
    this.secs.textContent = secs ? String(secs) : '…';
    this.timer.classList.toggle('urgent', urgent);
    this.timer.classList.toggle('foe', cur?.team === 'enemy');
    this.who.textContent = whoText;
    this.windSegs.forEach((el, i) => el.classList.toggle('on', i < n));
    this.wind.classList.toggle('calm', n === 0);
    this.wind.dataset.dir = dir < 0 ? 'left' : 'right';
    this.wind.style.setProperty('--wind-speed', `${(1.6 - n * 0.24).toFixed(2)}s`);
    this.wind.title = n === 0 ? 'No wind' : `Wind ${dir < 0 ? 'left' : 'right'}, strength ${n} of 5`;
    this.windArrow.replaceChildren();
    if (n === 0) this.windArrow.append(h('span', { class: 'calm-dash' }));
    else {
      const a = document.createElementNS(NS, 'svg');
      a.setAttribute('viewBox', '0 0 24 24'); a.setAttribute('width', '18'); a.setAttribute('height', '18');
      a.innerHTML = '<path d="M3 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
      if (dir < 0) a.style.transform = 'scaleX(-1)';
      this.windArrow.append(a);
    }
  }

  // ------------------------------------------------------------------ banner
  private updateBanner() {
    const bn = this.b.banner;
    if (bn === this.lastBanner) return;
    this.lastBanner = bn;
    if (!bn) return;
    this.banner.textContent = bn.text;
    this.banner.style.setProperty('--banner-color', bn.color);
    this.banner.style.setProperty('--banner-time', `${Math.max(1.3, bn.t)}s`);
    this.banner.classList.remove('go'); void this.banner.offsetWidth; this.banner.classList.add('go');
  }

  // ------------------------------------------------------------------ charge bar
  private updateCharge() {
    const b = this.b, cur = b.current();
    let show = false;
    if (cur && !cur.ai && b.phase === 'aim' && b.isLocalTurn()) {
      const spec = getItem(cur.weaponId)?.weapon;
      show = !!spec && !spec.fixedPower && !spec.targeted && !['jetpack', 'heal', 'shield', 'bunker', 'drill', 'dynamite', 'barrel'].includes(spec.kind) && !cur.rope;
    }
    this.charge.classList.toggle('on', show);
    if (!show || !cur) return;
    const p = Math.max(0, Math.min(1, cur.power));
    this.chargeFill.style.width = `${Math.max(2, p * 100)}%`;
    this.chargeFill.style.background = `hsl(${Math.round(120 * (1 - p))} 80% 55%)`;
    const t = b.charging ? `POWER ${Math.round(p * 100)}%` : 'Hold SPACE to charge, release to fire';
    if (this.chargeText.textContent !== t) this.chargeText.textContent = t;
  }
}
