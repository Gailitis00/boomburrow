// The same battle scene on every map, to judge how well characters, crates and barrels stand out (src/render/layerStyle.ts).
// Needs `npm run dev` on port 5173.
//   node scripts/layer-shots.mjs <folder> [id]     -> <id>.png, and <id>.json with where every interactive thing is
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = '/tmp/layers', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await page.goto(process.env.GAME ?? 'http://localhost:5173/', { waitUntil: 'load' });
const shots = await page.evaluate(async (only) => {
  const load = (p) => import(/* @vite-ignore */ p);
  const [{ MAPS }, { Battle }, { BattleRenderer }, { newProfile }, { addBarrel }, { preloadHeldWeapons }, { preloadSvgCritters, lookReady }] = await Promise.all(
    ['/src/maps/index.ts', '/src/game/battle.ts', '/src/render/renderer.ts', '/src/rpg/profile.ts', '/src/game/oilBarrels.ts', '/src/render/heldWeapons.ts', '/src/render/svgCritters.ts'].map(load));
  preloadHeldWeapons(); preloadSvgCritters();
  await document.fonts.load('20px "Lilita One"');
  const VW = 1200, VH = 680, list = [];
  for (const m of MAPS) {
    if (only && m.id !== only) continue;
    const b = new Battle({ mode: 'arena', seed: 7, difficulty: 'medium', mapId: m.id, bots: 3 }, newProfile());
    // the starting point with the most standing room around it
    const ground = (x, y0) => { for (let y = Math.max(5, y0 - 110); y < y0 + 190; y++) if (b.isSolid(x, y) && !b.isSolid(x, y - 1) && !b.isSolid(x, y - 40)) return y; return null; };
    const around = (s) => [-330, -250, -175, -100, -40, 30, 100, 170, 240, 320].map((d) => { const y = ground(s.x + d, s.y); return y === null ? null : { x: s.x + d, y }; }).filter(Boolean);
    const spots = [...m.spawns].sort((p, q) => around(q).length - around(p).length)[0], at = around(spots), pick = (i) => at[Math.min(at.length - 1, i)];
    const [hero, ...bots] = b.chars, things = [];
    [hero, ...bots].forEach((c, i) => { const p = pick([4, 1, 7, 8][i]); c.x = p.x; c.y = p.y; c.vx = c.vy = 0; c.grounded = true; c.facing = i > 1 ? -1 : 1; things.push({ what: 'character', x: c.x, y: c.y - c.look.size, r: 24 }); });
    hero.weaponId = 'bazooka'; hero.aimAngle = 0.5; b.currentId = hero.id; b.phase = 'aim';
    b.crates = [{ id: 901, ...pick(5), vy: 0, landed: true, chute: false, loot: {} }, { id: 902, x: spots.x - 190, y: spots.y - 190, vy: 0, landed: false, chute: true, loot: {} }];
    for (const c of b.crates) things.push({ what: 'crate', x: c.x, y: c.y - 12, r: 18 });
    b.hazards = [{ id: 903, kind: 'barrel', ...pick(3), vy: 0, fuse: 0 }, { id: 904, kind: 'mine', ...pick(9), vy: 0, fuse: 0 }];
    things.push({ what: 'barrel', x: pick(3).x, y: pick(3).y - 14, r: 18 }, { what: 'mine', x: pick(9).x, y: pick(9).y - 6, r: 14 });
    b.barrels = []; const o = pick(6); addBarrel(b, 905, '', o.x, o.y - 14); things.push({ what: 'oil barrel', x: o.x, y: o.y - 16, r: 18 });
    const fly = (id, weaponId, x, y, vx, vy, spec) => { b.projectiles.push({ id, weaponId, x, y, vx, vy, age: 0.6, ownerId: hero.id, spec, fuse: 2, radius: 5, travelled: 400 }); things.push({ what: 'projectile', x, y, r: 16 }); };
    const { getItem } = await load('/src/data/items.ts');
    const r = new BattleRenderer(b);
    while (!(r.ground.ready && r.scene.layers.length) || !b.chars.every((c) => lookReady(c.look))) await new Promise((f) => setTimeout(f, 50));
    await new Promise((f) => setTimeout(f, 200));
    r.update(1 / 60);
    fly(906, 'bazooka', spots.x + 60, spots.y - 200, 300, -40, getItem('bazooka').weapon); fly(907, 'grenade', spots.x + 190, spots.y - 150, 100, 60, getItem('grenade').weapon);
    r.cam.resize(VW, VH); r.cam.zoom = 1.3; r.cam.x = Math.max(VW / 2.6, Math.min(m.width - VW / 2.6, spots.x)); r.cam.y = Math.min(m.height + 40 - VH / 2.6, spots.y - 60);
    const c = document.createElement('canvas'); c.width = VW * 2; c.height = VH * 2;
    const g = c.getContext('2d'); g.scale(2, 2);
    r.time = 1; r.draw(g, { debug: false, mouseWorld: null, fps: 60, target: null, nextHook: null, barrel: null });
    list.push([m.id, c.toDataURL('image/png').split(',')[1], things.map((t) => { const s = r.cam.worldToScreen(t.x, t.y); return { what: t.what, x: s.x * 2, y: s.y * 2, r: t.r * 2.6 }; })]);
  }
  return list;
}, only);
for (const [id, png, things] of shots) { writeFileSync(`${out}/${id}.png`, Buffer.from(png, 'base64')); writeFileSync(`${out}/${id}.json`, JSON.stringify(things)); }
console.log(shots.map(([id]) => id).join(', '));
await browser.close();
