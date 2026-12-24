import { describe, expect, it } from 'vitest';
import { Battle } from '../src/game/battle';
import { newProfile, migrate } from '../src/rpg/profile';
import { CARD_ODDS, dealCards, settleBattle, takeCard } from '../src/rpg/rewards';
import { matchResult, soClose, starGoals } from '../src/rpg/matchResult';
import { Timeline, linear, outBack } from '../src/anim/timeline';
import { getItem } from '../src/data/items';

const DAY = 24 * 3600_000, NOON = new Date(2026, 11, 24, 12).getTime();
function over(result: 'win' | 'lose', p = newProfile(), stats: Partial<Battle['stats']> = {}, bots = 2) {
  const b = new Battle({ mode: 'arena', seed: 9, difficulty: 'medium', bots }, p);
  Object.assign(b.stats, stats); b.result = result;
  if (result === 'win') for (const c of b.chars) if (c.team === 'enemy') { c.hp = 0; c.alive = false; }
  return b;
}

describe('win bonuses', () => {
  it('first win of the day pays 100 once, and a streak grows by 10% a win up to 50%', () => {
    const p = newProfile(), pays = Array.from({ length: 7 }, () => settleBattle(p, over('win', p), NOON));
    expect(pays[0].bonuses.map((b) => b.id)).toEqual(['first']);
    expect(pays[0].coins).toBe(pays[0].baseCoins + 100);
    expect(pays[2].bonuses).toEqual([{ id: 'streak', label: 'WIN STREAK x3', value: '+30%', coins: Math.round(pays[2].baseCoins * 0.3) }]);
    expect(pays[6].bonuses[0].value).toBe('+50%');
    expect(settleBattle(p, over('win', p), NOON + DAY).bonuses.map((b) => b.id)).toEqual(['streak', 'first']);
  });
  it('a defeat ends the streak and pays more the closer it was', () => {
    const p = newProfile(); p.streak = { wins: 4, lastWin: '' };
    const far = settleBattle(p, over('lose', p), NOON);
    expect(p.streak.wins).toBe(0); expect(far.coins).toBeGreaterThan(0); expect(far.xp).toBeGreaterThan(0);
    const b = over('lose', p); for (const c of b.chars) if (c.team === 'enemy') c.hp = 1;
    expect(settleBattle(p, b, NOON).coins).toBeGreaterThan(far.coins * 2);
  });
  it('older saves start without a streak', () => {
    const old = JSON.parse(JSON.stringify(newProfile())); delete old.streak;
    expect(migrate(old).streak).toEqual({ wins: 0, lastWin: '' });
  });
});

describe('bonus cards', () => {
  it('hold coins, materials, or rarely a mask the player does not own', () => {
    const p = newProfile(); let masks = 0;
    let seed = 1; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 1000; i++) for (const c of dealCards(p, 300, rand)) {
      if (c.kind === 'coins') expect(c.coins).toBeGreaterThanOrEqual(20);
      else expect(getItem(c.id)!.category).toBe(c.kind);
      if (c.kind === 'mask') masks++;
    }
    expect(masks / 3000).toBeGreaterThan(CARD_ODDS.mask / 2); expect(masks / 3000).toBeLessThan(CARD_ODDS.mask * 1.6);
  });
  it('only the picked one is paid, and a lent mask never replaces an owned one', () => {
    const p = newProfile(), coins = p.coins;
    takeCard(p, { kind: 'coins', coins: 45 }); expect(p.coins).toBe(coins + 45);
    takeCard(p, { kind: 'material', id: 'core', count: 2 }); expect(p.materials.core).toBe(2);
    takeCard(p, { kind: 'mask', id: 'panama' }, NOON); expect(p.inventory.panama.expiresAt).toBe(NOON + DAY);
    p.inventory.gas_mask = { itemId: 'gas_mask' };
    takeCard(p, { kind: 'mask', id: 'gas_mask' }, NOON); expect(p.inventory.gas_mask.expiresAt).toBeUndefined();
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
  it('so close: the enemy\'s health when it was nearly beaten, otherwise an achievement', () => {
    const p = newProfile(), b = over('lose', p, {}, 1), foe = b.chars.find((c) => c.team === 'enemy')!;
    expect(soClose(p, b)).toBeNull();
    p.stats.kills = 47; p.achievements.hunter = 1;
    expect(soClose(p, b)).toMatchObject({ text: 'Hunter 47 / 60', achievement: 'hunter' });
    foe.hp = 12; expect(soClose(p, b)!.text).toBe('Enemy had 12 HP left');
  });
  it('carries the numbers of the payout', () => {
    const p = newProfile(), b = over('win', p, { damageDealt: 300, bestShot: 90, damageTaken: 200 }), pay = settleBattle(p, b), r = matchResult(p, b, pay);
    expect([r.coins, r.baseCoins, r.xp, r.before]).toEqual([pay.coins, pay.baseCoins, pay.xp, { level: 1, xp: 0 }]);
    expect(r.badges.map((q) => q.value)).toEqual(['90', '300', '200']);
    expect(r.cards).toHaveLength(3); expect(r.soClose).toBeNull();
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
