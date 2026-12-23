/** Picture buttons that jump between the screens inside Home. The one you are on glows. */
import { h } from './dom';
import weapons from '../assets/home/weapons.svg?url';
import race from '../assets/home/race.svg?url';
import wardrobe from '../assets/home/wardrobe.svg?url';
import achievements from '../assets/home/achievements.svg?url';
import workshop from '../assets/home/workshop.svg?url';

export type HomeTab = 'inventory' | 'workbench' | 'races' | 'achievements' | 'loadout';

export const HOME_TABS: { id: HomeTab; name: string; icon: string }[] = [
  { id: 'inventory', name: 'Weapons', icon: weapons },
  { id: 'races', name: 'Races', icon: race },
  { id: 'loadout', name: 'Wardrobe', icon: wardrobe },
  { id: 'achievements', name: 'Achievements', icon: achievements },
  { id: 'workbench', name: 'Workshop', icon: workshop },
];

/** `ready` = achievement rewards waiting to be claimed, shown as a red dot. */
export function homeNav(current: HomeTab, ready: number, go: (id: HomeTab) => void): HTMLElement {
  return h('nav', { class: 'home-nav', 'aria-label': 'Home screens' }, ...HOME_TABS.map((t) =>
    h('button', { class: t.id === current ? 'on' : '', 'data-tab': t.id, title: t.name, 'aria-label': t.name, 'aria-current': t.id === current ? 'page' : undefined, onclick: () => { if (t.id !== current) go(t.id); } },
      h('img', { src: t.icon, alt: '', draggable: 'false' }),
      t.id === 'achievements' && ready ? h('span', { class: 'home-nav-dot' }, String(ready)) : '')));
}
