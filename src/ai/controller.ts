/**
 * Bot/boss turn brain. Scores every option (attack with each weapon, heal, shield,
 * reposition, boss abilities) and turns the winner into a short animated plan that
 * drives the battle through the same commands the player uses.
 */
import type { BossAbility, Character } from '../data/types';
import { getItem, isWeapon } from '../data/items';
import { FLOOD_MAX, hammerDamage, poisonResist, type Battle } from '../game/battle';
import { applySpread, solveShot, type Solution } from './solver';
import { findGroundY } from '../terrain/collision';
import { clamp } from '../math/vec';
import { PACE } from '../core/pace';
import { barrelAt, chainDamage, chainOf } from '../game/oilBarrels';
import { targetSpot } from '../game/targeting';
import { BARREL } from '../physics/barrelSettings';

type Step =
  | { t: 'wait'; s: number }
  | { t: 'move'; toX: number; maxS: number }
  | { t: 'aimSolve' }
  | { t: 'aim'; aim: number; facing: 1 | -1 }
  | { t: 'charge'; power: number }
  | { t: 'fire'; target?: { x: number; y: number } }
  | { t: 'select'; weaponId: string }
  | { t: 'ability'; ability: BossAbility }
  | { t: 'end' };

export interface Option { kind: string; score: number; weaponId?: string; ability?: BossAbility; sol?: Solution; target?: Character; /** where to walk */ toX?: number; note: string }

export class BotController {
  private b: Battle;
  private steps: Step[] = [];
  private stepT = 0;
  private me: Character | null = null;
  private moved = false;
  chosen: Option | null = null;
  lastOptions: Option[] = [];

  constructor(battle: Battle) { this.b = battle; }

  /** co-op resync */
  save(): Record<string, unknown> { return { steps: this.steps, stepT: this.stepT, me: this.me?.id ?? null, moved: this.moved }; }
  load(s: Record<string, unknown>): void {
    this.steps = s.steps as Step[]; this.stepT = s.stepT as number; this.moved = s.moved as boolean;
    this.me = s.me ? this.b.char(s.me as string) ?? null : null;
  }

  begin(c: Character): void {
    this.me = c;
    this.moved = false;
    this.steps = [{ t: 'wait', s: PACE.bot.think[c.ai?.difficulty ?? 'medium'] }, { t: 'aimSolve' }];
    this.stepT = 0;
  }

  update(dt: number): void {
    const c = this.me;
    if (!c || !c.alive || this.b.current() !== c) return;
    const s = this.steps[0];
    if (!s) return;
    this.stepT += dt;
    switch (s.t) {
      case 'wait':
        if (this.stepT >= s.s) this.next();
        break;
      case 'move': {
        const dir = s.toX > c.x ? 1 : -1;
        // ledge safety: never walk off into water or a big drop
        const ahead = findGroundY(this.b.terrain, c.x + dir * 14, c.y - 10, this.b.height);
        if (ahead === null || ahead > c.y + 90 || ahead > this.b.waterLevel - 30) { this.next(); break; }
        const before = c.x;
        this.b.move(dir, dt);
        const stuck = Math.abs(c.x - before) < 0.01 && c.grounded;
        if (Math.abs(c.x - s.toX) < 4 || this.stepT > s.maxS || (stuck && this.stepT > 0.3)) {
          if (stuck && c.grounded && this.stepT < s.maxS && Math.abs(c.x - s.toX) > 30 && !(s as any).jumped) {
            (s as any).jumped = true; this.b.jump(false); this.stepT = 0; // hop over the bump
          } else this.next();
        }
        break;
      }
      case 'aimSolve':
        if (!c.grounded) break; // wait until landed
        this.plan(c);
        break;
      case 'select':
        this.b.selectWeapon(s.weaponId);
        this.next();
        break;
      case 'aim': {
        // rotate smoothly to the target angle
        if (c.facing !== s.facing) c.facing = s.facing;
        const d = s.aim - c.aimAngle;
        const stepA = Math.sign(d) * Math.min(Math.abs(d), PACE.bot.aim * dt);
        this.b.setAim(c.aimAngle + stepA, s.facing);
        if (Math.abs(d) < 0.01) this.next();
        break;
      }
      case 'charge':
        c.power = Math.min(s.power, c.power + dt * PACE.bot.charge);
        this.b.charging = true;
        if (c.power >= s.power - 1e-3) this.next();
        break;
      case 'fire':
        this.b.charging = false;
        if (!this.b.fire(c.power, s.target)) { this.b.skipTurn(); this.steps = []; break; }
        // multi-shot weapons (Hunting Rifle): aim again and take the next shot
        this.steps = this.b.phase === 'aim' && this.b.shotsThisTurn > 0 ? [{ t: 'wait', s: PACE.bot.betweenShots }, { t: 'aimSolve' }] : [];
        this.stepT = 0;
        break;
      case 'ability': {
        const ab = s.ability;
        this.steps = [];
        this.useAbility(c, ab);
        break;
      }
      case 'end':
        this.b.skipTurn();
        this.steps = [];
        break;
    }
  }

