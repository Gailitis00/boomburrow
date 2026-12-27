// Pictures of the hand-made maps, drawn by the game itself. Needs `npm run dev` on port 5173.
//   node scripts/map-shots.mjs <folder> [id] [0,2,5]  -> whole maps with the spawn points and hazards marked,
//   and characters at real size on the listed starting points (0 = the first one in map.json); 'plain' leaves the marks out
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
const [out = '/tmp', only, who = ''] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await page.goto(process.env.GAME ?? 'http://localhost:5173/', { waitUntil: 'load' });
const shots = await page.evaluate(async (only, who) => {
  const { MAPS } = await import('/src/maps/index.ts');
  const { drawWholeMap } = await import('/src/render/mapPicture.ts');
  const list = [];
  for (const m of MAPS) {
    if (only && m.id !== only) continue;
    const c = await drawWholeMap(m, 2400, who !== 'plain', /\d/.test(who) ? who.split(',').map(Number) : []);
    list.push([m.id, c.toDataURL('image/png').split(',')[1]]);
  }
  return list;
}, only ?? '', who);
for (const [id, png] of shots) writeFileSync(`${out}/${id}.png`, Buffer.from(png, 'base64'));
console.log(shots.map(([id]) => id).join(', '));
await browser.close();
