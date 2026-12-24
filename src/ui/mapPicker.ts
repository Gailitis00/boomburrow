/** Map selection: a board over the Arena with a picture of every hand-made map, its stars, and "Random map". */
import { MAPS, mapThumb, randomMap, type GameMap } from '../maps';
import { preloadMap } from '../render/mapGround';
import { synth } from '../audio/synth';
import { h } from './dom';

export interface MapChoice { mapId: string; randomMap: boolean }
const LEVEL = ['', 'Easy', 'Medium', 'Hard'] as const;
const STAR = 'M12 1.800L15.200 8.400L22.400 9.400L17.200 14.500L18.400 21.700L12 18.300L5.600 21.700L6.800 14.500L1.600 9.400L8.800 8.400Z';

/** what you picked last time, until the page is closed */
let last = 'random';

export const starRow = (n: number): HTMLElement => {
  const el = h('span', { class: 'mp-stars', role: 'img', 'aria-label': `${LEVEL[n]}, ${n} of 3 stars` });
  el.innerHTML = [1, 2, 3].map((i) => `<svg viewBox="0 0 24 24"><path class="${i <= n ? 'on' : ''}" d="${STAR}"/></svg>`).join('');
  return el;
};

/** What can hurt you there, in a few words. */
export function dangers(m: GameMap): string {
  const list = [m.waterLevel === null ? 'deadly falls' : 'deep water', m.hazards.barrels.length ? 'explosive barrels' : '', m.hazards.mines.length ? 'mines' : ''].filter(Boolean);
  return `Watch out for ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0]}.`;
}
export const windText = (m: GameMap): string => (m.wind[1] <= 0.35 ? 'Light wind.' : m.wind[1] <= 0.7 ? 'Some wind.' : 'Strong wind.');

export function openMapPicker(host: HTMLElement, go: (c: MapChoice) => void): void {
  let picked = last === 'random' || MAPS.some((m) => m.id === last) ? last : 'random';
  const info = h('p', { class: 'mp-info' });
  const card = (id: string, name: string, picture: HTMLElement, stars: HTMLElement | string) => h('button', { class: 'mp-card', 'data-map': id, onclick: () => { synth.play('click'); select(id); }, ondblclick: () => start() },
    h('span', { class: 'mp-pic' }, picture), h('b', {}, name), stars);
  const cards = [
    card('random', 'Random map', h('i', { class: 'mp-dice', 'aria-hidden': 'true' }, '?'), h('span', { class: 'mp-any' }, 'Any of these')),
    ...MAPS.map((m) => card(m.id, m.name, h('img', { src: mapThumb(m.id) ?? '', alt: '', draggable: 'false' }), starRow(m.difficulty))),
  ];
  const select = (id: string) => {
    picked = id;
    for (const c of cards) { const on = c.dataset.map === id; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }
    const m = MAPS.find((x) => x.id === id);
    info.replaceChildren(...(m ? [h('b', {}, m.about), ` ${windText(m)} ${dangers(m)}`] : [h('b', {}, 'Surprise me.'), ' One of the maps on this board, picked for you.']));
    if (m) void preloadMap(m.id);
  };
  const start = () => {
    last = picked;
    root.remove();
    go(picked === 'random' ? { mapId: randomMap().id, randomMap: true } : { mapId: picked, randomMap: false });
  };
  const root = h('div', { class: 'mp', role: 'dialog', 'aria-label': 'Choose a map' },
    h('div', { class: 'mp-board' },
      h('h2', {}, 'CHOOSE A MAP'),
      h('div', { class: 'mp-grid' }, ...cards),
      info,
      h('div', { class: 'mp-actions' },
        h('button', { class: 'ar-btn grey mp-back', onclick: () => { synth.play('click'); root.remove(); } }, 'BACK'),
        h('button', { class: 'ar-btn red', onclick: () => start() }, 'START'))));
  host.append(root);
  select(picked);
  cards.find((c) => c.dataset.map === picked)?.focus({ preventScroll: false });
}