  private next(): void { this.steps.shift(); this.stepT = 0; }

  /** Score all options and build the remaining plan. */
  private plan(c: Character): void {
    const opts = this.scoreOptions(c);
    this.lastOptions = opts;
    const best = opts.sort((a, b) => b.score - a.score)[0];
    this.chosen = best ?? null;
    this.steps.shift();
    if (!best) { this.steps = [{ t: 'end' }]; return; }

    if (best.kind === 'avoid' && best.toX !== undefined) {
      this.moved = true;
      this.steps = [{ t: 'move', toX: best.toX, maxS: 3 }, { t: 'wait', s: PACE.bot.afterWalk }, { t: 'aimSolve' }];
      return;
    }
    if (best.kind === 'reposition' && best.target) {
      this.moved = true;
      const dir = best.target.x > c.x ? 1 : -1;
      const toX = this.shortOfBarrels(c, clamp(c.x + dir * 200, 30, this.b.width - 30));
      this.steps = [{ t: 'move', toX, maxS: 3.5 }, { t: 'wait', s: PACE.bot.afterWalk }, { t: 'aimSolve' }];
      return;
    }
    if (best.kind === 'retreat') {
      this.moved = true;
      const enemy = this.b.enemiesOf(c)[0];
      const dir = enemy && enemy.x > c.x ? -1 : 1;
      this.steps = [{ t: 'move', toX: this.shortOfBarrels(c, clamp(c.x + dir * 150, 30, this.b.width - 30)), maxS: 3 }, { t: 'wait', s: PACE.bot.afterWalk }, { t: 'aimSolve' }];
      return;
    }
    if (best.kind === 'ability' && best.ability) {
      this.steps = [{ t: 'wait', s: PACE.bot.beforeUse }, { t: 'ability', ability: best.ability }];
      return;
    }
    if ((best.kind === 'heal' || best.kind === 'shield') && best.weaponId) {
      this.steps = [{ t: 'select', weaponId: best.weaponId }, { t: 'wait', s: PACE.bot.beforeUse }, { t: 'fire' }];
      return;
    }
    if (best.kind === 'attack' && best.weaponId && best.sol) {
      const spec = getItem(best.weaponId)!.weapon!;
      const diff = c.ai?.difficulty ?? 'medium';
      const aimed = spec.targeted ? best.sol : applySpread(best.sol, diff, this.b.rng, !!spec.fixedPower);
      const facing: 1 | -1 = Math.cos(aimed.angle) >= 0 ? 1 : -1;
      const aim = facing === 1 ? aimed.angle : Math.PI - aimed.angle;
      this.b.aiDebug = { points: best.sol.sim.points, impact: { x: best.sol.sim.x, y: best.sol.sim.y }, target: best.target ? { x: best.target.x, y: best.target.y - best.target.look.size } : null };
      let target: { x: number; y: number } | undefined;
      if (spec.targeted && best.target) {
        const err = { easy: 70, medium: 35, hard: 15, boss: 10 }[diff];
        target = { x: best.target.x + (this.b.rng() - 0.5) * 2 * err, y: best.target.y };
      }
      this.steps = [{ t: 'select', weaponId: best.weaponId }, { t: 'aim', aim: clamp(aim, -1.48, 1.55), facing }];
      if (!spec.fixedPower && !spec.targeted) this.steps.push({ t: 'charge', power: aimed.power });
      this.steps.push({ t: 'wait', s: PACE.bot.beforeShot }, { t: 'fire', target });
      return;
    }
    this.steps = [{ t: 'end' }];
  }

