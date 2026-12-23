// Film strips of every character animation, for checking poses, masks and faces by eye.
// Run `npm run build:anim-test` first, then: node scripts/anim-check.mjs <output folder> [mask] [item] [all]
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const [out = '/tmp/anim', mask = '', item = '', all = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: all ? 1500 : 760, height: 620 });
await page.goto('file://' + resolve('dist-anim/anim-test.html'));
await page.evaluate((mask, item, all) => {
  document.getElementById('mask').value = mask; document.getElementById('item').value = item; window.animTest.dress();
  if (all) document.getElementById('everyone').click();
}, mask, item, all);
await new Promise((r) => setTimeout(r, 1800));
// name: [buttons, seconds to run before filming, frame times]
const STRIPS = {
  walk: [['walk'], 1, [0, 0.0625, 0.125, 0.1875, 0.25, 0.3125, 0.375, 0.4375]],
  jump: [['jump'], 0, [0.05, 0.1, 0.17, 0.3, 0.45, 0.62, 0.74, 0.86]],
  backflip: [['backflip'], 0, [0.16, 0.24, 0.36, 0.46, 0.54, 0.62, 0.72, 0.86, 0.98, 1.12]],
  damage: [['take-damage'], 0, [0.03, 0.09, 0.15, 0.3, 0.44, 0.5, 0.6, 0.9]],
  lowhp: [['low-hp'], 0.5, [0.1, 0.5, 0.9, 1.2, 1.5, 1.9, 2.4, 3]],
  lowwalk: [['low-hp', 'walk'], 1, [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84]],
  idle: [['idle'], 0, [0.1, 0.6, 1.2, 1.8, 2.4, 3, 3.6, 4.2]],
};
for (const [name, [buttons, lead, times]] of Object.entries(STRIPS)) {
  const url = await page.evaluate((buttons, lead, times) => {
    const T = window.animTest, stage = document.getElementById('stage'), dt = 1 / 240;
    T.hold();
    document.getElementById('do-idle').click();
    if (document.getElementById('do-low-hp').getAttribute('aria-pressed') === 'true') document.getElementById('do-low-hp').click();
    for (const a of T.actors) { a.hp = 100; a.char.lowHp = false; }
    for (let t = 0; t < 3; t += dt) T.step(dt);
    for (const b of buttons) document.getElementById('do-' + b).click();
    for (let t = 0; t < lead; t += dt) T.step(dt);
    const cols = stage.width > 1000 ? 1 : 2, sheet = document.createElement('canvas');
    sheet.width = stage.width * cols; sheet.height = stage.height * Math.ceil(times.length / cols);
    const g = sheet.getContext('2d');
    let t = 0;
    times.forEach((at, i) => {
      while (t < at - dt / 2) { T.step(dt); t += dt; }
      T.draw(); const x = (i % cols) * stage.width, y = Math.floor(i / cols) * stage.height;
      g.drawImage(stage, x, y); g.strokeRect(x, y, stage.width, stage.height); g.font = '18px sans-serif'; g.fillText(at + ' s', x + 8, y + 22);
    });
    return sheet.toDataURL('image/jpeg', 0.85);
  }, buttons, lead, times);
  writeFileSync(`${out}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
}
await page.screenshot({ path: `${out}/page.png` });
console.log(errors.join('\n') || 'no errors');
await browser.close();
