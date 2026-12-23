/** Home: the Races tab, plus four full screens of their own: Wardrobe (loadout), Weapons (inventory), Achievements and the Workshop (Workbench). */
import { clear, h, modal } from './dom';
import type { AppCtx } from './context';
import { HOME_TABS, homeNav, type HomeTab } from './homeNav';
import { openInventory } from './inventory';
import { openWorkbench } from './workbench';
import { renderRaces } from './races';
import { openAchievements } from './achievements';
import { openWardrobe } from './wardrobe';
import { achievementsReady } from '../rpg/shop';

export function openHome(ctx: AppCtx, start: HomeTab = 'loadout'): void {
  const m = modal('Home', () => ctx.refresh(), 'home');
  const title = m.root.querySelector('.modal-title')!;
  const nav = h('div', {});
  title.after(nav);
  const panel = h('div', { class: 'tab-panel' });
  m.body.append(panel);
  let last: HomeTab = 'loadout'; // where the full screens return to
  const show = (id: HomeTab) => {
    if (id === 'workbench') { openWorkbench(ctx, (to) => show(to ?? last)); return; }
    if (id === 'inventory') { openInventory(ctx, (to) => show(to ?? last)); return; }
    if (id === 'achievements') { openAchievements(ctx, (to) => show(to ?? last)); return; }
    last = id;
    if (id === 'loadout') { clear(panel); clear(nav); openWardrobe(ctx, (to) => (to ? show(to) : m.close())); return; }
    title.textContent = HOME_TABS.find((t) => t.id === id)!.name;
    nav.replaceChildren(homeNav(id, achievementsReady(ctx.profile), show));
    clear(panel);
    panel.dataset.room = id;
    renderRaces(panel, ctx);
  };
  show(start);
  fitRoom(panel);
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
