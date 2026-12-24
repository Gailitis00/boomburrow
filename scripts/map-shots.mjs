// Pictures of the hand-made maps, drawn by the game itself. Needs `npm run dev` on port 5173.
//   node scripts/map-shots.mjs thumbs              -> src/maps/<id>/thumb.png for the map selection
//   node scripts/map-shots.mjs spawns <folder>     -> whole maps with the spawn points and hazards marked
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
const [mode = 'thumbs', out = '/tmp', only] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await page.goto(process.env.GAME ?? 'http://localhost:5173/', { waitUntil: 'load' });
const shots = await page.evaluate(async (mode, only) => {
  const { MAPS } = await import('/src/maps/index.ts');
  const { drawWholeMap } = await import('/src/render/mapPicture.ts');
  const list = [];
  for (const m of MAPS) {
    if (only && m.id !== only) continue;
    const c = mode === 'thumbs' ? await drawWholeMap(m, 480) : await drawWholeMap(m, 2400, true);
    list.push([m.id, c.toDataURL('image/png').split(',')[1]]);
  }
  return list;
}, mode, only);
for (const [id, png] of shots) writeFileSync(mode === 'thumbs' ? `src/maps/${id}/thumb.png` : `${out}/${id}.png`, Buffer.from(png, 'base64'));
console.log(shots.map(([id]) => id).join(', '));
await browser.close();
