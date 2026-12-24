/** Review sheet of one category as a picture. Run: node tools/weapons/sheet.mjs <output.png> [close|long] */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const A = new URL('../../src/assets/', import.meta.url), b64 = (p, t) => `data:${t};base64,${readFileSync(new URL(p, A)).toString('base64')}`;
// tiers as the old shop worked them out from the prices
const CLOSE = [['wrench', 'Trusty Wrench', 'basic'], ['shotgun', 'Combat Shotgun', 'basic'], ['sawed_off', 'Sawed-Off', 'standard'], ['hammer', 'War Hammer', 'advanced'], ['heavy_wrench', 'Knockout Wrench', 'epic'], ['dragon_shotgun', "Dragon's Breath", 'epic']];
const LONG = [['bazooka', 'Bazooka', 'basic'], ['hunting_rifle', 'Hunting Rifle', 'standard'], ['sniper', 'Sniper Rifle', 'advanced'], ['molotov', 'Molotov Cocktail', 'advanced'], ['homing_missile', 'Homing Missile', 'epic'], ['airstrike', 'Airstrike', 'epic'], ['plasma_bazooka', 'Plasma Launcher', 'epic'], ['railgun', 'Railgun', 'epic']];
const [title, list, cols] = process.argv[3] === 'long' ? ['Long range', LONG, 4] : ['Close range', CLOSE, 3];
const pic = (id) => existsSync(new URL(`weapons/${id}.svg`, A)) ? b64(`weapons/${id}.svg`, 'image/svg+xml') : null;
const card = ([id, name, tier]) => { const p = pic(id); return p ? `<div class="card"><b class="tier ${tier}">${tier}</b><img class="big" src="${p}"><h2>${name}</h2><div class="small"><span><img src="${p}"></span><span class="dark"><img src="${p}"></span><span class="sil"><img src="${p}"></span></div></div>` : ''; };
const missing = list.filter(([id]) => !pic(id));
const html = `<style>@font-face{font-family:L;src:url(${b64('workbench/lilita-one.woff2', 'font/woff2')})}*{box-sizing:border-box}body{margin:0;padding:36px;width:${cols * 500 + 60}px;background:#6b3f3a;color:#fbf0d6;font:20px/1.25 L}h1{margin:0 0 22px;font-size:44px;font-weight:400}h2{margin:4px 0 14px;font-size:30px;font-weight:400}
.row{display:grid;grid-template-columns:repeat(${cols},1fr);gap:24px}.card{position:relative;background:#fbf0d6;color:#2a1a2e;border:6px solid #2a1a2e;border-radius:22px;text-align:center;padding:22px;box-shadow:inset 0 -10px 0 #d8b985}.big{width:400px;height:400px;display:block;margin:0 auto}
.tier{position:absolute;top:16px;left:16px;padding:6px 16px;border:4px solid #2a1a2e;border-radius:12px;text-transform:uppercase;font-weight:400;color:#fff}.basic{background:#8a6a4a}.standard{background:#3f86c6}.advanced{background:#3f9d5a}.epic{background:#9448c4}
.small{display:flex;justify-content:center;gap:14px;padding-bottom:10px}.small span{padding:8px;border-radius:12px;border:3px solid #2a1a2e;background:#9bdcf5;line-height:0}.small .dark{background:#4a3350}.small .sil{background:#fff}.small img{width:48px;height:48px}.sil img{filter:brightness(0)}
.wait{display:flex;gap:14px;margin-top:24px}.wait div{flex:1;border:4px dashed #d8b985;border-radius:16px;padding:14px 16px}.wait b{font-weight:400;display:inline-block;margin-top:8px;font-size:15px;padding:3px 10px;border:3px solid #2a1a2e;border-radius:9px;text-transform:uppercase;color:#fff}p{margin:22px 0 10px}</style>
<h1>${title}</h1><div class="row">${list.map(card).join('')}</div>${missing.length ? `<p>Your finished weapons, kept as they are. Their files go here:</p><div class="wait" style="margin-top:0">${missing.map(([, n, t]) => `<div>${n}<br><b class="${t}">${t}</b></div>`).join('')}</div>` : ''}`;
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: cols * 500 + 60, height: 600 }, deviceScaleFactor: 2 });
await page.setContent(html); await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: process.argv[2] ?? 'weapon-sheet.png', fullPage: true }); await browser.close();
