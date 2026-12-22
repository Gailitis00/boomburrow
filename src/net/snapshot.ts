/** Host -> friend battle snapshots: everything the renderer and dock read, plus effects since the last one. */
import type { Battle } from '../game/battle';


export function makeSnap(b: Battle): Record<string, unknown> {
  const out = b.netOut!;
  const s = {
    chars: b.chars, projectiles: b.projectiles, clouds: b.clouds, fires: b.fires, telegraphs: b.telegraphs, bolts: b.bolts,
    graves: b.graves, crates: b.crates, floaters: b.floaters, banner: b.banner, shake: b.shake, wind: b.wind, phase: b.phase,
    waterLevel: b.waterLevel, timer: b.timer, currentId: b.currentId, turnNo: b.turnNo, result: b.result, stats: b.stats, loot: b.loot, charging: b.charging,
    turnFired: (b as unknown as { turnFired: boolean }).turnFired, shotsThisTurn: b.shotsThisTurn,
    boss: b.boss ? { charId: b.boss.charId, phase: b.boss.phase, minionCount: b.boss.minionCount } : null,
    fx: out.fx, terrain: out.terrain, sounds: out.sounds,
  };
  const json = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
  out.fx = []; out.terrain = []; out.sounds = [];
  return json;
}

const COPY = ['chars', 'projectiles', 'clouds', 'fires', 'telegraphs', 'bolts', 'graves', 'crates', 'floaters', 'wind', 'waterLevel', 'phase', 'timer', 'currentId', 'turnNo', 'result', 'stats', 'loot', 'charging', 'turnFired', 'shotsThisTurn'] as const;

export function applySnap(b: Battle, s: Record<string, unknown>): void {
  const t = b as unknown as Record<string, unknown>;
  for (const k of COPY) if (k in s) t[k] = s[k];
  const banner = s.banner as Battle['banner'];
  // the host writes "<name>'s turn"; on the friend's own turn that reads "Your turn!" here
  if (banner && banner.text === `${b.localHero()?.name}'s turn`) banner.text = 'Your turn!';
  if (banner && (!b.banner || b.banner.text !== banner.text)) b.banner = banner;
  else if (!banner) b.banner = null;
  b.shake = Math.max(b.shake, (s.shake as number) ?? 0);
  const boss = s.boss as { charId: string; phase: number; minionCount: number } | null;
  if (b.boss && boss) Object.assign(b.boss, boss);
  for (const ev of (s.terrain as Battle['terrainEvents']) ?? []) b.applyTerrainEvent(ev);
  for (const f of (s.fx as [number, number, number, string, number, 'smoke'][]) ?? []) b.particlesBurst(...f);
  for (const snd of (s.sounds as Battle['sounds']) ?? []) b.sounds.push(snd);
}