  /** How close to an oil barrel is too close. */
  private danger = (c: Character) => BARREL.radius + c.look.size + 12;

  /** Stop a walk before it ends next to an oil barrel. */
  private shortOfBarrels(c: Character, toX: number): number {
    const dir = Math.sign(toX - c.x), near = this.danger(c);
    for (const o of this.b.barrels) if (Math.abs(o.y - c.y) < 120 && (o.x - c.x) * dir > 0 && Math.abs(toX - o.x) < near) toX = dir > 0 ? Math.max(c.x, Math.min(toX, o.x - near)) : Math.min(c.x, Math.max(toX, o.x + near));
    return toX;
  }

  /** A place to walk to, away from the oil barrels beside `c`; undefined when it is safe or there is nowhere to go. */
  private awayFromBarrels(c: Character): number | undefined {
    const b = this.b, near = this.danger(c), all = b.barrels;
    const risk = (x: number, y: number) => all.reduce((s, o) => s + Math.max(0, near - Math.hypot(o.x - x, o.y - (y - c.look.size))), 0);
    const now = risk(c.x, c.y);
    if (!now) return undefined;
    let best: number | undefined, least = now * 0.6;
    for (const dir of [-1, 1]) {
      let y = c.y;
      for (let d = 10; d <= 220; d += 10) {
        const x = c.x + dir * d, gy = findGroundY(b.terrain, x, y - 14);
        if (x < 30 || x > b.width - 30 || gy === null || gy < y - 12 || gy > y + 60 || gy > b.waterLevel - 30) break; // a wall, a drop or water
        y = gy;
        const r = risk(x, y) + d * 0.02; // the nearest of the safe places
        if (r < least) { least = r; best = x; }
      }
    }
    return best;
  }

  /** Damage to enemies minus harm to its own side when this chain of barrels goes up. */
  private worth(c: Character, chain: ReturnType<typeof chainOf>): number {
    const b = this.b, foes = b.enemiesOf(c).reduce((s, t) => s + Math.min(t.hp, chainDamage(chain, t)), 0);
    const own = b.alive(c.team).reduce((s, t) => s + chainDamage(chain, t) * (t === c ? 2 : 1), 0);
    return foes - own * 1.5;
  }

