/** Home: five full screens of their own: Wardrobe (loadout), Races, Weapons (inventory), Achievements and the Workshop (Workbench). */
import type { AppCtx } from './context';
import type { HomeTab } from './homeNav';
import { openInventory } from './inventory';
import { openWorkbench } from './workbench';
import { openRaces } from './races';
import { openAchievements } from './achievements';
import { openWardrobe } from './wardrobe';

export function openHome(ctx: AppCtx, start: HomeTab = 'loadout'): void {
  let last: HomeTab = 'loadout'; // the room that Weapons, Achievements and the Workshop return to
  const show = (id: HomeTab): void => {
    const back = (to?: HomeTab) => show(to ?? last), leave = (to?: HomeTab) => (to ? show(to) : ctx.refresh());
    if (id === 'workbench') openWorkbench(ctx, back);
    else if (id === 'inventory') openInventory(ctx, back);
    else if (id === 'achievements') openAchievements(ctx, back);
    else { last = id; (id === 'races' ? openRaces : openWardrobe)(ctx, leave); }
  };
  show(start);
}
