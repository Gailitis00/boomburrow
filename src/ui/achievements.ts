/**
 * Achievements (Home > the trophy button): a full screen of its own. The trophy room, the planks and the pictures are SVGs;
 * names, medals, progress and rewards are HTML filled from the profile. Each achievement can be completed 3 times
 * (Bronze, Silver, Gold), harder and better paid each time.
 */
import { ACHIEVEMENTS, TIER_NAMES, type AchievementDef } from '../data/achievements';
import { achievementsReady, achievementView, claimAchievement } from '../rpg/shop';
import { h, toast } from './dom';
import type { AppCtx } from './context';
import { homeNav, type HomeTab } from './homeNav';
import { hideTip } from './widgets';
import { uiPic } from './workbenchParts';
import { synth } from '../audio/synth';
import trophyUrl from '../assets/home/achievements.svg?url';
import roomUrl from '../assets/achievements/room.svg?url';
import plankA from '../assets/achievements/plank-a.svg?url';
import plankB from '../assets/achievements/plank-b.svg?url';
import plankGold from '../assets/achievements/plank-gold.svg?url';
import boardUrl from '../assets/achievements/reward.svg?url';
import claimUrl from '../assets/achievements/reward-claim.svg?url';
import bronzeUrl from '../assets/achievements/medal-bronze.svg?url';
import silverUrl from '../assets/achievements/medal-silver.svg?url';
import goldUrl from '../assets/achievements/medal-gold.svg?url';

/** src/assets/achievements/<achievement id>.svg */
const PICTURES = import.meta.glob<string>('../assets/achievements/*.svg', { eager: true, query: '?url', import: 'default' });
const picture = (id: string): string => PICTURES[`../assets/achievements/${id}.svg`] ?? trophyUrl;
const MEDALS = [bronzeUrl, silverUrl, goldUrl];

/**
 * How each plank hangs: tilt in degrees and shift in px. The lists repeat down each column. Neighbours in a column
 * differ by at most 1.3 degrees, which is what keeps the planks from touching (see the test).
 */
export const HANG: { tilt: number; x: number; y: number }[][] = [
  [{ tilt: -1.1, x: 2, y: 0 }, { tilt: 0.2, x: -5, y: 1 }, { tilt: 1.4, x: 4, y: 0 }, { tilt: 0.5, x: -3, y: -1 }, { tilt: -0.7, x: 5, y: 0 }],
  [{ tilt: 1, x: -2, y: 1 }, { tilt: -0.3, x: 5, y: 0 }, { tilt: -1.5, x: -4, y: 0 }, { tilt: -0.4, x: 4, y: 1 }, { tilt: 0.8, x: -4, y: 0 }],
];

const CROSS = '<svg viewBox="0 0 28 28" fill="none" stroke-linecap="round"><path d="M5 5L23 23M23 5L5 23" stroke="#2a1a2e" stroke-width="12"/><path d="M5 5L23 23M23 5L5 23" stroke="#fff" stroke-width="6"/></svg>';
const CHECK = '<svg viewBox="0 0 64 56" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10 30L26 45L54 11" stroke="#2a1a2e" stroke-width="19"/><path d="M10 30L26 45L54 11" stroke="#7cc142" stroke-width="9"/></svg>';

const fmt = (n: number) => n.toLocaleString('en-US');
/** "Defeat {n} boss{es}" -> "Defeat 6 bosses" */
const describe = (a: AchievementDef, goal: number) => a.text.replace('{n}', fmt(goal)).replace(/{(\w+)}/g, (_m: string, s: string) => (goal === 1 ? '' : s));
const art = (cls: string, src: string) => h('img', { class: cls, src, alt: '', draggable: 'false' });

