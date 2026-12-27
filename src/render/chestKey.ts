/** The five chest keys: thick little 3D keys in the colours of their chests. Drawn upright around (0, 0), the tip pointing down. */
import type { ChestId } from '../data/chestSettings';

const INK = '#2a1a2e';
const LOOK: Record<ChestId, { hi: string; mid: string; lo: string; gem: string; gemHi: string }> = {
  common: { hi: '#e2a566', mid: '#b9743f', lo: '#6b3f3a', gem: '#c9cee0', gemHi: '#ffffff' },
  rare: { hi: '#ffffff', mid: '#b9c8e6', lo: '#5f6d9c', gem: '#3f86ee', gemHi: '#a8d8ff' },
  epic: { hi: '#fff09a', mid: '#f2b233', lo: '#a65a2a', gem: '#a04fe8', gemHi: '#e7a6ff' },
  boss: { hi: '#9a8fae', mid: '#5b5070', lo: '#2f2740', gem: '#ff5a3a', gemHi: '#ffc09a' },
  coop: { hi: '#8df5df', mid: '#2ab5a3', lo: '#125a68', gem: '#6ae4ff', gemHi: '#e8fff8' },
};

/** Outline of the head, by chest. */
const HEAD: Record<ChestId, string> = {
  common: 'M0 -46A20 20 0 1 1 -.1 -46Z',
  rare: 'M0 -50L22 -27L0 -4L-22 -27Z',
  epic: 'M-22 -44L-11 -36L0 -52L11 -36L22 -44L19 -14Q0 0 -19 -14Z',
  boss: 'M-21 -28C-34 -36 -33 -50 -25 -56C-25 -47 -19 -43 -11 -45Q0 -49 11 -45C19 -43 25 -47 25 -56C33 -50 34 -36 21 -28C22 -18 16 -12 11 -10V-3H-11V-10C-16 -12 -22 -18 -21 -28Z',
  coop: 'M-11 -44A17 17 0 0 1 0 -39A17 17 0 1 1 0 -13A17 17 0 1 1 -11 -44Z',
};
const HOLE: Partial<Record<ChestId, string>> = { common: 'M0 -36A10 10 0 1 1 -.1 -36Z' };
const SHAFT = 'M-6 -8H6V40H-6Z', BIT = 'M5 20H21V29H15V32H21V41H5Z';

/** SVG content of a key. `n` keeps gradient ids apart on one page. */
export function keyArt(id: ChestId, n = ''): string {
  const c = LOOK[id], g = `key-${id}${n}`, all = `${HEAD[id]}${SHAFT}${BIT}`;
  const gem = { common: '', rare: 'M0 -39L11 -27L0 -15L-11 -27Z', epic: 'M0 -34L9 -25L0 -15L-9 -25Z', boss: '', coop: 'M0 -36L8 -26L0 -16L-8 -26Z' }[id];
  const inner = id === 'boss'
    ? `<path d="M-14 -29Q-12 -36 -4 -31Q-3 -23 -9 -22Q-15 -22 -14 -29ZM14 -29Q12 -36 4 -31Q3 -23 9 -22Q15 -22 14 -29Z" fill="${INK}"/><circle cx="-8.500" cy="-27" r="2.800" fill="${c.gem}"/><circle cx="8.500" cy="-27" r="2.800" fill="${c.gem}"/><path d="M-4 -4V-11M4 -4V-11" stroke="${INK}" stroke-width="3"/>`
    : `${id === 'coop' ? `<path d="M-13 -35A9 9 0 1 0 -6 -20M13 -35A9 9 0 1 1 6 -20" fill="none" stroke="${c.lo}" stroke-width="5"/>` : ''}<path d="${gem}" fill="${c.gem}" stroke="${INK}" stroke-width="4"/>${gem ? `<path d="M-5 -28L0 -34" stroke="${c.gemHi}" stroke-width="3.500"/>` : ''}`;
  const hole = HOLE[id] ? `<path d="${HOLE[id]}" fill="${INK}"/><path d="M-7 -23A8 8 0 0 0 7 -23" fill="none" stroke="${c.lo}" stroke-width="3"/>` : '';
  return `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.hi}"/><stop offset=".55" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.lo}"/></linearGradient></defs>`
    + `<g stroke-linejoin="round" stroke-linecap="round"><path d="${all}" transform="translate(5 3)" fill="${c.lo}" stroke="${INK}" stroke-width="10"/><path d="${all}" fill="none" stroke="${INK}" stroke-width="10"/>`
    + `<path d="${SHAFT}${BIT}" fill="${c.mid}"/><path d="M1 -6H6V40H1Z" fill="${c.lo}" fill-opacity=".6"/><path d="${HEAD[id]}" fill="url(#${g})"/><path d="M-9 -4H9V3H-9Z" fill="${c.hi}" stroke="${INK}" stroke-width="3.500"/><path d="M-3.500 8V34" stroke="${c.hi}" stroke-width="3.500"/>${hole}${inner}</g>`;
}

const urls = new Map<ChestId, string>();
/** A key as a picture, tilted, for counters and tiles. */
export function keyUrl(id: ChestId): string {
  let u = urls.get(id);
  if (!u) urls.set(id, u = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-54 -54 108 108" width="108" height="108"><g transform="rotate(38) translate(-3 6) scale(.92)">${keyArt(id)}</g></svg>`)}`);
  return u;
}
