/** The victory and defeat screens on their own (results-test.html): real battles with set scores, and buttons to replay them. */
import '../styles.css';
import '../workbench.css';
import '../results.css';
import './resultsTest.css';
import type { Profile, RaceId } from '../data/types';
import { getRace } from '../data/races';
import { Battle, type BattleSetup } from '../game/battle';
import { PHYS } from '../physics/constants';
import { BattleRenderer } from '../render/renderer';
import { preloadSvgCritters } from '../render/svgCritters';
import { preloadHeldWeapons } from '../render/heldWeapons';
import { rigReady } from '../anim/characterRig';
import { newProfile } from '../rpg/profile';
import { xpToNext } from '../rpg/progression';
import { matchResult } from '../rpg/matchResult';
import { settleBattle, takeCard, type BonusCard } from '../rpg/rewards';
import { dayKey } from '../rpg/tokens';
import { synth } from '../audio/synth';
import { clear, h } from './dom';
import { showResults, type ResultsView } from './results';

type Stats = Partial<Battle['stats']>;
interface Scene {
  name: string; win: boolean; race: RaceId; weapon: string; mask?: string; setup: BattleSetup; stats: Stats;
  /** level, and the share of the XP bar already filled */
  level: number; filled: number;
  /** wins in a row before this one, and whether today already had one */
  streak?: number; wonToday?: boolean;
  /** health the last enemy has left */
  enemyHp?: number; loot?: Record<string, number>; cards?: BonusCard[]; prepare?: (p: Profile) => void; noRematch?: boolean;
}
const arena = (difficulty: 'easy' | 'medium' | 'hard', bots: number): BattleSetup => ({ mode: 'arena', difficulty, bots, seed: 5, mapId: 'skull-island' });

export const SCENES: Record<string, Scene> = {
  victory: { name: 'Victory: streak and level up', win: true, race: 'felid', weapon: 'shotgun', setup: arena('hard', 3), level: 7, filled: 0.94, streak: 2,
    stats: { damageDealt: 1328, damageTaken: 61, shots: 11, bestShot: 285, trickShots: 2, kills: 3 }, loot: { scrap: 2, crystal: 1 },
    cards: [{ kind: 'material', id: 'core', count: 1 }, { kind: 'coins', coins: 120 }, { kind: 'mask', id: 'storm_crown' }] },
  defeat: { name: 'Defeat', win: false, race: 'felid', weapon: 'shotgun', setup: arena('medium', 1), level: 7, filled: 0.4, enemyHp: 12,
    stats: { damageDealt: 209, damageTaken: 246, shots: 8, bestShot: 96 } },
  top: { name: 'Victory: level 30', win: true, race: 'wyrmling', weapon: 'bazooka', setup: arena('medium', 2), level: 30, filled: 0, wonToday: true,
    stats: { damageDealt: 1328, damageTaken: 201, shots: 11, bestShot: 285, kills: 2 } },
  full: { name: 'Victory: boss, everything at once', win: true, race: 'burrower', weapon: 'hammer', mask: 'gas_mask', setup: { mode: 'boss', difficulty: 'medium', bossId: 'scientist', nodeId: 'n_scientist', seed: 5 }, level: 1, filled: 0.9, streak: 11,
    stats: { damageDealt: 21328, damageTaken: 0, shots: 41, bestShot: 1285, trickShots: 1, kills: 6, bossKilled: true }, loot: { scrap: 12, crystal: 3, ember: 2, toxin: 4, storm: 1 }, noRematch: true,
    cards: [{ kind: 'mask', id: 'tactician_visor' }, { kind: 'mask', id: 'tactician_visor' }, { kind: 'coins', coins: 1250 }] },
  hunter: { name: 'Defeat: achievement progress', win: false, race: 'bogling', weapon: 'bazooka', mask: 'panama', setup: arena('hard', 3), level: 12, filled: 0.7,
    stats: { damageDealt: 180, damageTaken: 402, shots: 6, bestShot: 74 }, prepare: (p) => { p.stats.kills = 47; p.achievements.hunter = 1; } },
};

const canvas = document.getElementById('game') as HTMLCanvasElement, ui = document.getElementById('ui')!;
preloadSvgCritters(); preloadHeldWeapons();
let renderer: BattleRenderer | null = null;
let view: ResultsView | null = null;

function paint(): void {
  const dpr = window.devicePixelRatio || 1, W = window.innerWidth, H = window.innerHeight, g = canvas.getContext('2d')!;
  canvas.width = W * dpr; canvas.height = H * dpr;
  if (!renderer) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderer.cam.resize(W, H);
  renderer.draw(g, { debug: false, mouseWorld: null, fps: 60, strikeX: null, nextHook: null });
}

/** Fight, settle and show one scene. `clock` false: it only moves when view.frame() is called. */
export async function play(id: string, clock = true): Promise<ResultsView> {
  const s = SCENES[id], p = newProfile();
  view?.close();
  Object.assign(p, { level: s.level, xp: Math.round(xpToNext(s.level) * s.filled), race: s.race, races: ['burrower', s.race] });
  p.streak = { wins: s.streak ?? 0, lastWin: s.wonToday ? dayKey(Date.now()) : '' };
  if (s.mask) { p.inventory[s.mask] = { itemId: s.mask }; p.loadout.mask = s.mask; }
  s.prepare?.(p);
  const b = new Battle(s.setup, p);
  for (let i = 0; i < 400; i++) b.update(PHYS.DT);
  renderer = new BattleRenderer(b); renderer.update(0.016);
  Object.assign(b.stats, s.stats);
  const foes = b.chars.filter((c) => c.team === 'enemy');
  if (s.win) for (const c of foes) { c.hp = 0; c.alive = false; }
  if (s.enemyHp) foes[0].hp = s.enemyHp;
  b.loot = s.loot ?? {}; b.result = s.win ? 'win' : 'lose'; b.phase = 'over';
  const pay = settleBattle(p, b);
  if (s.cards) pay.cards = s.cards;
  const result = matchResult(p, b, pay, () => 0), look = b.hero()?.look ?? { ...getRace(s.race).look, size: 15 };
  for (let i = 0; i < 100 && !rigReady(look, 'happy'); i++) await new Promise((r) => setTimeout(r, 30));
  await document.fonts.load('20px "Lilita One"');
  paint();
  view = showResults({ result, look, weaponId: s.weapon, rematch: !s.noRematch, onCard: (c) => takeCard(p, c), onExit: () => { view = null; }, clock });
  return view;
}

window.addEventListener('resize', paint);
window.addEventListener('pointerdown', () => synth.unlock());
document.body.append(h('div', { class: 'rst-bar' }, ...Object.entries(SCENES).map(([id, s]) => h('button', { onclick: () => { synth.unlock(); clear(ui); void play(id); } }, s.name))));
(window as unknown as { results: unknown }).results = { play };
void play('victory', false).then((v) => v.close());
