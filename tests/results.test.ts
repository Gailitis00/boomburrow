import { describe, expect, it } from 'vitest';
import { Battle } from '../src/game/battle';
import { newProfile, migrate } from '../src/rpg/profile';
import { performanceShare, settleBattle } from '../src/rpg/rewards';
import { REWARDS } from '../src/data/rewardSettings';
import { matchResult, starGoals } from '../src/rpg/matchResult';
import { Timeline, linear, outBack } from '../src/anim/timeline';

const NOON = new Date(2026, 11, 24, 12).getTime();
function over(result: 'win' | 'lose', p = newProfile(), stats: Partial<Battle['stats']> = {}, bots = 2) {
  const b = new Battle({ mode: 'arena', seed: 9, difficulty: 'medium', bots }, p);
  Object.assign(b.stats, stats); b.result = result;
  // a full, played match (short losses pay nothing, see REWARDS.losses)
  b.clock = 300; b.turnNo = 12; b.turnsBy = { [b.localHero()!.id]: 4 }; b.stats.damageDealt ||= 100;
  if (result === 'win') for (const c of b.chars) if (c.team === 'enemy') { c.hp = 0; c.alive = false; }
  return b;
}

describe('win bonuses', () => {
  it('a streak adds 5% for each win before this one, up to 25%, and nothing else is flat', () => {
    const p = newProfile(), pays = Array.from({ length: 8 }, () => settleBattle(p, over('win', p), NOON));
    expect(pays.map((q) => q.streakCoins)).toEqual([0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.25, 0.25].map((k) => Math.round(90 * k)));
    for (const q of pays) { expect(q.baseCoins).toBe(90); expect(q.coins).toBe(q.baseCoins + q.performanceCoins + q.streakCoins); }
  });
  it('performance: nothing for nothing, more for faster damage and knockouts, never over 20%', () => {
    const share = (damageDealt: number, kills: number, turns: number) => { const b = over('win', undefined, { damageDealt, kills }); b.turnsBy = { [b.localHeroId]: turns }; return performanceShare(b); };
    expect(share(0.001, 0, 5)).toBeCloseTo(0);
    expect(share(300, 2, 20)).toBeGreaterThan(0); expect(share(300, 2, 12)).toBeGreaterThan(share(300, 2, 20)); expect(share(300, 2, 20)).toBeGreaterThan(share(150, 2, 20));
    expect(share(99999, 3, 1)).toBeCloseTo(REWARDS.performance.max);
  });
  it('a defeat ends the streak and pays the same however close it was', () => {
    const p = newProfile(); p.streak = { wins: 4 };
    const far = settleBattle(p, over('lose', p), NOON);
    expect(p.streak.wins).toBe(0); expect([far.coins, far.xp]).toEqual([36, 30]);
    const b = over('lose', p); for (const c of b.chars) if (c.team === 'enemy') c.hp = 1;
    expect(settleBattle(p, b, NOON).coins).toBe(36);
  });
  it('older saves start without a streak', () => {
    const old = JSON.parse(JSON.stringify(newProfile())); delete old.streak;
    expect(migrate(old).streak).toEqual({ wins: 0 });
  });
});

describe('match result', () => {
  it('stars: won, little damage, and a trick shot or a big one', () => {
    const earned = (s: Partial<Battle['stats']>, r: 'win' | 'lose' = 'win') => starGoals(over(r, undefined, s)).map((q) => q.earned);
    expect(earned({ damageTaken: 0, trickShots: 1 })).toEqual([true, true, true]);
    expect(earned({ damageTaken: 160, bestShot: 20 })).toEqual([true, false, false]);
    expect(earned({ damageTaken: 160, bestShot: 250 })).toEqual([true, false, true]);
    expect(earned({ trickShots: 1 }, 'lose')).toEqual([false, false, false]);
  });
  it('carries the rewards of the payout', () => {
    const p = newProfile(), b = over('win', p, { damageDealt: 300 }); b.loot = { scrap: 2 };
    const pay = settleBattle(p, b), r = matchResult(b, pay);
    expect([r.coins, r.xp, r.materials]).toEqual([pay.coins, pay.xp, { scrap: 2 }]);
  });
  it('the breakdown always adds up to the coins, for wins, cut losses and bosses', () => {
    const p = newProfile(), check = (b: Battle) => { const r = matchResult(b, settleBattle(p, b)); expect(r.breakdown.reduce((n, q) => n + q.coins, 0)).toBe(r.coins); return r.breakdown.map((q) => q.label); };
    check(over('win', p)); expect(check(over('win', p))).toEqual(['Base', 'Performance', 'Win streak']);
    expect(check(over('lose', p))).toEqual(['Base']);
    const quick = over('lose', p); quick.clock = 5; expect(check(quick)).toEqual(['Base', 'Too short']);
    const boss = new Battle({ mode: 'boss', seed: 1, difficulty: 'medium', bossId: 'mech', nodeId: 'n_mech' }, p); boss.result = 'win';
    expect(check(boss)).toEqual(['First win today']); expect(check(boss)).toEqual(['Boss beaten again today']);
  });
});

describe('best and trick shots', () => {
  function shoot(setup: (b: Battle) => void) {
    const b = new Battle({ mode: 'arena', seed: 5, difficulty: 'easy', bots: 1 }, newProfile()), foe = b.chars.find((c) => c.team === 'enemy')!, hero = b.hero()!;
    foe.x = hero.x + 100; b.phase = 'aim'; b.currentId = hero.id; hero.grounded = true; hero.weaponId = 'bazooka';
    setup(b); expect(b.fire(0.5)).toBe(true); b.damage(hero, foe, 20, undefined, { fixed: true }); b.damage(hero, foe, 15, undefined, { fixed: true });
    b.damage(hero, foe, 9, undefined, { fixed: true, element: 'fire' });
    return b.stats;
  }
  it('adds up the hits of one shot, without burning', () => { const s = shoot(() => {}); expect([s.bestShot, s.trickShots]).toEqual([35, 0]); });
  it('from mid-air it is one trick shot', () => { expect(shoot((b) => { b.hero()!.grounded = false; }).trickShots).toBe(1); });
});

describe('timeline', () => {
  it('starts hidden, plays in order, and skips to the same end without the sounds', () => {
    const run = (skipAt: number | null) => {
      const t = new Timeline(), v = { a: -1, b: -1, heard: 0, ended: 0 };
      t.add(0, 0.5, linear, (u) => { v.a = u; }); t.add(1, 0.5, outBack, (u) => { v.b = u; });
      t.cue(1, () => { v.heard++; }); t.end(() => { v.ended++; });
      expect(v.a).toBe(0); expect(v.b).toBeCloseTo(0);
      for (let i = 0; i < 100; i++) { if (skipAt === i) t.skip(); t.advance(0.02); }
      return v;
    };
    expect(run(null)).toEqual({ a: 1, b: 1, heard: 1, ended: 1 });
    expect(run(10)).toEqual({ a: 1, b: 1, heard: 0, ended: 1 });
  });
});
