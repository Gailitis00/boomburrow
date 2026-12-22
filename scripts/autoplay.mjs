// Headless: run boss fights with a bot driving the hero at 6x sim speed; capture screenshots and errors.
import puppeteer from 'puppeteer-core';
const out = process.argv[2] || '/tmp/shots';
const bosses = (process.argv[3] || 'scientist,shaman,mech,shadow').split(',');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 820 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push('console: ' + m.text()); });
await page.goto('http://localhost:4173/?speed=6', { waitUntil: 'load', timeout: 60000 });
for (const boss of bosses) {
  await page.evaluate((b) => { window.boomburrow.ctx.startBattle({ mode: 'boss', bossId: b, nodeId: 'n_' + b, difficulty: 'easy', seed: 11 }); }, boss);
  await page.evaluate(() => { window.boomburrow.battle.hero().ai = { difficulty: 'hard' }; window.boomburrow.battle.hero().stats.damageMult = 1.6; });
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 6000));
    await page.screenshot({ path: `${out}/boss-${boss}-${i}.png` });
  }
  const st = await page.evaluate(() => { const b = window.boomburrow.battle; return b ? { phase: b.phase, turn: b.turnNo, bossPhase: b.boss?.phase, chars: b.chars.map((c) => `${c.name}:${Math.round(c.hp)}${c.alive ? '' : '(KO)'}`).join(' ') } : 'no battle (results closed?)'; });
  console.log(boss, JSON.stringify(st));
  // close any results modal and go back to hub
  // let the battle finish (or forfeit), then leave via the results modal like a player would
  await page.evaluate(() => { const b = window.boomburrow.battle; if (b && b.phase !== 'over') { for (const c of b.alive('player')) { c.alive = false; c.hp = 0; } b.endTurn(); } });
  await new Promise((r) => setTimeout(r, 2500));
  await page.evaluate(() => { const btn = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Back to Hub'); btn?.click(); });
  await new Promise((r) => setTimeout(r, 500));
  const hubOk = await page.evaluate(() => document.getElementById('ui').className === 'hub' && !window.boomburrow.battle);
  if (!hubOk) errors.push('did not return to hub after ' + boss);
}
console.log(errors.join('\n') || 'no errors');
await browser.close();
