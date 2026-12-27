import { describe, expect, it } from 'vitest';
import { ACTIONS, FLIP_BACK, createCharacter, inAir, playBackflip, playDamage, playIdle, playJump, playWalk, poseBones, poseOf, setLowHp, updateCharacter, walkSpeed } from '../src/anim/characterAnim';
import type { AnimatedCharacter, Bone } from '../src/anim/characterAnim';

const DT = 1 / 120;
const make = () => createCharacter({ species: 'felid', body: '#bd7d49', belly: '#f8e6c4', size: 82 }, { x: 500, y: 300, scale: 1 });
const run = (c: AnimatedCharacter, secs: number, each?: () => void) => { for (let i = 0; i < Math.round(secs / DT); i++) { updateCharacter(c, DT); each?.(); } };
const at = (c: AnimatedCharacter, bone: Bone, x: number, y: number) => { const m = poseBones(poseOf(c))[bone]; return [m[0] * x + m[2] * y + m[4] + c.x * c.facing, m[1] * x + m[3] * y + m[5]]; };

const FILES = import.meta.glob<string>('../src/assets/*.svg', { query: '?raw', import: 'default', eager: true });

describe('character animations', () => {
  it('every character has its eyes and feet where the animations expect them', () => {
    const shapes = (f: string) => {
      const svg = FILES[`../src/assets/${f}.svg`];
      const paths = (id: string) => [...(svg.split(`<g id="${id}"`)[1] ?? '').split('\n</g>')[0].matchAll(/ d="([^"]+)" fill="(?!none)/g)].map((m) => m[1]);
      return { eyes: paths('eyes').slice(0, 2), feet: paths('feet').slice(0, 2) };
    };
    const cat = shapes('felid');
    expect(cat.eyes).toHaveLength(2); expect(cat.feet).toHaveLength(2);
    for (const f of ['rat', 'frog', 'mole', 'stoneborn', 'crow', 'dragon']) {
      const other = shapes(f);
      expect(other.eyes, f).toEqual(cat.eyes); expect(other.feet, f).toEqual(cat.feet);
    }
  });

  it('a backflip turns once and lands upright, one step back, on the ground', () => {
    const c = make();
    expect(playBackflip(c)).toBe(true);
    expect(playJump(c)).toBe(false); // no second jump in the air
    let least = 0;
    run(c, ACTIONS.backflip.land - 0.02, () => { least = Math.min(least, poseOf(c).spin); });
    expect(least).toBeCloseTo(-Math.PI * 2, 5);
    expect(inAir(c)).toBe(true);
    run(c, 2);
    expect(c.action).toBeUndefined();
    expect(c.x).toBeCloseTo(500 - FLIP_BACK);
    expect(poseOf(c)).toMatchObject({ x: 0, y: 0 });
    expect(Math.abs(poseOf(c).spin)).toBe(0);
  });

  it('a hit flashes white for 0.08 s, shakes for 0.15 s and shows the hurt face for 0.3 s', () => {
    const c = make();
    playDamage(c, 25);
    run(c, 0.05); expect(poseOf(c).x).toBeLessThan(-5); expect(poseOf(c).flash).toBeGreaterThan(0.3);
    run(c, 0.05); expect(poseOf(c).flash).toBe(0);
    run(c, 0.07); expect(poseOf(c).x).toBeCloseTo(0);
    run(c, 0.1, () => expect(poseOf(c).red).toBe(0)); expect(poseOf(c).face).toBe('hurt');
    run(c, 0.1); expect(c.hit).toBeUndefined(); expect(poseOf(c).face).not.toBe('hurt');
  });

  it('the body keeps its shape while walking, with full or low HP', () => {
    for (const low of [false, true]) {
      const c = make(); playWalk(c); setLowHp(c, low); run(c, 1);
      run(c, 2, () => expect([poseOf(c).sx, poseOf(c).sy]).toEqual([1, 1]));
    }
  });

  it('low HP mixes with walking: slower and with the tired face', () => {
    const fit = make(), weak = make();
    playWalk(fit); playWalk(weak); setLowHp(weak, true);
    run(fit, 1); run(weak, 1);
    expect(walkSpeed(weak)).toBeLessThan(walkSpeed(fit) * 0.5);
    expect(weak.walkPhase).toBeLessThan(fit.walkPhase * 0.75);
    expect(poseOf(weak).face).toMatch(/^tired/);
    setLowHp(weak, false); run(weak, 1);
    expect(poseOf(weak).face).toMatch(/^(normal|blink)$/);
  });

  it('nothing pops: no part leaps between two frames, whatever is started when', () => {
    const c = make(), moves = [() => playWalk(c), () => playIdle(c), () => playJump(c), () => playBackflip(c), () => playDamage(c, 9), () => setLowHp(c, !c.lowHp)];
    const spots: [Bone, number, number][] = [['body', 128, 68], ['tail', 20, 140], ['handFront', 96, 191], ['handBack', 211, 190], ['footNear', 94, 230], ['footFar', 172, 230], ['weapon', 40, 150]];
    let last = spots.map((s) => at(c, ...s)), worst = 0, what = '';
    for (let i = 0; i < 120 * 60; i++) {
      if (i % 37 === 0) moves[(i * 7 + (i >> 5)) % moves.length]();
      updateCharacter(c, DT);
      const now = spots.map((s) => at(c, ...s));
      now.forEach((p, k) => { const d = Math.hypot(p[0] - last[k][0], p[1] - last[k][1]); if (!(d <= worst)) { worst = d; what = `${spots[k][0]} at ${i}`; } });
      last = now;
    }
    // the fastest honest motion is the outside of the backflip
    expect(worst, what).toBeLessThan(25);
  });
});
