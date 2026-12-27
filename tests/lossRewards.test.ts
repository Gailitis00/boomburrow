import { describe, expect, it } from 'vitest';
import { newProfile } from '../src/rpg/profile';
import { Battle } from '../src/game/battle';
import { settleBattle, type Payout } from '../src/rpg/rewards';
import { REWARDS } from '../src/data/rewardSettings';
import type { Profile } from '../src/data/types';

interface Play { result: 'win' | 'lose'; forfeit?: boolean; secs: number; turns: number; myTurns: number; damage: number; mode?: 'arena' | 'boss' }

function play(p: Profile, o: Play, seed = 7, now = Date.now()): Payout {
  const b = new Battle(o.mode === 'boss' ? { mode: 'boss', seed, difficulty: 'medium', bossId: 'scientist', nodeId: 'n_scientist' } : { mode: 'arena', seed, difficulty: 'medium', bots: 2 }, p);
  b.result = o.result; b.forfeited = !!o.forfeit; b.clock = o.secs; b.turnNo = o.turns;
  b.turnsBy = { [b.localHero()!.id]: o.myTurns };
  b.stats.damageDealt = o.damage;
  return settleBattle(p, b, now);
}
const quickForfeit: Play = { result: 'lose', forfeit: true, secs: 3, turns: 1, myTurns: 1, damage: 0 };
const normalLoss: Play = { result: 'lose', secs: 240, turns: 12, myTurns: 4, damage: 150 };
const normalWin: Play = { result: 'win', secs: 300, turns: 14, myTurns: 5, damage: 400 };

describe('loss and forfeit rewards', () => {
  it('10 quick forfeits pay nothing; a played loss and a win still pay; forfeiting never beats playing', () => {
    const p = newProfile();
    const rows: [string, Payout, number][] = [];
    for (let i = 0; i < 10; i++) rows.push([`forfeit ${i + 1}`, play(p, quickForfeit, 10 + i), quickForfeit.secs]);
    rows.push(['normal loss', play(p, normalLoss, 30), normalLoss.secs]);
    rows.push(['win', play(p, normalWin, 31), normalWin.secs]);
    console.table(rows.map(([n, r, s]) => ({ match: n, coins: r.coins, xp: r.xp, reason: r.reason, coinsPerHour: Math.round(r.coins / (s / 3600)) })));
    for (const [, r] of rows.slice(0, 10)) { expect(r.coins).toBe(0); expect(r.xp).toBe(0); expect(r.reason).toBe('too short'); expect(r.forfeit).toBe(true); }
    // ten short losses in a row are past the safety net, but a 4-minute loss ends that run and pays
    const loss = rows[10][1], win = rows[11][1];
    expect(loss.reason).toBe('normal'); expect(loss.coins).toBeGreaterThan(0);
    expect(win.coins).toBeGreaterThan(loss.coins);
    const perHour = (r: Payout, s: number) => r.coins / s;
    for (const [, r, s] of rows.slice(0, 10)) expect(perHour(r, s)).toBeLessThan(perHour(loss, normalLoss.secs));
  });

  it('a forfeit after the minimum time pays at most half a loss', () => {
    const full = play(newProfile(), { ...normalLoss, secs: 90 });
    const ff = play(newProfile(), { ...normalLoss, secs: 90, forfeit: true });
    expect(ff.reason).toBe('forfeit 50%');
    expect(ff.coins).toBeLessThanOrEqual(Math.ceil(full.coins * REWARDS.losses.forfeitShare));
    expect(ff.coins).toBeGreaterThan(0);
  });

  it('effort: fewer than 3 own turns scales the loss by turns / 3; no damage pays half', () => {
    const full = play(newProfile(), normalLoss);
    const two = play(newProfile(), { ...normalLoss, myTurns: 2 });
    expect(two.reason).toBe('effort scaled');
    expect(two.coins).toBe(Math.round(full.coins * 2 / 3));
    const none = play(newProfile(), { ...normalLoss, damage: 0 });
    expect(none.reason).toBe('effort scaled');
    expect(none.coins).toBe(Math.round(full.coins * REWARDS.losses.noDamageShare));
  });

  it('safety net: after 5 losses under 2 minutes, short losses pay nothing until a win or a long match', () => {
    const p = newProfile();
    const short: Play = { result: 'lose', secs: 90, turns: 6, myTurns: 3, damage: 50 };
    for (let i = 0; i < 5; i++) expect(play(p, short, 40 + i).coins).toBeGreaterThan(0);
    expect(play(p, short, 50).reason).toBe('safety net');
    expect(play(p, normalWin, 51).win).toBe(true);
    expect(play(p, short, 52).reason).toBe('normal');
  });

  it('safety net: giving up after 2 minutes does not lift it, playing the match to its end does', () => {
    const p = newProfile(), short: Play = { result: 'lose', secs: 90, turns: 6, myTurns: 3, damage: 50 };
    for (let i = 0; i < 5; i++) play(p, short, 40 + i);
    expect(play(p, { ...normalLoss, forfeit: true }, 50).reason).toBe('safety net');
    expect(play(p, short, 51).coins).toBe(0);
    expect(play(p, normalLoss, 52).coins).toBe(36);
    expect(play(p, short, 53).coins).toBe(36);
  });

  it('bosses: a loss pays 30% of the coins and XP and no rubies, and never more than winning again would', () => {
    const p = newProfile(), day = Date.now(), loss = play(p, { ...normalLoss, mode: 'boss' }, 1, day);
    expect([loss.coins, loss.xp, loss.gems]).toEqual([87, 57, 0]);
    expect(play(p, { ...normalWin, mode: 'boss' }, 2, day).coins).toBe(290);
    const again = play(p, { ...normalWin, mode: 'boss' }, 3, day), lost = play(p, { ...normalLoss, mode: 'boss' }, 4, day);
    expect([again.coins, again.xp, again.gems]).toEqual([73, 48, 0]);
    expect(lost.coins).toBe(22);
  });

  it('daily cap: after 20 paid losses a day, losses give XP only', () => {
    const p = newProfile(), day = Date.now();
    for (let i = 0; i < 20; i++) expect(play(p, normalLoss, 60 + i, day).coins).toBeGreaterThan(0);
    const capped = play(p, normalLoss, 90, day);
    expect(capped.reason).toBe('daily cap'); expect(capped.coins).toBe(0); expect(capped.xp).toBeGreaterThan(0);
    expect(play(p, normalLoss, 91, day + 86_400_000).coins).toBeGreaterThan(0); // a new day pays again
  });

  it('streaks: only bot wins count, and a forfeit resets the streak', () => {
    const p = newProfile();
    play(p, normalWin, 1); play(p, normalWin, 2);
    expect(p.streak.wins).toBe(2);
    const boss = play(p, { ...normalWin, mode: 'boss' }, 3);
    expect([boss.coins, boss.performanceCoins, boss.streakCoins]).toEqual([290, 0, 0]);
    expect(p.streak.wins).toBe(2);
    play(p, quickForfeit, 4);
    expect(p.streak.wins).toBe(0);
  });
});
