// Headless smoke test: load the built game, screenshot hub, open screens, start a battle, fire.
import puppeteer from 'puppeteer-core';
const out = process.argv[2] || '/tmp/shots';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--window-size=1400,820'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 820 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto('http://localhost:4173/', { waitUntil: 'load', timeout: 60000 });
await new Promise((r) => setTimeout(r, 800));
await page.screenshot({ path: `${out}/01-hub.png` });
const click = async (text) => {
  const ok = await page.evaluate((t) => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes(t)); if (b) { b.click(); return true; } return false; }, text);
  if (!ok) errors.push('no button ' + text);
  await new Promise((r) => setTimeout(r, 400));
};
await click('Shop'); await page.screenshot({ path: `${out}/02-shop.png` });
await page.keyboard.press('Escape');
await click('Loadout'); await page.screenshot({ path: `${out}/03-loadout.png` }); await page.keyboard.press('Escape');
await click('Workbench'); await page.screenshot({ path: `${out}/04-workbench.png` }); await page.keyboard.press('Escape');
await click('Boss Map'); await page.screenshot({ path: `${out}/05-bossmap.png` }); await page.keyboard.press('Escape');
await click('Arena'); await click('Fight');
await new Promise((r) => setTimeout(r, 3500));
await page.screenshot({ path: `${out}/06-battle.png` });
// aim up a bit and charge/fire
await page.keyboard.down('KeyW'); await new Promise((r) => setTimeout(r, 400)); await page.keyboard.up('KeyW');
await page.keyboard.down('Space'); await new Promise((r) => setTimeout(r, 900));
await page.screenshot({ path: `${out}/07-charging.png` });
await page.keyboard.up('Space');
await new Promise((r) => setTimeout(r, 700));
await page.screenshot({ path: `${out}/08-flight.png` });
await page.keyboard.press('KeyG');
await new Promise((r) => setTimeout(r, 7000));
await page.screenshot({ path: `${out}/09-enemy-turn-debug.png` });
await page.keyboard.press('KeyQ'); await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: `${out}/10-arsenal.png` });
await page.keyboard.press('Escape');
// wait for our next turn, then try the grappling hook
for (let i = 0; i < 60; i++) { const mine = await page.evaluate(() => window.boomburrow.battle?.canAim()); if (mine) break; await new Promise((r) => setTimeout(r, 500)); }
await page.evaluate(() => { const b = window.boomburrow.battle; b.selectWeapon('grapple'); b.setAim(1.25, 1); });
await page.keyboard.press('Space'); await new Promise((r) => setTimeout(r, 500));
await page.keyboard.down('KeyD'); await new Promise((r) => setTimeout(r, 900));
await page.screenshot({ path: `${out}/11-rope.png` });
await page.keyboard.up('KeyD');
const rope = await page.evaluate(() => { const b = window.boomburrow.battle; const h = b.current(); return { rope: h.rope?.state ?? null, myTurn: b.isPlayerTurn(), canAim: b.canAim() }; });
console.log('rope', JSON.stringify(rope));
const state = await page.evaluate(() => { const b = window.boomburrow.battle; return b && { phase: b.phase, turn: b.turnNo, chars: b.chars.map((c) => [c.name, Math.round(c.hp), c.alive]) }; });
console.log(JSON.stringify(state));
console.log(errors.join('\n') || 'no errors');
await browser.close();
