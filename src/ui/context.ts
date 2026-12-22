import type { Profile } from '../data/types';
import type { BattleSetup } from '../game/battle';
import type { CoopLink } from './battleView';

/** What screens need from the app. */
export interface AppCtx {
  profile: Profile;
  save(): void;
  /** re-render hub top bar etc. */
  refresh(): void;
  startBattle(setup: BattleSetup, net?: CoopLink): void;
  replaceProfile(p: Profile): void;
}