  scoreOptions(c: Character): Option[] {
    const b = this.b;
    const out: Option[] = [];
    const enemies = b.enemiesOf(c);
    if (!enemies.length) return out;
    const hpFrac = c.hp / c.stats.maxHp;
    const cy = c.y - c.look.size;

    // --- first of all: not next to an oil barrel
    if (!this.moved && b.shotsThisTurn === 0 && b.barrels.length) {
      const toX = this.awayFromBarrels(c);
      if (toX !== undefined) return [{ kind: 'avoid', toX, score: 100, note: 'step away from a barrel' }];
    }
    // barrels worth shooting
    const barrels = b.barrels.map((o) => ({ o, worth: this.worth(c, chainOf(b, o)) }));

    // --- attacks: every usable weapon vs every enemy
    for (const id of c.quickBar) {
      const it = getItem(id);
      if (!isWeapon(it)) continue;
      const ammo = c.ammo[id];
      if (ammo !== -1 && !(ammo > 0)) continue;
      if (b.shotsThisTurn > 0 && id !== c.weaponId) continue; // finishing a multi-shot weapon
      const spec = it.weapon;
      if (['jetpack', 'heal', 'shield', 'bunker', 'drill', 'dynamite'].includes(spec.kind)) continue;
      for (const t of enemies) {
        const ty = t.y - t.look.size;
        const dist = Math.hypot(t.x - c.x, ty - cy);
        let sol: Solution | null = null;
        let expected = 0;
        if (spec.kind === 'melee' || spec.kind === 'hammer') {
          if (dist < c.look.size + t.look.size + 26) expected = spec.kind === 'hammer' ? hammerDamage(t.hp) : spec.damage * 1.1 + 15; // knockback into water bonus
          else continue;
          sol = { angle: t.x > c.x ? 0.5 : Math.PI - 0.5, power: 1, miss: 0, score: 0, sim: { end: 'hit', x: t.x, y: ty, time: 0, points: [] } };
        } else if (spec.targeted) {
          expected = targetSpot(b, c, spec, t.x, ty, 1).ok ? spec.damage * (spec.count ?? 1) * 0.45 : 0; // nothing falls through a ceiling
          sol = { angle: 1.2, power: 1, miss: 0, score: 0, sim: { end: 'hit', x: t.x, y: ty, time: 0, points: [] } };
        } else {
          if (spec.kind === 'pellets' && dist > 420) continue;
          sol = solveShot({
            fromX: c.x, fromY: cy, targetX: t.x, targetY: ty, spec, wind: b.wind, isSolid: b.isSolid, bounds: b.bounds(),
            muzzle: c.look.size + 8,
            bodyAt: (x, y) => {
              const o = barrelAt(b, x, y);
              if (o) return (barrels.find((q) => q.o === o)?.worth ?? 0) < 0 ? 'friend' : null; // would hurt its own side
              for (const o of b.alive()) {
                if (Math.hypot(o.x - x, o.y - o.look.size - y) < o.look.size) return o.id === t.id ? 'target' : o.id === c.id ? 'self' : o.team === c.team ? 'friend' : 'target';
              }
              return null;
            },
          });
          const r = Math.max(spec.radius, spec.gasOnly ? spec.cloud?.radius ?? 10 : 10) + t.look.size;
          const hitQ = sol.miss <= 0 ? 1 : clamp(1 - sol.miss / (r * 1.6), 0, 1);
          const accuracy = { easy: 0.55, medium: 0.75, hard: 0.9, boss: 0.95 }[c.ai?.difficulty ?? 'medium'];
          const per = spec.kind === 'pellets' ? spec.damage * (spec.count ?? 1) * 0.6 : spec.damage;
          expected = per * hitQ * accuracy;
          if (spec.cluster) expected += spec.cluster.damage * 1.2 * hitQ;
          if (spec.chain) expected += spec.chain.damage * 0.3;
          if (spec.status?.id === 'poison') expected += spec.status.value * 1.5 * hitQ;
          if (spec.status?.id === 'frozen') expected += 25 * hitQ;
          if (spec.gasOnly && spec.cloud) expected += spec.cloud.damage * 1.2 * hitQ * (1 - poisonResist(t)); // the cloud hurts every round
          if (sol.score < -500) expected = 0; // self-damage risk or friendly fire
        }
        // prefer finishing weak targets and conserve limited ammo a little
        const finish = t.hp <= expected * c.stats.damageMult ? 25 : 0;
        const ammoCost = ammo === -1 ? 0 : 4;
        out.push({ kind: 'attack', score: expected * c.stats.damageMult + finish - ammoCost, weaponId: id, sol: sol ?? undefined, target: t, note: `${it.name} -> ${t.name}` });
      }
      // --- or a barrel standing near an enemy
      if (!['bullet', 'pellets', 'rocket', 'mortar', 'molotov'].includes(spec.kind) || spec.gasOnly) continue;
      for (const { o, worth } of barrels) {
        if (worth < 12 || (spec.kind === 'pellets' && Math.hypot(o.x - c.x, o.y - cy) > 380)) continue;
        const sol = solveShot({
          fromX: c.x, fromY: cy, targetX: o.x, targetY: o.y, spec, wind: b.wind, isSolid: b.isSolid, bounds: b.bounds(), muzzle: c.look.size + 8,
          bodyAt: (x, y) => {
            if (barrelAt(b, x, y) === o) return 'target';
            const who = b.alive().find((q) => Math.hypot(q.x - x, q.y - q.look.size - y) < q.look.size);
            return !who ? null : who === c ? 'self' : 'friend';
          },
        });
        const reach = spec.radius + BARREL.size, hitQ = sol.miss <= 0 ? 1 : sol.miss < reach ? 0.7 : 0;
        if (!hitQ || sol.score < -500) continue;
        const accuracy = { easy: 0.55, medium: 0.75, hard: 0.9, boss: 0.95 }[c.ai?.difficulty ?? 'medium'];
        out.push({ kind: 'attack', score: worth * hitQ * accuracy * c.stats.damageMult - (ammo === -1 ? 0 : 4), weaponId: id, sol, note: `${it.name} -> barrel` });
      }
    }

    const bestAttack = out.reduce((m, o) => Math.max(m, o.score), 0);
    if (b.shotsThisTurn > 0) return out; // mid multi-shot: only the next shot

    // --- heal / shield
    const has = (id: string) => c.ammo[id] === -1 || (c.ammo[id] ?? 0) > 0;
    if (has('medkit') && hpFrac < 0.45) out.push({ kind: 'heal', weaponId: 'medkit', score: 80 * (1 - hpFrac) + 10, note: 'heal' });
    if (has('bubble_shield') && hpFrac < 0.5 && !c.statuses.some((s) => s.id === 'shield')) out.push({ kind: 'shield', weaponId: 'bubble_shield', score: 45, note: 'shield' });

    // --- reposition: when blocked / nothing good, or low HP retreat
    if (!this.moved) {
      const nearest = enemies.slice().sort((a, b2) => Math.abs(a.x - c.x) - Math.abs(b2.x - c.x))[0];
      if (bestAttack < 18) out.push({ kind: 'reposition', target: nearest, score: 20, note: 'move closer (no clean shot)' });
      if (hpFrac < 0.3 && Math.abs(nearest.x - c.x) < 200 && !c.ai?.bossId) out.push({ kind: 'retreat', score: 30, note: 'retreat (low HP)' });
    }

    // --- boss abilities
    const bs = b.boss;
    if (bs && c.id === bs.charId) {
      for (const ab of bs.def.abilities) {
        // co-op bosses unlock every ability one phase earlier
        if (ab.fromPhase - (b.setup.coop ? 1 : 0) > bs.phase) continue;
        if ((bs.cooldowns[ab.kind] ?? 0) > b.turnNo) continue;
        const minionsAlive = b.alive('enemy').filter((x) => x.id !== c.id).length;
        let s = 0;
        switch (ab.kind) {
          case 'summon': s = minionsAlive < 2 ? 70 : 0; break;
          case 'armor': s = !c.statuses.some((x) => x.id === 'armored') ? 40 + (1 - hpFrac) * 40 : 0; break;
          case 'heal': s = hpFrac < 0.7 ? 30 + (1 - hpFrac) * 80 : 0; break;
          case 'teleport': { const h = b.hero(); s = h && Math.abs(h.x - c.x) < 260 ? 75 : bestAttack < 18 ? 50 : 0; break; }
          case 'telegraph_barrage': s = b.telegraphs.length ? 0 : 62; break;
          case 'poison_rain': s = 58; break;
          case 'flood': s = b.waterStart - b.waterLevel < FLOOD_MAX ? 54 : 0; break;
          case 'gale': s = b.galeTurns > 0 ? 0 : 44; break;
        }
        if (s > 0) out.push({ kind: 'ability', ability: ab, score: s + b.rng() * 8, note: ab.text });
      }
    }
    return out;
  }

