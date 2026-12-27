/**
 * Oil Barrels and burning oil: placing, what sets them off, the explosion, and the puddles and floating oil they leave.
 * The state (battle.barrels, battle.oils) is plain data on the Battle, so co-op saves and compares it with everything else.
 */
import type { Character, WeaponSpec } from '../data/types';
import type { Battle, TerrainEvent } from './battle';
import { circleHitsTerrain, findGroundY } from '../terrain/collision';
import { shove, stepBarrel, wake, type RollingBody } from '../physics/barrel';
import { BARREL } from '../physics/barrelSettings';
import { PHYS } from '../physics/constants';
import { getItem } from '../data/items';

export interface OilBarrel extends RollingBody {
  id: number;
  ownerId: string;
  /** who set it off or last hit it */
  by: string;
  /** seconds until it explodes (0 = quiet) */
  fuse: number;
  /** on fire: it flashes red */
  burning: boolean;
  /** hit by a melee weapon or a hard fall: dented and leaking */
  dented: boolean;
  /** seconds until it stands on the ground: its owner is still putting it down */
  down: number;
}

export interface Oil {
  id: number;
  /** spots of oil, a few px apart; `f` = floating on the water */
  pts: { x: number; y: number; f: boolean }[];
  lit: boolean;
  /** rounds left */
  turns: number;
  /** a player's barrel: knock-outs count for the achievement */
  credit: boolean;
}

export interface BarrelSpot { x: number; y: number; ok: boolean; why: string }

const GAP = 8;
const isBurning = (c: Character) => !!c.burnT || c.statuses.some((s) => s.id === 'burning');
const isPlayers = (b: Battle, id: string) => b.char(id)?.team === 'player';

// ------------------------------------------------------------------ placing

/** It can go this much higher or lower than the feet, for slopes and steps. */
const STEP = 30;

/** Where the barrel in the hands of `c` goes: straight down in front of the feet. `ok` = allowed there, else `why` not. */
export function barrelSpot(b: Battle, c: Character): BarrelSpot {
  const r = BARREL.size, x = c.x + c.facing * BARREL.carry;
  const no = (why: string, y = c.y - r): BarrelSpot => ({ x, y, ok: false, why });
  if (!c.grounded) return no('Stand on the ground first');
  const ground = findGroundY(b.terrain, x, c.y - STEP + 4, c.y + STEP) ?? findGroundY(b.terrain, x, c.y - 6, c.y + STEP); // the second look is for low ceilings
  if (ground === null) return no(b.isSolid(x, c.y - 6) ? 'No room here' : 'No ground here');
  if (ground >= b.waterLevel) return no('No ground here');
  let y = ground - r, up = 0;
  while (up < r && circleHitsTerrain(b.terrain, x, y, r)) { y--; up++; }
  if (up >= r || ground < c.y - STEP) return no('No room here');
  if (b.placedThisTurn >= BARREL.perTurn) return no(BARREL.perTurn === 1 ? 'One barrel per turn' : `Only ${BARREL.perTurn} barrels per turn`, y);
  if (b.barrels.filter((o) => o.ownerId === c.id).length >= BARREL.maxOnMap) return no(`Only ${BARREL.maxOnMap} barrels on the map`, y);
  if (b.alive().some((o) => o !== c && Math.hypot(o.x - x, o.y - o.look.size - y) < o.look.size + r)) return no('Someone is standing here', y);
  if (b.barrels.some((o) => Math.hypot(o.x - x, o.y - y) < r * 2) || [...b.hazards, ...b.crates].some((o) => Math.hypot(o.x - x, o.y - 12 - y) < r + 11)) return no('Something is in the way', y);
  return { x, y, ok: true, why: '' };
}

/** The barrel this character is putting down right now. */
export const beingPlaced = (b: Battle, c: Character): OilBarrel | undefined => b.barrels.find((o) => o.down > 0 && o.ownerId === c.id);

export function addBarrel(b: Battle, id: number, ownerId: string, x: number, y: number): OilBarrel {
  const o: OilBarrel = { id, ownerId, by: '', x, y, vx: 0, vy: 0, a: 0, rest: false, slope: 0, ax: x, ay: y, still: 0, fuse: 0, burning: false, dented: false, down: 0 };
  b.barrels.push(o);
  return o;
}

// ------------------------------------------------------------------ setting them off

/** Fire: flash red, then explode. */
function ignite(b: Battle, o: OilBarrel, by = ''): void {
  if (o.fuse) return;
  o.fuse = BARREL.fireDelay; o.burning = true; o.by = by || o.by;
  b.sounds.push('barrel_whoosh');
}

