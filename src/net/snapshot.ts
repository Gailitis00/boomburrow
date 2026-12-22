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

type Pt = { x: number; y: number; vx: number; vy: number; aim?: number };
/**
 * Friend side: snapshots can arrive only 12 times a second (backup relay), so instead of jumping to
 * each one, characters glide toward their latest position and projectiles keep flying along their
 * velocity between snapshots. The screen then moves smoothly at the full frame rate.
 */
export class SnapSmoother {
  private chars = new Map<string, Pt>();
  private shots = new Map<number, Pt>();

  apply(b: Battle, s: Record<string, unknown>): void {
    const shown = new Map(b.chars.map((c) => [c.id, { x: c.x, y: c.y, aim: c.aimAngle }]));
    const shownShots = new Map(b.projectiles.map((p) => [p.id, { x: p.x, y: p.y }]));
    applySnap(b, s);
    this.chars.clear();
    for (const c of b.chars) {
      const was = shown.get(c.id);
      this.chars.set(c.id, { x: c.x, y: c.y, vx: 0, vy: 0, aim: c.aimAngle });
      if (was && Math.hypot(was.x - c.x, was.y - c.y) < 160) { c.x = was.x; c.y = was.y; c.aimAngle = was.aim; }
    }
    this.shots.clear();
    for (const p of b.projectiles) {
      const was = shownShots.get(p.id);
      this.shots.set(p.id, { x: p.x, y: p.y, vx: p.vx, vy: p.vy });
      if (was && Math.hypot(was.x - p.x, was.y - p.y) < 160) { p.x = was.x; p.y = was.y; }
    }
  }

  tick(b: Battle, dt: number): void {
    const k = 1 - Math.exp(-dt * 18);
    for (const c of b.chars) {
      const t = this.chars.get(c.id);
      if (!t) continue;
      c.x += (t.x - c.x) * k; c.y += (t.y - c.y) * k;
      if (t.aim !== undefined) c.aimAngle += (t.aim - c.aimAngle) * k;
    }
    const kp = 1 - Math.exp(-dt * 25);
    for (const p of b.projectiles) {
      const t = this.shots.get(p.id);
      if (!t) continue;
      t.x += t.vx * dt; t.y += t.vy * dt; // keep flying until the next snapshot corrects it
      p.x += (t.x - p.x) * kp; p.y += (t.y - p.y) * kp;
    }
  }
}
