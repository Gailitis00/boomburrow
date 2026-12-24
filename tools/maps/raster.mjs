// Draws SVG files with Chrome: node raster.mjs '[["in.svg","out.png",w,h], ...]'
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
await Promise.all(JSON.parse(process.argv[2]).map(async ([src, out, w, h]) => {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${readFileSync(src, 'utf8')}`);
  await page.screenshot({ path: out, omitBackground: true });
}));
await browser.close();