function setOff(o: OilBarrel, delay: number, by: string): void {
  o.fuse = o.fuse ? Math.min(o.fuse, delay) : delay;
  o.by = by || o.by;
}

/** An explosion at (x, y): barrels it reaches go off, others near it are pushed, and oil catches fire. */
export function blastBarrels(b: Battle, owner: Character | undefined, x: number, y: number, r: number, spec: WeaponSpec): void {
  const by = owner?.id ?? '', gun = spec.kind === 'pellets' || spec.kind === 'bullet';
  for (const o of b.barrels) {
    const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy), edge = d - BARREL.size;
    if (edge < r) {
      if (spec.fire) { ignite(b, o, by); continue; }
      if (gun && !o.fuse) { b.sounds.push('barrel_ping'); b.particlesBurst(x, y, 8, '#fff3b0', 260, 'spark'); }
      setOff(o, gun ? BARREL.pingDelay : BARREL.chainDelay, by);
    } else if (!gun && edge < r * BARREL.pushReach) {
      const k = BARREL.push * (1 - (edge - r) / (r * (BARREL.pushReach - 1)));
      shove(o, (dx / d) * k, (dy / d) * k - k * 0.35);
      o.by = by || o.by;
    }
  }
  if (spec.status?.id !== 'frozen') for (const oil of b.oils) if (!oil.lit && oil.pts.some((p) => Math.hypot(p.x - x, p.y - y) < r + GAP)) light(b, oil);
}

/** A wrench or hammer swing around (cx, cy): barrels in reach fly off the way the character is aiming. */
export function knockBarrels(b: Battle, c: Character, cx: number, cy: number, reach: number, speed: number, angle: number, weaponId: string): boolean {
  let any = false;
  for (const o of b.barrels) {
    if (Math.hypot(o.x - cx, o.y - cy) > reach + BARREL.size) continue;
    any = true;
    o.vx = 0; o.vy = 0;
    // mostly forwards and always a little up, so it clears bumps
    shove(o, c.facing * speed * Math.max(0.6, Math.abs(Math.cos(angle))), -speed * Math.max(0.22, Math.min(0.75, Math.sin(angle))));
    o.by = c.id; o.dented = true;
    b.weaponEvents.push({ kind: 'impact', x: o.x - c.facing * BARREL.size * 0.7, y: o.y, weaponId, melee: true });
    b.sounds.push('barrel_clang');
  }
  return any;
}

function detonate(b: Battle, o: OilBarrel): void {
  b.barrels = b.barrels.filter((q) => q !== o);
  const credit = isPlayers(b, o.ownerId) || isPlayers(b, o.by);
  const spec: WeaponSpec = { ...getItem('oil_barrel')!.weapon!, damage: BARREL.damage, radius: BARREL.radius, knockback: BARREL.knockback };
  b.weaponEvents.push({ kind: 'impact', x: o.x, y: o.y, weaponId: 'oil_barrel', blast: BARREL.radius });
  b.byBarrel = credit;
  b.explode(b.char(o.by) ?? b.char(o.ownerId), o.x, o.y, { damage: BARREL.damage, radius: BARREL.radius, crater: BARREL.crater, sound: 'barrel_boom', spec, isSub: true });
  b.byBarrel = false;
  b.particlesBurst(o.x, o.y, 16, '#2a2038', 130, 'smoke');
  b.particlesBurst(o.x, o.y, 14, '#ff8a2a', 340, 'spark');
  spill(b, o.x, o.y, BARREL.puddle, true, credit);
}

// ------------------------------------------------------------------ oil

/** Oil runs out to both sides along the ground (or on the water) until a wall or a drop stops it. */
export function spill(b: Battle, x: number, y: number, half: number, lit: boolean, credit: boolean): Oil | null {
  const spot = (px: number, from: number, deep: number) => {
    const g = findGroundY(b.terrain, px, from, Math.min(from + deep, b.terrain.height));
    if (g !== null && g < b.waterLevel) return { x: px, y: g, f: false };
    // no ground above the water: it floats, unless there is rock at the water line
    return b.waterLevel < b.height && b.waterLevel <= from + deep && !b.isSolid(px, b.waterLevel - 2) ? { x: px, y: b.waterLevel, f: true } : null;
  };
  const mid = spot(x, y, 130);
  if (!mid) return null;
  const pts = [mid];
  for (const dir of [-1, 1]) {
    let last = mid;
    for (let d = GAP; d <= half; d += GAP) {
      const p = spot(x + dir * d, last.y - 26, 54);
      if (!p || Math.abs(p.y - last.y) > 26 || (mid.f && !p.f)) break; // floating oil does not climb the shore
      pts.push(p); last = p;
    }
  }
  pts.sort((p, q) => p.x - q.x);
  const oil: Oil = { id: b.nextId(), pts, lit, turns: lit ? BARREL.burnTurns : BARREL.slickTurns, credit };
  b.oils.push(oil);
  return oil;
}

