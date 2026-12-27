import { describe, expect, it } from 'vitest';
import { ITEMS, getItem } from '../src/data/items';
import { Battle } from '../src/game/battle';
import { PHYS } from '../src/physics/constants';
import { hasHeldArt, weaponEnd } from '../src/render/heldWeapons';
import { WeaponFx } from '../src/render/weaponFx';
import { newProfile } from '../src/rpg/profile';

const files = Object.fromEntries(Object.entries(import.meta.glob<string>(['../src/assets/weapons/*.svg', '!../src/assets/weapons/*.{shot,empty}.svg'], { eager: true, query: '?raw', import: 'default' })).map(([path, svg]) => [path.split('/').pop()!, svg]));

describe('weapon pictures', () => {
  it('come as an icon and an in-match version, with a grip point', () => {
    for (const f of Object.keys(files).filter((n) => !n.endsWith('.match.svg'))) {
      const id = f.replace('.svg', ''), icon = files[f], match = files[`${id}.match.svg`];
      expect(getItem(id)?.category).toBe('weapon');
      expect(icon).toContain('viewBox="0 0 256 256"');
      expect(icon).toMatch(/data-pivot="\d/);
      expect(match).toContain('data-pivot="0,0"');
      expect(hasHeldArt(id)).toBe(true);
      expect(weaponEnd(id, 15).x).toBeGreaterThan(8);
    }
  });
});

describe('weapon effects', () => {
  it('swing the weapon up, slam it down and come back to the aim', () => {
    const b = new Battle({ mode: 'arena', seed: 5, difficulty: 'easy', bots: 1 }, newProfile()), c = b.hero()!, fx = new WeaponFx();
    fx.update([{ kind: 'swing', charId: c.id, weaponId: 'heavy_wrench' }], b.chars, 0);
    const turns: number[] = [];
    for (let i = 0; i < 80; i++) { fx.update([], b.chars, 1 / 120); turns.push(fx.motion(c.id, 'heavy_wrench').turn); }
    expect(Math.min(...turns)).toBeLessThan(-1.5);
    expect(Math.max(...turns)).toBeGreaterThan(0.3);
    expect(turns.at(-1)).toBe(0);
  });

  it('are reported by the battle and never change it', () => {
    const run = (watch: boolean) => {
      const b = new Battle({ mode: 'arena', seed: 9, difficulty: 'hard', bots: 1 }, newProfile()), fx = new WeaponFx(), c = b.hero()!;
      c.ammo.dragon_shotgun = 3; let seen = 0;
      for (let i = 0; i < 1200; i++) {
        b.update(PHYS.DT);
        if (i === 600) { c.weaponId = 'dragon_shotgun'; b.fire(1); }
        seen += b.weaponEvents.filter((e) => e.kind === 'shot' && e.weaponId === 'dragon_shotgun').length;
        if (watch) fx.update(b.weaponEvents, b.chars, PHYS.DT); else b.weaponEvents.length = 0;
      }
      return { hash: b.stateHash(), seen };
    };
    const a = run(true);
    expect(a).toEqual(run(false));
    expect(a.seen).toBe(1);
  });

  it('show every weapon being used, without changing the fight', () => {
    const run = (id: string, watch: boolean) => {
      const b = new Battle({ mode: 'arena', seed: 9, difficulty: 'hard', bots: 1 }, newProfile()), fx = new WeaponFx(), c = b.hero()!, kinds = new Set<string>();
      c.ammo[id] = 3;
      for (let i = 0; i < 1100; i++) {
        b.update(PHYS.DT);
        if (i === 500) { c.weaponId = id; b.setAim(0.5, c.facing); expect(b.fire(0.6, { x: c.x + 300, y: 0 })).toBe(true); }
        for (const e of b.weaponEvents) if ('weaponId' in e ? e.weaponId === id : true) kinds.add(e.kind);
        if (watch) fx.update(b.weaponEvents, b.chars, PHYS.DT, b.projectiles); else b.weaponEvents.length = 0;
      }
      return { hash: b.stateHash(), kinds: [...kinds].sort() };
    };
    for (const id of ['bazooka', 'plasma_bazooka', 'hunting_rifle', 'sniper', 'railgun', 'molotov', 'homing_missile', 'airstrike', 'meteor_shower', 'grenade', 'poison_grenade', 'cluster_mortar', 'toxic_cluster', 'plague_mortar', 'frost_mortar', 'freeze_orb', 'shock_orb', 'storm_orb', 'dynamite', 'medkit', 'bubble_shield', 'bunker']) {
      const a = run(id, true);
      expect(a, id).toEqual(run(id, false));
      expect(a.kinds, id).toContain(['medkit', 'bubble_shield', 'bunker'].includes(id) ? 'use' : ['bazooka', 'plasma_bazooka', 'hunting_rifle', 'sniper', 'railgun'].includes(id) ? 'shot' : 'throw');
      if (id === 'airstrike') expect(a.kinds).toContain('flyover');
    }
  });
});

describe('every weapon in the game', () => {
  it('has its own picture', () => {
    for (const it of ITEMS.filter((i) => i.category === 'weapon')) expect(hasHeldArt(it.id), it.id).toBe(true);
  });
});
