/** The weapon test page (weapon-test.html): a character holding each redrawn weapon at the size it has in a match, aiming four ways and using it. */
import './weaponTest.css';
import { getItem } from '../data/items';
import { RACES } from '../data/races';
import type { Character } from '../data/types';
import type { WeaponEvent } from '../game/battle';
import { createHero } from '../game/factory';
import { newProfile } from '../rpg/profile';
import { drawCharacter } from '../render/critters';
import { drawShotArt, hasHeldArt, preloadHeldWeapons } from '../render/heldWeapons';
import { WeaponFx, drawBubble, drawFlying, drawPellet, drawPlanes, insideBarrel, type Flying } from '../render/weaponFx';
import { PLANE_Y } from '../game/airRaid';
import { BattleAnimator } from './battleAnim';

const INK = '#2a1a2e', AIMS = [60, 30, 0, -30];
const GROUPS: [string, string[]][] = [
  ['Special', ['grenade', 'grapple', 'bunker', 'dynamite', 'oil_barrel', 'drill', 'cluster_mortar', 'freeze_orb', 'shock_orb', 'jetpack', 'bubble_shield', 'medkit', 'poison_grenade', 'toxic_cluster', 'plague_mortar', 'frost_mortar', 'storm_orb', 'magnet_bomb', 'swap_ray', 'titan_grenade']],
  ['Long range', ['bazooka', 'hunting_rifle', 'sniper', 'molotov', 'homing_missile', 'airstrike', 'plasma_bazooka', 'railgun', 'meteor_shower']],
  ['Close range', ['wrench', 'heavy_wrench', 'shotgun', 'sawed_off', 'dragon_shotgun', 'hammer']],
];
const kindOf = (id: string) => getItem(id)!.weapon!.kind;
const isMelee = (id: string) => kindOf(id) === 'melee' || kindOf(id) === 'hammer';
/** Used on yourself: nobody to hit. */
const isSelf = (id: string) => ['jetpack', 'heal', 'shield', 'bunker', 'drill', 'barrel'].includes(kindOf(id));
const isLobbed = (id: string) => ['molotov', 'grenade', 'magnet', 'mortar'].includes(kindOf(id));
/** Aim when shooting at the target, in degrees. Anything not listed shoots almost straight. */
const LOB: Record<string, number> = { grapple: 12, homing_missile: 40, airstrike: 20, bazooka: 9, plasma_bazooka: 9 };
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const zoom = $<HTMLSelectElement>('zoom'), speed = $<HTMLSelectElement>('speed'), race = $<HTMLSelectElement>('race');
race.append(...RACES.map((r) => new Option(r.name, r.id)));
race.value = 'felid';
preloadHeldWeapons();

/** Something flying: `end` is where it hits, `pull` how fast it falls. */
interface Shot extends Flying { travelled: number; end: number; pull: number }
/** One picture: a character at x 0, y 0 (its feet), and maybe someone to hit. */
interface Stage { canvas: HTMLCanvasElement; id: string; hero: Character; foe?: Character; fx: WeaponFx; anim: BattleAnimator; events: WeaponEvent[]; shots: Shot[]; /** seconds since it was last used */ used: number; w: number; h: number }
const stages: Stage[] = [];
let time = 0, shotCount = 0;

function person(look: string, weaponId: string, aim: number): Character {
  const p = newProfile(); p.race = look as typeof p.race;
  const c = createHero(p);
  return Object.assign(c, { weaponId, aimAngle: (aim * Math.PI) / 180, grounded: true });
}

function build(): void {
  stages.length = 0;
  const rowOf = (id: string) => {
    const row = document.createElement('section'), title = document.createElement('h2'), strip = document.createElement('div');
    title.textContent = getItem(id)!.name; strip.className = 'strip';
    for (const aim of [...AIMS, null]) {
      const fig = document.createElement('figure'), canvas = document.createElement('canvas'), cap = document.createElement('figcaption');
      const melee = isMelee(id), hero = person(race.value, id, aim ?? (melee ? 10 : LOB[id] ?? (isLobbed(id) ? 48 : 4))), chars = [hero];
      let foe: Character | undefined;
      if (aim === null) fig.className = 'wide';
      if (aim === null && !isSelf(id)) { foe = person(race.value === 'burrower' ? 'felid' : 'burrower', id, 0); foe.x = melee ? 50 : kindOf(id) === 'pellets' ? 150 : 168; foe.facing = -1; chars.push(foe); }
      cap.textContent = aim === null ? (isSelf(id) ? 'Using it' : 'Hitting a target') : aim === 0 ? 'Straight ahead' : `${Math.abs(aim)}° ${aim > 0 ? 'up' : 'down'}`;
      canvas.onclick = () => useWeapon(s);
      const s: Stage = { canvas, id, hero, foe, fx: new WeaponFx(), anim: new BattleAnimator(chars), events: [], shots: [], used: 9, w: 0, h: 0 };
      stages.push(s); fig.append(canvas, cap); strip.append(fig);
    }
    row.append(title, strip); return row;
  };
  $('rows').replaceChildren(...GROUPS.flatMap(([name, ids]) => { const h = document.createElement('h1'); h.textContent = name; return [h, ...ids.filter(hasHeldArt).map(rowOf)]; }));
  layout();
}