function light(b: Battle, oil: Oil): void {
  if (oil.lit) return;
  oil.lit = true; oil.turns = BARREL.burnTurns;
  b.sounds.push('barrel_whoosh');
}

/** A small fire at (x, y) on the ground: a barrel it touches starts to burn, and oil catches fire. */
export function touchFire(b: Battle, x: number, y: number, r: number, by: string): void {
  for (const o of b.barrels) if (!o.fuse && !o.down && Math.abs(o.x - x) < r + BARREL.size && o.y + BARREL.size > y - 24 && o.y - BARREL.size < y + 8) ignite(b, o, by);
  for (const oil of b.oils) if (!oil.lit && oil.pts.some((p) => Math.abs(p.x - x) < r + GAP / 2 && Math.abs(p.y - y) < 24)) light(b, oil);
}

/** Something burning touches the water here. */
export function fireOnWater(b: Battle, x: number): void {
  for (const oil of b.oils) if (oil.pts.some((p) => p.f && Math.abs(p.x - x) < 24)) light(b, oil);
}

const standsIn = (c: Character, oil: Oil) => oil.pts.some((p) => Math.abs(c.x - p.x) < c.look.size * 0.5 + GAP / 2 && c.y > p.y - 18 && c.y < p.y + 14);

/** Once a round. */
export function ageOil(b: Battle): void {
  for (const oil of b.oils) if (--oil.turns <= 0) for (const p of oil.pts.filter((_, i) => i % 4 === 0)) b.particlesBurst(p.x, p.y - 4, 2, '#4a4058', 40, 'smoke');
  const gone = b.oils.filter((oil) => oil.turns <= 0);
  b.oils = b.oils.filter((oil) => oil.turns > 0);
  // the flames went out under them: no extra hit
  for (const c of b.alive()) if (c.oilBurn && gone.some((oil) => standsIn(c, oil)) && c.id !== b.currentId) { c.statuses = c.statuses.filter((s) => s.id !== 'burning'); c.oilBurn = undefined; }
}

/** The ground changed: barrels near it start moving again, and oil runs down with it. */
export function groundChanged(b: Battle, ev: TerrainEvent): void {
  for (const o of b.barrels) if (Math.hypot(o.x - ev.x, o.y - ev.y) < ev.r + BARREL.size + 6) wake(o);
  for (const oil of b.oils) {
    oil.pts = oil.pts.filter((p) => {
      if (p.f || Math.hypot(p.x - ev.x, p.y - ev.y) > ev.r + 6) return true;
      const g = findGroundY(b.terrain, p.x, p.y - 20, p.y + 70);
      if (g === null || g >= b.waterLevel) return false;
      p.y = g; return true;
    });
  }
}

// ------------------------------------------------------------------ every tick

export function updateBarrels(b: Battle, dt: number): void {
  const r = BARREL.size;
  for (const o of [...b.barrels]) {
    if (o.down > 0) {
      o.down = Math.max(0, o.down - dt);
      if (!o.down) { b.sounds.push('barrel_place'); b.particlesBurst(o.x, o.y + r, 8, b.theme.dirt[0], 100, 'debris'); }
    }
    const hit = o.down ? 0 : stepBarrel(o, b.terrain, dt);
    if (hit > 170) { b.sounds.push('barrel_clang'); b.particlesBurst(o.x, o.y + r, 3, b.theme.dirt[0], 80, 'debris'); }
    if (hit > 520) o.dented = true;
    if (!o.rest && !o.down) bump(b, o);
    // fire on the ground, burning oil (below) and burning characters
    if (!o.fuse) {
      const f = b.fires.find((q) => Math.abs(q.x - o.x) < q.r + r && o.y + r > q.y - 24 && o.y - r < q.y + 8);
      const c = f ? undefined : b.alive().find((q) => isBurning(q) && Math.hypot(q.x - o.x, q.y - q.look.size - o.y) < q.look.size + r + 3);
      if (f) ignite(b, o, f.ownerId); else if (c) ignite(b, o, c.id);
    }
    if (o.fuse) {
      o.fuse -= dt;
      if (o.fuse <= 0) { detonate(b, o); continue; }
    }
    if (o.y > b.waterLevel && b.waterLevel < b.height) {
      if (o.fuse) { detonate(b, o); continue; }
      // it sinks, and its oil floats up
      b.barrels = b.barrels.filter((q) => q !== o);
      b.sounds.push('splash'); b.particlesBurst(o.x, b.waterLevel, 16, '#bfe8ff', 200, 'bubble');
      spill(b, o.x, b.waterLevel - 4, BARREL.slick, false, isPlayers(b, o.ownerId) || isPlayers(b, o.by));
    } else if (o.y > b.height + 60 || o.x < -PHYS.OUT_OF_BOUNDS_MARGIN || o.x > b.width + PHYS.OUT_OF_BOUNDS_MARGIN) b.barrels = b.barrels.filter((q) => q !== o);
  }
  updateOil(b);
}