  private useAbility(c: Character, ab: BossAbility): void {
    const b = this.b;
    const bs = b.boss;
    if (!bs) { b.skipTurn(); return; }
    bs.cooldowns[ab.kind] = b.turnNo + ab.cooldown * 2;
    b.banner = { text: `${c.name} ${ab.text}`, t: 2.2, color: '#ffb0ff' };
    b.sounds.push('phase');
    let freeAction = false;
    switch (ab.kind) {
      case 'summon': b.summonMinions(ab.value); break;
      case 'armor': b.armorUp(c, ab.value); break;
      case 'heal': b.heal(c, ab.value); break;
      case 'teleport': b.teleport(c); freeAction = true; break;
      case 'poison_rain': b.poisonRain(c, ab.value); break;
      case 'flood': b.flood(ab.value); break;
      case 'gale': b.gale(ab.value); freeAction = true; break;
      case 'telegraph_barrage': {
        const h = b.hero();
        if (h) b.telegraph(c, h.x, ab.value, 30 * c.stats.damageMult);
        break;
      }
    }
    if (freeAction) {
      // teleport then attack from the new spot
      this.moved = true;
      this.steps = [{ t: 'wait', s: PACE.bot.afterTeleport }, { t: 'aimSolve' }];
      return;
    }
    b.endTurn();
  }

  /** Used by tests/debug: where would a bot stand on the ground at x? */
  groundAt(x: number): number | null { return findGroundY(this.b.terrain, x, 0); }
}
