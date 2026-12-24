/** Writes src/assets/weapons/<id>.svg (icon) and <id>.match.svg (in-battle version). Run: node tools/weapons/build.mjs */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { Art, TILT, icon, matchIcon } from './lib.mjs';
import closeRange from './close_range.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = new URL('../../src/assets/weapons/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 800, height: 800 } });

/** Box around everything really painted (outlines included, soft glows not), measured from the grip. */
async function measure(art, angle) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="-400 -400 800 800" stroke-linejoin="round" stroke-linecap="round"><defs>${art.defs.join('')}</defs><g transform="rotate(${angle})">${art.out.join('')}</g></svg>`;
  return page.evaluate(async (s) => {
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 800; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, 800, 800).data; let x0 = 800, y0 = 800, x1 = 0, y1 = 0;
    for (let y = 0; y < 800; y++) for (let x = 0; x < 800; x++) if (d[(y * 800 + x) * 4 + 3] > 235) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    return { x: x0 - 400, y: y0 - 400, w: x1 - x0, h: y1 - y0 };
  }, svg);
}

for (const [id, w] of Object.entries({ ...closeRange })) {
  const a = new Art(id, false); w.draw(a);
  writeFileSync(new URL(`${id}.svg`, OUT), icon(a, w.meta, await measure(a, TILT)));
  const m = new Art(id, true); w.draw(m);
  writeFileSync(new URL(`${id}.match.svg`, OUT), matchIcon(m, w.meta, await measure(m, 0)));
  console.log(id);
}
await browser.close();
