/** The weapon test page (weapon-test.html): a character holding each redrawn weapon at the size it has in a match, aiming four ways and using it. */
import './weaponTest.css';
import { getItem } from '../data/items';
import { RACES } from '../data/races';
import type { Character } from '../data/types';
import type { WeaponEvent } from '../game/battle';
import { createHero } from '../game/factory';
import { newProfile } from '../rpg/profile';
import { drawCharacter } from '../render/critters';
import { hasHeldArt, preloadHeldWeapons } from '../render/heldWeapons';
import { WeaponFx, drawPellet, insideBarrel } from '../render/weaponFx';
import { BattleAnimator } from './battleAnim';

const INK = '#2a1a2e', AIMS = [60, 30, 0, -30];
const WEAPONS = ['wrench', 'heavy_wrench', 'shotgun', 'sawed_off', 'dragon_shotgun', 'hammer'].filter(hasHeldArt);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const zoom = $<HTMLSelectElement>('zoom'), speed = $<HTMLSelectElement>('speed'), race = $<HTMLSelectElement>('race');
race.append(...RACES.map((r) => new Option(r.name, r.id)));
race.value = 'felid';
preloadHeldWeapons();

interface Pellet { x: number; y: number; vx: number; vy: number; far: number; end: number }
/** One picture: a character at x 0, y 0 (its feet), and maybe someone to hit. */
interface Stage { canvas: HTMLCanvasElement; id: string; hero: Character; foe?: Character; fx: WeaponFx; anim: BattleAnimator; events: WeaponEvent[]; pellets: Pellet[]; w: number; h: number }
const stages: Stage[] = [];
let time = 0;

function person(look: string, weaponId: string, aim: number): Character {
  const p = newProfile(); p.race = look as typeof p.race;
  const c = createHero(p);
  return Object.assign(c, { weaponId, aimAngle: (aim * Math.PI) / 180, grounded: true });
}

function build(): void {
  stages.length = 0;
  $('rows').replaceChildren(...WEAPONS.map((id) => {
    const row = document.createElement('section'), title = document.createElement('h2'), strip = document.createElement('div');
    title.textContent = getItem(id)!.name; strip.className = 'strip';
    for (const aim of [...AIMS, null]) {
      const fig = document.createElement('figure'), canvas = document.createElement('canvas'), cap = document.createElement('figcaption');
      const melee = getItem(id)!.weapon!.kind !== 'pellets', hero = person(race.value, id, aim ?? (melee ? 10 : 4)), chars = [hero];
      let foe: Character | undefined;
      if (aim === null) { foe = person(race.value === 'burrower' ? 'felid' : 'burrower', id, 0); foe.x = melee ? 50 : 150; foe.facing = -1; chars.push(foe); fig.className = 'wide'; }
      cap.textContent = aim === null ? 'Hitting a target' : aim === 0 ? 'Straight ahead' : `${Math.abs(aim)}° ${aim > 0 ? 'up' : 'down'}`;
      canvas.onclick = () => useWeapon(s);
      const s: Stage = { canvas, id, hero, foe, fx: new WeaponFx(), anim: new BattleAnimator(chars), events: [], pellets: [], w: 0, h: 0 };
      stages.push(s); fig.append(canvas, cap); strip.append(fig);
    }
    row.append(title, strip); return row;
  }));
  layout();
}

function layout(): void {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  for (const s of stages) { const b = s.canvas.getBoundingClientRect(); s.w = b.width; s.h = b.height; s.canvas.width = Math.round(b.width * dpr); s.canvas.height = Math.round(b.height * dpr); s.canvas.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0); draw(s); }
}

