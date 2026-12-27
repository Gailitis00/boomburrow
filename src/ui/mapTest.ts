/** The map test page: a button for every "giant object" map, so a new map can be played without waiting for the random pick. */
import { MAPS } from '../maps';
import { clear } from './dom';
import { drawWholeMap } from '../render/mapPicture';

export function showMapTest(root: HTMLElement, play: (mapId: string) => void): void {
  clear(root);
  const page = document.createElement('div');
  page.style.cssText = 'position:absolute;inset:0;overflow:auto;background:#2f3558;display:flex;flex-wrap:wrap;gap:20px;padding:24px;justify-content:center;align-content:center;pointer-events:auto';
  for (const m of MAPS.filter((x) => x.ink)) {
    const b = document.createElement('button');
    b.dataset.map = m.id;
    b.style.cssText = 'width:min(420px,44vw);padding:10px;border:4px solid #2a1a2e;border-radius:14px;background:#f6e7c8;color:#2a1a2e;font:700 20px "Lilita One",system-ui,sans-serif;cursor:pointer';
    const pic = document.createElement('div');
    pic.style.cssText = 'aspect-ratio:2;border-radius:8px;overflow:hidden;background:#8d9bc9;margin-bottom:8px';
    b.append(pic, m.name);
    b.addEventListener('click', () => play(m.id));
    page.append(b);
    void drawWholeMap(m, 840).then((c) => { c.style.cssText = 'width:100%;display:block'; pic.append(c); });
  }
  root.append(page);
}
