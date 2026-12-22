/**
 * Arena tokens. Every day you get 1 boss token (one boss win a day) and your battle tokens are
 * filled to 10. Every fight costs 1 battle token, and one comes back every 15 minutes (up to 10).
 */
import type { Profile } from '../data/types';

export const BATTLE_TOKENS_MAX = 10;
export const BOSS_TOKENS_PER_DAY = 1;
export const TOKEN_REGEN_MS = 15 * 60_000;
export const COOP_TOKENS_PER_DAY = 1;
export type FightMode = 'arena' | 'boss' | 'coop';

/** Local calendar day, e.g. "2026-12-21": tokens reset when it changes. */
export const dayKey = (now: number): string => {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const freshTokens = (now: number): Profile['tokens'] => ({ battle: BATTLE_TOKENS_MAX, boss: BOSS_TOKENS_PER_DAY, battleAt: now, day: dayKey(now), coop: COOP_TOKENS_PER_DAY });

/** Apply the daily reset and the 15-minute refills. */
export function refreshTokens(p: Profile, now = Date.now()): Profile['tokens'] {
  const t = p.tokens;
  if (t.day !== dayKey(now)) {
    t.day = dayKey(now);
    t.boss = Math.max(t.boss, BOSS_TOKENS_PER_DAY);
    t.coop = Math.max(t.coop ?? 0, COOP_TOKENS_PER_DAY);
    t.battle = Math.max(t.battle, BATTLE_TOKENS_MAX);
    t.battleAt = now;
  }
  if (t.battle >= BATTLE_TOKENS_MAX) t.battleAt = now;
  else {
    const n = Math.floor(Math.max(0, now - t.battleAt) / TOKEN_REGEN_MS);
    if (n > 0) {
      t.battle = Math.min(BATTLE_TOKENS_MAX, t.battle + n);
      t.battleAt = t.battle >= BATTLE_TOKENS_MAX ? now : t.battleAt + n * TOKEN_REGEN_MS;
    }
  }
  return t;
}

/** Milliseconds until the next battle token (0 when full). */
export function nextTokenIn(p: Profile, now = Date.now()): number {
  const t = refreshTokens(p, now);
  return t.battle >= BATTLE_TOKENS_MAX ? 0 : Math.max(0, t.battleAt + TOKEN_REGEN_MS - now);
}

export const mmss = (ms: number): string => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Can this fight start? Bosses also need a boss token (only spent when you win). */
export function fightBlock(p: Profile, mode: FightMode, now = Date.now()): string | null {
  const t = refreshTokens(p, now);
  if (t.battle < 1) return `No battle tokens left. The next one comes in ${mmss(nextTokenIn(p, now))}.`;
  if (mode === 'boss' && t.boss < 1) return 'You have already beaten a boss today. A new boss token comes tomorrow.';
  if (mode === 'coop' && !(t.coop > 0)) return 'You have already beaten a co-op boss today. A new co-op token comes tomorrow.';
  return null;
}

/** Spend one battle token to start a fight. Returns the reason it can't start, or null. */
export function spendBattleToken(p: Profile, mode: FightMode, now = Date.now()): string | null {
  const why = fightBlock(p, mode, now);
  if (why) return why;
  const t = p.tokens;
  if (t.battle >= BATTLE_TOKENS_MAX) t.battleAt = now; // the refill clock starts now
  t.battle -= 1;
  return null;
}

export function useBossToken(p: Profile, now = Date.now()): void {
  const t = refreshTokens(p, now);
  t.boss = Math.max(0, t.boss - 1);
}

export function useCoopToken(p: Profile, now = Date.now()): void {
  const t = refreshTokens(p, now);
  t.coop = Math.max(0, (t.coop ?? 0) - 1);
}
