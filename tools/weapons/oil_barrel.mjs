/** The Oil Barrel: a dark steel drum, 0,0 in its middle. `state`: 'normal', 'leaking' (dented by a blow) or 'hot' (about to explode). */
import { INK } from './lib.mjs';
import * as C from './colors.mjs';

const DRUM = ['#8088a8', '#4d5378', '#33335a'], DRUM_DARK = '#28244a';
const HOT = ['#ffd45a', '#ff6a2a', '#d2262c'], HOT_DARK = '#a3183c';
const OIL = '#1b1226', SHINE = '#7a6aa0';

/** A run of oil from (x, y) with a round drop at its end. */
const drip = (x, y, w, long) => `M${x - w} ${y}L${x + w} ${y}C${x + w * 0.9} ${y + long * 0.4} ${x + w * 0.55} ${y + long * 0.5} ${x + w * 0.8} ${y + long * 0.8}C${x + w * 1.1} ${y + long * 1.08} ${x - w * 1.1} ${y + long * 1.08} ${x - w * 0.8} ${y + long * 0.8}C${x - w * 0.55} ${y + long * 0.5} ${x - w * 0.9} ${y + long * 0.4} ${x - w} ${y}Z`;

export const BARREL_BOX = { x: -80, y: -104, w: 160, h: 208 };

export function drawBarrel(a, state = 'normal') {
  const hot = state === 'hot', hurt = state !== 'normal', steel = hot ? HOT : DRUM, dark = hot ? HOT_DARK : DRUM_DARK;
  const side = [0, 0, 1, 0];
  // the right side is pushed in; a blow leaves a second, deeper dent on the left
  const left = hurt ? 'L-62 34C-64 22 -44 16 -46 2C-46 -10 -63 -14 -62 -28' : 'L-62 -28';
  const body = `M-62 -76L62 -76L62 -16C62 -4 53 0 54 12C54 24 63 26 62 38L62 78C40 96 -40 96 -62 78${left}Z`;
  a.part(body, steel, { dir: side, shadeColor: dark, shade: ['M30 -90L80 -90L80 110L-64 110L-64 72C-10 86 30 70 30 -90Z'], light: hot ? [] : ['M-49 -52L-49 -38'], lightWidth: 8 });
  // red band with the warning label
  a.part(`M${hurt ? '-54 -20' : '-63 -22'}C-30 -10 30 -10 ${'60 -22'}L${'56 34'}C30 46 -30 46 ${hurt ? '-55 30L-46 4' : '-63 32'}Z`, hot ? ['#fff0a0', '#ff9a2a', '#f2442a'] : C.RED, { dir: side, line: 5, shadeColor: hot ? '#d2323c' : C.RED_DARK, shade: ['M30 -40L80 -40L80 60L20 60C32 40 32 0 30 -40Z'] });
  // chunky ribs around the drum
  for (const y of [-34, 52]) a.part(`M-68 ${y - 8}C-40 ${y + 5} 40 ${y + 5} 68 ${y - 8}L68 ${y + 7}C40 ${y + 20} -40 ${y + 20} -68 ${y + 7}Z`, steel, { dir: side, line: 5, shadeColor: dark, shade: [`M26 ${y - 20}L80 ${y - 20}L80 ${y + 30}L22 ${y + 30}Z`], light: [`M-56 ${y + 1}C-46 ${y + 5} -36 ${y + 6} -28 ${y + 7}`], lightWidth: 5, lightColor: hot ? '#fff3b0' : '#c4cbe8' });
  // flame label
  a.part('M-2 -26L34 11L-2 48L-38 11Z', ['#fff0a0', '#ffc82e'], { line: 5, shadeColor: '#e08a2a', shade: ['M-2 48L34 11L26 3L-10 40Z'] });
  a.add(`<path d="M0 -14C3 -4 17 0 14 15C12 27 4 31 -2 31C-12 31 -19 24 -18 14C-17 7 -12 5 -11 -2C-7 1 -6 4 -5 7C0 2 2 -5 0 -14Z" fill="${INK}"/><path d="M-1 10C4 14 6 18 4 23C2 27 -6 27 -7 22C-8 17 -3 16 -1 10Z" fill="#ff6a2a"/>`);
  // lid
  a.part('M-64 -78C-64 -102 64 -102 64 -78C64 -54 -64 -54 -64 -78Z', hot ? ['#fff3b0', '#ff9a2a'] : ['#a9b3cf', '#6c7299'], { dir: side });
  a.part('M-48 -78C-48 -92 48 -92 48 -78C48 -65 -48 -65 -48 -78Z', hot ? ['#ff9a2a', '#e03a2a'] : ['#565c84', '#3a3a62'], { dir: side, line: 4 });
  a.part('M12 -80C12 -87 32 -87 32 -80C32 -73 12 -73 12 -80Z', hot ? ['#fff3b0', '#ffd45a'] : C.STEEL, { line: 4 });
  a.line('M-55 -84C-46 -92 -28 -95 -10 -95.5', '#fff', 6);
  // oil running from the rim
  const oil = (d, shine) => { a.add(`<path d="${d}" fill="${hot ? '#5a1426' : OIL}" stroke="${INK}" stroke-width="${a.match ? 5 : 4}"/>`); if (!hot) a.line(shine, SHINE, 4); };
  oil('M-50 -66C-38 -59 -14 -58 -4 -59C-4 -50 -10 -50 -12 -42C-13 -30 -25 -30 -25 -42C-25 -48 -30 -50 -32 -44L-33 -14C-33 -2 -48 -2 -48 -14C-48 -34 -42 -46 -50 -66Z', 'M-42 -46L-42 -20');
  oil(drip(43, -63, 8, 34), 'M41 -56L41 -46');
  if (hurt) {
    // burst seam: a jagged hole with oil pouring out
    oil('M16 58C24 50 44 48 52 56C50 64 54 70 52 86C51 98 36 98 35 87C35 80 31 79 29 84C27 92 17 90 17 82C18 72 14 68 16 58Z', 'M43 70L43 84');
    a.part('M8 60L20 44L28 52L40 40L46 52L60 46L52 62L38 58L28 66L20 58Z', hot ? ['#fff3b0', '#ffd45a'] : C.STEEL, { line: 4.5 });
  }
  if (hot) for (const d of ['M-56 -52L-44 -62M-30 66L-22 80L-34 88', 'M44 -8L36 -20']) a.line(d, '#fff6c8', 7);
}