function layout(): void {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  for (const s of stages) { const b = s.canvas.getBoundingClientRect(); s.w = b.width; s.h = b.height; s.canvas.width = Math.round(b.width * dpr); s.canvas.height = Math.round(b.height * dpr); s.canvas.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0); draw(s); }
}

/** The same shot or swing a battle makes (Battle.useWeapon), without the damage. */
function useWeapon(s: Stage): void {
  const spec = getItem(s.id)!.weapon!, c = s.hero, size = c.look.size, a = c.aimAngle;
  if (isMelee(s.id)) {
    s.events.push({ kind: 'swing', charId: c.id, weaponId: s.id });
    if (s.foe) s.events.push({ kind: 'impact', x: s.foe.x - size * 0.5, y: -size, weaponId: s.id, melee: true });
    return;
  }
  s.used = 0;
  if (isSelf(s.id)) { if (spec.kind !== 'jetpack' && spec.kind !== 'drill') s.events.push({ kind: spec.kind === 'barrel' ? 'throw' : 'use', charId: c.id, weaponId: s.id }); return; }
  if (spec.kind === 'grapple') return;
  if (spec.kind === 'swap') {
    const far = s.foe?.x ?? 160, x0 = Math.cos(a) * size * 2.6, y0 = -size - Math.sin(a) * size * 2.6, end = { x: s.foe ? far : Math.cos(a) * far, y: s.foe ? -size : -size - Math.sin(a) * far };
    s.events.push({ kind: 'shot', charId: c.id, weaponId: s.id }, { kind: 'swap', weaponId: s.id, x0, y0, x1: end.x, y1: end.y, a: { x: 0, y: -size }, b: end, hit: !!s.foe });
    return;
  }
  const thrown = isLobbed(s.id) || ['homing', 'airstrike', 'meteors', 'dynamite'].includes(spec.kind);
  s.events.push({ kind: thrown ? 'throw' : 'shot', charId: c.id, weaponId: s.id });
  const add = (o: Partial<Shot>) => { const p = { id: shotCount++, weaponId: s.id, x: Math.cos(a) * (size + 8), y: -size - Math.sin(a) * (size + 8), vx: 0, vy: 0, age: 0, travelled: 0, pull: 0, end: s.foe ? s.foe.x - size * 0.8 : 600, ...o }; s.shots.push({ ...p, ox: p.x, oy: p.y }); };
  if (spec.kind === 'airstrike') {
    const x = s.foe?.x ?? 70;
    for (let i = 0; i < 5; i++) add({ x: x + (i - 2) * 30, y: -60 - i * 45, vy: 260, pull: 500, end: 1e4 });
    return;
  }
  if (spec.kind === 'meteors') { // three are enough to fill the picture
    const x = s.foe?.x ?? 70;
    for (const [i, dx] of [0, -45, 40].entries()) add({ x: x + dx - 130 - i * 80, y: -300 - i * 180, vx: 190, vy: 430, end: 1e4 });
    return;
  }
  if (spec.kind === 'dynamite') { add({ x: s.foe ? s.foe.x - 26 : 22, y: -3, end: 1e4 }); return; } // in a match it lands at your own feet
  if (spec.kind !== 'pellets') {
    // full power goes far out of these small pictures: a thrown bottle is lobbed at the target instead
    const v = isLobbed(s.id) ? 300 : spec.kind === 'homing' ? 420 : spec.speed;
    add({ vx: Math.cos(a) * v, vy: -Math.sin(a) * v, pull: spec.kind === 'bullet' ? 0 : 500 }); return;
  }
  const n = spec.count!;
  for (let i = 0; i < n; i++) {
    const a = c.aimAngle + (((spec.spreadDeg! * (i / (n - 1) - 0.5)) * Math.PI) / 180) * (s.foe ? 0.7 : 1), v = spec.speed * (0.9 + ((i * 7) % 5) * 0.05);
    add({ x: Math.cos(a) * (size + 8), y: -size - Math.sin(a) * (size + 8), vx: Math.cos(a) * v, vy: -Math.sin(a) * v, end: s.foe ? s.foe.x - size : 600 });
  }
}

/** What a battle does to the user of a jetpack or drill. */
function act(s: Stage): void {
  const c = s.hero, on = s.used < 1.3, kind = kindOf(s.id);
  if (kind === 'jetpack') { c.jetFuel = on ? 1 : 0; c.y = on ? -44 * Math.sin((Math.PI * s.used) / 1.3) : 0; c.grounded = !on; }
  if (kind === 'drill') c.drill = on ? { t: 1, angle: 0.35, carveT: 0 } : undefined;
}