/** The same shot or swing a battle makes (Battle.useWeapon), without the damage. */
function useWeapon(s: Stage): void {
  const spec = getItem(s.id)!.weapon!, c = s.hero, size = c.look.size;
  if (spec.kind !== 'pellets') {
    s.events.push({ kind: 'swing', charId: c.id, weaponId: s.id });
    if (s.foe) s.events.push({ kind: 'impact', x: s.foe.x - size * 0.5, y: -size, weaponId: s.id, melee: true });
    return;
  }
  s.events.push({ kind: 'shot', charId: c.id, weaponId: s.id });
  const n = spec.count!;
  for (let i = 0; i < n; i++) {
    const a = c.aimAngle + (((spec.spreadDeg! * (i / (n - 1) - 0.5)) * Math.PI) / 180) * (s.foe ? 0.7 : 1), v = spec.speed * (0.9 + ((i * 7) % 5) * 0.05);
    s.pellets.push({ x: Math.cos(a) * (size + 8), y: -size - Math.sin(a) * (size + 8), vx: Math.cos(a) * v, vy: -Math.sin(a) * v, far: 0, end: s.foe ? s.foe.x - size : 600 });
  }
}

function step(dt: number): void {
  for (const s of stages) {
    s.anim.update(s.foe ? [s.hero, s.foe] : [s.hero], dt);
    s.fx.update(s.events, [s.hero], dt);
    s.pellets = s.pellets.filter((p) => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.far += Math.hypot(p.vx, p.vy) * dt;
      if (p.x < p.end && p.y < 0) return true;
      if (s.foe || p.y >= 0) s.events.push({ kind: 'impact', x: Math.min(p.x, p.end), y: Math.min(0, p.y), weaponId: s.id });
      return false;
    });
  }
}

function draw(s: Stage): void {
  const g = s.canvas.getContext('2d')!, z = Number(zoom.value), ground = s.h * 0.72, x = s.foe ? Math.max(38 * z, s.w / 2 - (s.foe.x / 2) * z) : s.w * 0.4;
  g.fillStyle = '#9bdcf5'; g.fillRect(0, 0, s.w, s.h);
  g.fillStyle = '#c4ecf9'; g.beginPath(); g.ellipse(s.w * 0.5, s.h, s.w * 0.8, s.h * 0.62, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7cc142'; g.fillRect(0, ground, s.w, s.h); g.fillStyle = '#4f9a48'; g.fillRect(0, ground + 14 * z, s.w, s.h);
  g.strokeStyle = INK; g.lineWidth = 2.5 * z; g.beginPath(); g.moveTo(0, ground); g.lineTo(s.w, ground); g.stroke();
  g.save(); g.translate(x, ground); g.scale(z, z);
  for (const c of [s.foe, s.hero]) if (c) {
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(c.x, 1, c.look.size * 0.9, 3, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.translate(c.x, 0); drawCharacter(g, Object.assign(Object.create(c) as Character, { x: 0, y: 0 }), time, c === s.hero, s.anim.pose(c), s.fx); g.restore();
  }
  for (const p of s.pellets) if (!insideBarrel(s.id, s.hero.look.size, p.far)) { g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.vy, p.vx)); drawPellet(g, s.id, getItem(s.id)!.weapon!.count! > 7); g.restore(); }
  s.fx.drawImpacts(g);
  g.restore();
}

const useAll = () => { stages.forEach(useWeapon); wait = 0; };
let loop = true, wait = 1, last = performance.now(), held = false;
$('use').onclick = useAll;
$('loop').onclick = () => { loop = !loop; $('loop').setAttribute('aria-pressed', String(loop)); };
race.onchange = build;
window.addEventListener('resize', layout);
build();
function advance(dt: number): void { time += dt; wait += dt; if (loop && wait > 1.9) useAll(); step(dt); }
function frame(now: number): void {
  if (!held) { advance(Math.min(0.05, (now - last) / 1000) * Number(speed.value)); stages.forEach(draw); }
  last = now; requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
/** for scripts/weapon-check.mjs: stop the clock and step it by hand */
Object.assign(window, { weaponTest: { hold: () => { held = true; loop = false; }, useAll, advance, draw: () => stages.forEach(draw) } });
