import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 820 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 800));
await page.evaluate(() => window.boomburrow.ctx.startBattle({ mode: 'boss', bossId: 'shaman', nodeId: 'n_shaman', difficulty: 'medium', seed: 11 }));
for (let i = 0; i < 80; i++) { if (await page.evaluate(() => window.boomburrow.battle?.canAim())) break; await new Promise((r) => setTimeout(r, 250)); }
await page.evaluate(() => { const b = window.boomburrow.battle; b.selectWeapon('grapple'); b.setAim(1.5, 1);
  // drop a crate near the hero for the screenshot
  const h = b.current(); b.crates.push({ id: 99, x: h.x + 120, y: h.y - 300, vy: 0, landed: false, chute: true, loot: { crystal: 1 } }); });
await page.keyboard.press('Space'); await new Promise((r) => setTimeout(r, 60)); console.log(await page.evaluate(() => { const h = window.boomburrow.battle.current(); return JSON.stringify({ r: h.rope?.state ?? 'none', x: h.x, y: h.y, a: h.aimAngle, w: h.weaponId, f: h.facing }); }));
await page.keyboard.down('KeyD'); await new Promise((r) => setTimeout(r, 700));
await page.screenshot({ path: '/tmp/shots/20-rope.png' });
await page.keyboard.up('KeyD');
const st = await page.evaluate(() => { const b = window.boomburrow.battle; const h = b.current(); return { rope: h.rope?.state ?? null, anchors: h.rope?.anchors.length, canAim: b.canAim(), hp: h.hp }; });
console.log(JSON.stringify(st));
await page.keyboard.press('Space'); await new Promise((r) => setTimeout(r, 1500));
await page.screenshot({ path: '/tmp/shots/21-after-release.png' });
console.log(JSON.stringify(await page.evaluate(() => { const b = window.boomburrow.battle; const h = b.current(); return { rope: h.rope?.state ?? null, canAim: b.canAim(), phase: b.phase, hp: h.hp, crates: b.crates.length }; })));
await page.keyboard.down('KeyA'); await new Promise((r) => setTimeout(r, 900));
await page.screenshot({ path: '/tmp/shots/22-swing.png' });
await page.keyboard.up('KeyA');
console.log(errors.join('\n') || 'no errors');
await browser.close();
