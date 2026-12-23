/** Home: Inventory, Workbench (a full screen of its own), Races, Achievements and Loadout. */
import { modal, tabs } from './dom';
import type { AppCtx } from './context';
import { renderInventory } from './inventory';
import { openWorkbench } from './workbench';
import { renderRaces } from './races';
import { renderAchievements } from './achievements';
import { renderLoadout } from './loadout';
import { achievementsReady } from '../rpg/shop';

export type HomeTab = 'inventory' | 'workbench' | 'races' | 'achievements' | 'loadout';

export function openHome(ctx: AppCtx, start: HomeTab = 'loadout'): void {
  const m = modal('Home', () => ctx.refresh(), 'home');
  let last: HomeTab = start === 'workbench' ? 'loadout' : start; // where the Workbench returns to
  const t = tabs<HomeTab>(m.body, [['inventory', 'Inventory'], ['workbench', 'Workbench'], ['races', 'Races'], ['achievements', 'Achievements'], ['loadout', 'Loadout']], start, (id, panel) => {
    panel.dataset.room = id;
    if (id === 'workbench') { openWorkbench(ctx, () => t.select(last)); return; }
    last = id;
    if (id === 'inventory') renderInventory(panel, ctx);
    else if (id === 'races') renderRaces(panel, ctx);
    else if (id === 'achievements') renderAchievements(panel, ctx, () => t.rerender());
    else renderLoadout(panel, ctx);
  }, (id) => (id === 'achievements' ? achievementsReady(ctx.profile) || null : null));
  fitRoom(m.body.querySelector('.tab-panel') as HTMLElement);
}

/**
 * Rooms never scroll: whatever a tab shows is scaled down (CSS zoom) until it fits the room.
 * Re-fits when the window resizes or the room's content changes.
 */
function fitRoom(panel: HTMLElement | null): void {
  if (!panel) return;
  let queued = false, busy = false;
  const fit = () => {
    queued = false;
    if (!panel.isConnected) { ro.disconnect(); mo.disconnect(); return; }
    busy = true;
    panel.style.setProperty('--fit', '1');
    const avail = panel.clientHeight, need = panel.scrollHeight;
    const s = need > avail + 1 ? Math.max(0.5, avail / need) : 1;
    // zooming also narrows the content, which can let it reflow shorter; one refinement pass
    panel.style.setProperty('--fit', String(s));
    if (s < 1 && panel.scrollHeight > panel.clientHeight + 1) panel.style.setProperty('--fit', String(Math.max(0.5, s * panel.clientHeight / panel.scrollHeight)));
    busy = false;
  };
  const queue = () => { if (!queued && !busy) { queued = true; requestAnimationFrame(fit); } };
  const ro = new ResizeObserver(queue);
  const mo = new MutationObserver(queue);
  ro.observe(panel);
  mo.observe(panel, { childList: true, subtree: true });
  queue();
}
