import type { ProfileStats, Reward } from './types';

export type AchTier = 0 | 1 | 2; // bronze, silver, gold
export const TIER_NAMES = ['Bronze', 'Silver', 'Gold'] as const;

export interface AchievementDef {
  id: string;
  name: string;
  /** text with {n} replaced by the goal */
  text: string;
  stat: keyof ProfileStats;
  goals: [number, number, number];
  rewards: [Omit<Reward, 'materials'>, Omit<Reward, 'materials'>, Omit<Reward, 'materials'>];
}

const R = (coins: number, xp: number, gems = 0) => ({ coins, xp, gems });

/** Every achievement can be completed 3 times; each tier is harder and pays more. */
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'victor', name: 'Victor', text: 'Win {n} battles', stat: 'wins', goals: [5, 25, 100], rewards: [R(150, 60), R(500, 200, 2), R(1500, 600, 8)] },
  { id: 'hunter', name: 'Hunter', text: 'Knock out {n} enemies', stat: 'kills', goals: [10, 60, 250], rewards: [R(150, 60), R(500, 200, 2), R(1500, 600, 8)] },
  { id: 'slayer', name: 'Bossbreaker', text: 'Defeat {n} boss{es}', stat: 'bossKills', goals: [1, 6, 20], rewards: [R(200, 80, 1), R(700, 250, 3), R(2000, 800, 10)] },
  { id: 'demolisher', name: 'Demolisher', text: 'Deal {n} total damage', stat: 'damage', goals: [2000, 20000, 100000], rewards: [R(150, 60), R(500, 200, 2), R(1500, 600, 8)] },
  { id: 'scavenger', name: 'Scavenger', text: 'Collect {n} supply crates', stat: 'crates', goals: [3, 20, 75], rewards: [R(120, 50), R(450, 180, 2), R(1300, 500, 6)] },
  { id: 'swinger', name: 'Rope Master', text: 'Fire the grappling hook {n} times', stat: 'ropes', goals: [10, 75, 300], rewards: [R(100, 40), R(400, 160, 1), R(1200, 450, 5)] },
  { id: 'artisan', name: 'Artisan', text: 'Craft {n} item{s} at the Workbench', stat: 'crafted', goals: [1, 5, 11], rewards: [R(150, 60), R(600, 220, 2), R(1600, 650, 8)] },
  { id: 'untouchable', name: 'Untouchable', text: 'Win {n} battle{s} without losing HP', stat: 'flawless', goals: [1, 5, 20], rewards: [R(200, 80, 1), R(700, 250, 3), R(2000, 800, 10)] },
  { id: 'heavy_hitter', name: 'Heavy Hitter', text: 'Deal 100+ damage in a single hit {n} time{s}', stat: 'bigHits', goals: [1, 10, 50], rewards: [R(150, 60), R(550, 200, 2), R(1500, 600, 8)] },
  { id: 'barrel_blaster', name: 'Barrel Blaster', text: 'Knock out {n} enemies with oil barrels', stat: 'barrelKills', goals: [3, 20, 75], rewards: [R(150, 60), R(550, 200, 2), R(1500, 600, 8)] },
];

export const getAchievement = (id: string) => ACHIEVEMENTS.find((a) => a.id === id);