/** A rolling barrel stops at characters and passes its speed on to other barrels. */
function bump(b: Battle, o: OilBarrel): void {
  const r = BARREL.size;
  if (Math.hypot(o.vx, o.vy) < 50) return;
  for (const c of b.alive()) {
    const dx = c.x - o.x, dy = c.y - c.look.size - o.y, d = Math.hypot(dx, dy) || 1, into = (o.vx * dx + o.vy * dy) / d;
    if (d > r + c.look.size * 0.9 || into < 30) continue;
    o.vx -= (1.2 * into * dx) / d; o.vy -= (1.2 * into * dy) / d;
    if (into > 120) b.sounds.push('barrel_clang');
  }
  for (const q of b.barrels) {
    if (q === o) continue;
    const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1, into = ((o.vx - q.vx) * dx + (o.vy - q.vy) * dy) / d;
    if (d > r * 2 || into < 20) continue;
    const k = 0.85 * into;
    o.vx -= (k * dx) / d; o.vy -= (k * dy) / d;
    shove(q, (k * dx) / d, (k * dy) / d);
    q.by = o.by || q.by;
    if (into > 90) b.sounds.push('barrel_clang');
  }
}

function updateOil(b: Battle): void {
  for (const oil of b.oils) for (const p of oil.pts) if (p.f) p.y = b.waterLevel; // the water can rise
  for (const oil of b.oils) {
    const inside = b.alive().filter((c) => !c.totem && standsIn(c, oil));
    for (const c of inside) if (!c.statuses.some((s) => s.id === 'oiled')) b.addStatus(c, { id: 'oiled', turns: 2, value: 0 });
    if (!oil.lit) {
      if (inside.some(isBurning) || b.fires.some((f) => oil.pts.some((p) => Math.abs(p.x - f.x) < f.r && Math.abs(p.y - f.y) < 24))) light(b, oil);
      continue;
    }
    // Burning lasts one turn and comes back while you stay in, so it is exactly one hit per turn
    for (const c of inside) if (!c.statuses.some((s) => s.id === 'burning')) b.burnFromOil(c, oil.credit);
    for (const o of b.barrels) if (!o.fuse && oil.pts.some((p) => Math.abs(p.x - o.x) < BARREL.size && Math.abs(p.y - o.y - BARREL.size) < 14)) ignite(b, o);
    for (const q of b.oils) if (!q.lit && q.pts.some((p) => oil.pts.some((s) => Math.abs(p.x - s.x) < GAP * 2 && Math.abs(p.y - s.y) < 20))) light(b, q);
    if (b.rng() < 0.12) { const p = oil.pts[Math.floor(b.rng() * oil.pts.length)]; if (p) b.particlesBurst(p.x, p.y - 18, 1, '#2a2038', 26, 'smoke'); }
  }
  b.oils = b.oils.filter((oil) => oil.pts.length);
}

// ------------------------------------------------------------------ for the bots

/** The barrel at a point, or undefined. */
export const barrelAt = (b: Battle, x: number, y: number): OilBarrel | undefined => b.barrels.find((o) => Math.hypot(o.x - x, o.y - y) < BARREL.size);

/** Everything that goes up together when `first` explodes. */
export function chainOf(b: Battle, first: OilBarrel): OilBarrel[] {
  const chain = [first];
  for (let i = 0; i < chain.length; i++) for (const o of b.barrels) if (!chain.includes(o) && Math.hypot(o.x - chain[i].x, o.y - chain[i].y) < BARREL.radius + BARREL.size) chain.push(o);
  return chain;
}

/** Damage a character standing at (x, y) would take if these barrels exploded. */
export function chainDamage(chain: OilBarrel[], c: Character, x = c.x, y = c.y): number {
  return chain.reduce((sum, o) => {
    const d = Math.hypot(x - o.x, y - c.look.size - o.y);
    return d > BARREL.radius + c.look.size ? sum : sum + BARREL.damage * (1 - 0.55 * Math.min(1, Math.max(0, (d - c.look.size * 0.5) / BARREL.radius))) + (d < BARREL.puddle ? BARREL.burnDamage : 0);
  }, 0);
}