/** The hook flying out on its rope, and back. */
function drawRope(g: CanvasRenderingContext2D, s: Stage): void {
  const reach = s.foe ? s.foe.x - 20 : 130, t = s.used / 0.7;
  if (kindOf(s.id) !== 'grapple' || t >= 1) return;
  const far = 30 + (reach - 30) * Math.sin(Math.PI * t), a = s.hero.aimAngle;
  g.save(); g.translate(0, -s.hero.look.size); g.rotate(-a); g.lineCap = 'round';
  g.beginPath(); g.moveTo(24, 0); g.quadraticCurveTo(far / 2, 14 * Math.sin(Math.PI * t), far - 14, 0);
  g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#d99a58'; g.lineWidth = 3; g.stroke();
  g.translate(far, 0); drawShotArt(g, 'grapple'); g.restore();
}

function step(dt: number): void {
  for (const s of stages) {
    s.used += dt; act(s);
    s.anim.update(s.foe ? [s.hero, s.foe] : [s.hero], dt);
    s.fx.update(s.events, [s.hero], dt, s.shots);
    const spec = getItem(s.id)!.weapon!, blast = spec.gasOnly ? 60 : spec.radius > 24 ? spec.radius : undefined;
    s.shots = s.shots.filter((p) => {
      p.age += dt; p.vy += p.pull * dt;
      if (spec.kind === 'homing' && s.foe && p.age > 0.15) { // turns towards the target, like in a match
        const dx = s.foe.x - p.x, dy = -12 - p.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, 9 * dt);
        p.pull = 0; p.vx += ((dx / d) * 420 - p.vx) * k; p.vy += ((dy / d) * 420 - p.vy) * k;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.travelled += Math.hypot(p.vx, p.vy) * dt;
      if (p.x < p.end && p.y < 0 && !(spec.kind === 'dynamite' && p.age > 0.9)) return true;
      if (s.foe || p.y >= 0) s.events.push({ kind: 'impact', x: Math.min(p.x, p.end), y: Math.min(0, p.y), weaponId: s.id, blast });
      return false;
    });
  }
}

function draw(s: Stage): void {
  const g = s.canvas.getContext('2d')!, z = (s.id === 'airstrike' || s.id === 'meteor_shower') && s.foe ? Math.min(1.15, Number(zoom.value)) : Number(zoom.value), ground = s.h * 0.72, x = s.foe ? Math.max(38 * z, s.w / 2 - (s.foe.x / 2) * z) : s.w * 0.4;
  g.fillStyle = '#9bdcf5'; g.fillRect(0, 0, s.w, s.h);
  g.fillStyle = '#c4ecf9'; g.beginPath(); g.ellipse(s.w * 0.5, s.h, s.w * 0.8, s.h * 0.62, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7cc142'; g.fillRect(0, ground, s.w, s.h); g.fillStyle = '#4f9a48'; g.fillRect(0, ground + 14 * z, s.w, s.h);
  g.strokeStyle = INK; g.lineWidth = 2.5 * z; g.beginPath(); g.moveTo(0, ground); g.lineTo(s.w, ground); g.stroke();
  g.save(); g.translate(x, ground); g.scale(z, z);
  for (const c of [s.foe, s.hero]) if (c) {
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(c.x, 1, c.look.size * 0.9, 3, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.translate(c.x, c.y); drawCharacter(g, Object.assign(Object.create(c) as Character, { x: 0, y: 0, ...(c === s.hero && kindOf(s.id) === 'grapple' && s.used < 0.7 ? { rope: { state: 'flying' } } : {}) }), time, c === s.hero, s.anim.pose(c), s.fx); g.restore();
  }
  drawRope(g, s);
  if (kindOf(s.id) === 'shield' && s.used < 1.6) { g.save(); g.translate(0, -s.hero.look.size); drawBubble(g, s.hero.look.size * 1.7, time); g.restore(); }
  s.fx.drawTrails(g);
  if (s.id === 'airstrike' && s.used < 2.2) drawPlanes(g, (s.foe?.x ?? 70) - 80 + 260 * s.used + 420 * Math.max(0, s.used - 0.5) ** 2, PLANE_Y, 1, Math.max(0, s.used - 0.7), time);
  // bombs start higher up here: they show once they are under the planes
  for (const p of s.shots) if (!(s.id === 'airstrike' && p.y < PLANE_Y) && !insideBarrel(s.id, s.hero.look.size, p.travelled) ) { if (kindOf(s.id) !== 'pellets') { drawFlying(g, p); continue; } g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.vy, p.vx)); drawPellet(g, s.id, getItem(s.id)!.weapon!.count! > 7); g.restore(); }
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
