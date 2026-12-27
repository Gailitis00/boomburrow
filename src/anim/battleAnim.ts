/**
 * Plays the character animations in a battle. It only watches the characters (where they are, whether they stand,
 * how much HP they have) and never changes them, so the fight itself, the AI and online co-op are not affected.
 */
import type { Character } from '../data/types';
import { PHYS } from '../physics/constants';
import { LOW_HP, cancelAction, createCharacter, crouch, followFlip, inAir, land, playHit, playIdle, playWalk, poseOf, setLowHp, takeOff, updateCharacter } from './characterAnim';
import type { AnimatedCharacter, Pose } from './characterAnim';
import { drawCharacterEffects, rigReady } from './characterRig';
import { SVG_R } from '../render/svgCritters';

/** Leaning into a run, and into a jump, radians. */
const RUN_LEAN = 0.05;
/** Shorter drops than this are only bumps in the ground, seconds. */
const BUMP = 0.1;
/** No movement for this long means standing still (some frames have no physics step in them), seconds. */
const STILL = 0.07;

interface Seen { anim: AnimatedCharacter; x: number; y: number; hp: number; grounded: boolean; air: number; still: number; flipping: boolean; /** falling speed of the last frame, px/s */ vy: number; crouching: boolean }

export class BattleAnimator {
  private seen = new Map<string, Seen>();

  constructor(chars: Character[]) { for (const c of chars) this.meet(c); }

  private meet(c: Character): Seen {
    if (typeof document !== 'undefined' && !c.totem) rigReady(c.look); // start loading its pictures
    const anim = createCharacter(c.look, { x: c.x, y: c.y, scale: c.look.size / SVG_R, facing: c.facing, seed: this.seen.size * 17 + 5 });
    const s: Seen = { anim, x: c.x, y: c.y, hp: c.hp, grounded: c.grounded, air: 0, still: 1, flipping: false, vy: 0, crouching: false };
    this.seen.set(c.id, s);
    return s;
  }

  update(chars: Character[], dt: number): void {
    for (const c of chars) {
      if (c.totem) continue;
      const s = this.seen.get(c.id) ?? this.meet(c), a = s.anim;
      const moved = Math.hypot(c.x - s.x, c.y - s.y);
      if (a.facing !== c.facing) { a.turned = 0; a.sway = -a.sway; a.swaySpeed = -a.swaySpeed; }
      Object.assign(a, { x: c.x, y: c.y, facing: c.facing, look: c.look });
      a.dusty = !c.climb;

      // walking, on the ground or along a wall
      s.still = c.grounded && s.grounded && moved > 0.05 && moved < 40 ? 0 : s.still + dt;
      if (c.grounded && s.still < STILL) playWalk(a); else playIdle(a);
      // the legs keep time with the ground, and the body leans into a start and rocks back after a stop
      const run = Math.min(1.3, Math.abs(c.walkV ?? 1));
      a.pace = a.walking ? Math.max(0.5, run * Math.min(1.3, c.stats.mobility)) : 1;
      a.swayTo = a.walking ? RUN_LEAN * run : 0;

      // in the air
      const flipping = c.spin !== undefined, held = !!(c.rope || c.drill || c.climb || c.cling);
      if (held) { cancelAction(a); s.air = 0; }
      else if (c.crouch && c.grounded) { if (!s.crouching) crouch(a, c.crouch.back ? 'backflip' : 'jump'); }
      else if (!c.grounded) {
        if (flipping && !s.flipping) takeOff(a, 'backflip');
        else if ((s.grounded || s.crouching) && c.vy < -150) takeOff(a, 'jump');
        else if (!inAir(a) && s.air > BUMP) takeOff(a, 'fall');
        s.air += dt;
      } else { if (a.action?.crouching) cancelAction(a); land(a, s.air < BUMP, s.vy / -PHYS.JUMP_VY); s.air = 0; }

      if (c.hp < s.hp && c.alive) playHit(a, (Math.sign(c.vx) || -c.facing) as 1 | -1);
      setLowHp(a, c.alive && c.hp / c.stats.maxHp < LOW_HP);

      // frozen solid: nothing moves, unless a hit knocks it about
      const solid = c.grounded && !a.hit && c.statuses.some((q) => q.id === 'frozen');
      // flying, gliding and hanging at the top of a long flight look calm, not like a leap
      updateCharacter(a, solid ? 0 : dt, !flipping && s.air > 0.7 && Math.abs(c.vy) < 130);
      // the tuck and the reach for the ground keep time with the turn, however long the flight is
      if (c.flip && c.spin !== undefined) followFlip(a, c.spin / (Math.PI * 2));
      Object.assign(s, { x: c.x, y: c.y, hp: c.hp, grounded: c.grounded, flipping, vy: c.vy, crouching: !!c.crouch });
    }
  }

  pose(c: Character): Pose | undefined {
    const s = this.seen.get(c.id);
    return s && poseOf(s.anim);
  }

  drawEffects(g: CanvasRenderingContext2D): void { for (const s of this.seen.values()) drawCharacterEffects(g, s.anim); }
}
