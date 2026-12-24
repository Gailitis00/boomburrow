// Pictures of the weapon test page: every aim, and a film strip of each weapon being used.
// Run `npm run build:weapon-test` first, then: node scripts/weapon-check.mjs <output folder> [character] [zoom]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = '/tmp/weapons', who = 'felid', zoom = '1.6'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1360, height: 760 }, deviceScaleFactor: 2 });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto('file://' + resolve('dist-weapon/weapon-test.html'));
await page.selectOption('#race', who);
await page.waitForTimeout(1200);
await page.evaluate(() => { const T = window.weaponTest; T.hold(); for (let i = 0; i < 480; i++) T.advance(1 / 120); T.draw(); });
await page.screenshot({ path: `${out}/page.png`, fullPage: true });
await page.selectOption('#zoom', zoom);
const url = await page.evaluate(() => {
  const T = window.weaponTest, wides = [...document.querySelectorAll('.wide canvas')], times = [0.03, 0.08, 0.13, 0.17, 0.24, 0.33, 0.45, 0.65];
  const w = wides[0].width, h = wides[0].height, sheet = document.createElement('canvas'); sheet.width = w * 4; sheet.height = h * 2 * wides.length;
  const g = sheet.getContext('2d'); let t = 0; T.useAll();
  times.forEach((at, i) => { while (t < at - 1 / 480) { T.advance(1 / 240); t += 1 / 240; } T.draw(); wides.forEach((c, k) => { const x = (i % 4) * w, y = (k * 2 + Math.floor(i / 4)) * h; g.drawImage(c, x, y); g.strokeRect(x, y, w, h); g.font = '28px sans-serif'; g.fillText(`${at} s`, x + 14, y + 36); }); });
  return sheet.toDataURL('image/png');
});
writeFileSync(`${out}/use.png`, Buffer.from(url.split(',')[1], 'base64'));
console.log(errors.join('\n') || 'no errors');
await browser.close();