/** `onClose` gets the Home screen the player picked, or nothing for the close button. */
export function openAchievements(ctx: AppCtx, onClose: (to?: HomeTab) => void): void {
  const nav = h('div', {});
  const wall = h('div', { class: 'ach-wall' });
  const closeButton = h('button', { class: 'wbs-close', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => close() });
  closeButton.innerHTML = CROSS;
  const stage = h('div', { class: 'wbs ach' },
    art('wbs-room', roomUrl),
    h('div', { class: 'ach-scroll' }, wall),
    h('header', { class: 'home-bar' }, art('home-bar-pic', trophyUrl), h('h1', {}, 'ACHIEVEMENTS')),
    nav, closeButton);
  const root = h('div', { class: 'wbs-screen ach-screen', role: 'dialog', 'aria-label': 'Achievements' }, stage);

  // ---- window ----
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.min(W / 1280, H / 720), x = (W - 1280 * s) / 2, y = (H - 720 * s) / 2;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    // the window's edges in stage units: the header and the planks reach them
    for (const [k, v] of Object.entries({ left: -x / s, top: -y / s, right: 1280 - (W - x) / s, bottom: 720 - (H - y) / s })) stage.style.setProperty(`--${k}`, `${v}px`);
  };
  const esc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    close();
  };
  const close = (to?: HomeTab) => { hideTip(); root.remove(); window.removeEventListener('resize', fit); document.removeEventListener('keydown', esc, true); onClose(to); };

  const claim = (a: AchievementDef) => {
    const r = claimAchievement(ctx.profile, a.id);
    toast(r.msg, r.ok ? 'ok' : 'bad');
    if (r.ok) { synth.play('win'); ctx.save(); if (r.levelsGained) toast(`Level up! Now level ${ctx.profile.level}`, 'ok'); }
    draw();
  };

  // ---- drawing ----
  const plank = (a: AchievementDef, i: number): HTMLElement => {
    const v = achievementView(ctx.profile, a.id), tier = v.tier ?? 2, reward = a.rewards[tier];
    const hang = HANG[i % 2][Math.floor(i / 2) % HANG[0].length];
    const gold = v.ready || v.done;
    const count = `${fmt(Math.min(v.value, v.goal))} / ${fmt(v.goal)}`;
    const prize = `${fmt(reward.coins)} coins, ${fmt(reward.xp)} XP${reward.gems ? `, ${reward.gems} gems` : ''}`;
    const line = (...parts: (Node | string)[]) => h('span', {}, ...parts);
    let board: HTMLElement;
    if (v.ready) board = h('button', { class: 'ach-board claim', 'aria-label': `Claim ${a.name}: ${prize}`, title: prize, onclick: () => claim(a) }, art('', claimUrl), h('b', {}, 'CLAIM'));
    else if (v.done) {
      const check = h('i', { class: 'ach-check' }); check.innerHTML = CHECK;
      board = h('div', { class: 'ach-board', role: 'img', 'aria-label': 'Completed', title: 'Completed' }, art('', boardUrl), check);
    } else board = h('div', { class: 'ach-board', title: `Reward: ${prize}` }, art('', boardUrl),
      line(uiPic('ui-coin'), fmt(reward.coins)), line(h('em', {}, 'XP'), fmt(reward.xp)), reward.gems ? line(uiPic('ui-gem'), String(reward.gems)) : '');
    return h('article', { class: `ach-plank ${v.ready ? 'ready' : ''}`, 'data-id': a.id, style: `--tilt:${hang.tilt}deg;--x:${hang.x}px;--y:${hang.y}px` },
      art('ach-wood', gold ? plankGold : i % 3 === 1 ? plankB : plankA),
      art('ach-pic', picture(a.id)),
      h('div', { class: 'ach-medals', role: 'img', 'aria-label': `${v.claimed} of 3 medals` }, ...MEDALS.map((src, t) => (t < v.claimed ? art('', src) : h('i', {})))),
      h('div', { class: 'ach-text' },
        h('h2', {}, a.name.toUpperCase(), h('small', { class: `t${tier}` }, TIER_NAMES[tier].toUpperCase())),
        h('p', {}, describe(a, v.goal)),
        h('div', { class: 'ach-progress' }, h('div', { style: `width:${Math.min(100, (v.value / v.goal) * 100)}%` }), h('b', {}, count))),
      board);
  };

  function draw(): void {
    nav.replaceChildren(homeNav('achievements', achievementsReady(ctx.profile), (to) => close(to)));
    wall.replaceChildren(...ACHIEVEMENTS.map(plank));
  }

  document.getElementById('ui')!.append(root);
  window.addEventListener('resize', fit);
  document.addEventListener('keydown', esc, true);
  fit();
  draw();
}
