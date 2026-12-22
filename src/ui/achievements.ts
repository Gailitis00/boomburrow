/** Achievements: each one is carved on a wooden plank nailed to the wall. Each can be completed 3 times (Bronze, Silver, Gold), harder and better paid each time. */
import { ACHIEVEMENTS, TIER_NAMES } from '../data/achievements';
import { achievementView, claimAchievement } from '../rpg/shop';
import { clear, h, toast } from './dom';
import { coinImg, gemImg } from './widgets';
import type { AppCtx } from './context';
import { synth } from '../audio/synth';

const fmt = (n: number) => n.toLocaleString('en-US');

export function renderAchievements(host: HTMLElement, ctx: AppCtx, onChange: () => void): void {
  const list = h('div', { class: 'ach-list plank-wall' });
  host.append(list);
  const render = () => {
    const p = ctx.profile;
    clear(list);
    for (const a of ACHIEVEMENTS) {
      const v = achievementView(p, a.id);
      const tier = v.tier ?? 2;
      const reward = a.rewards[tier];
      const pct = Math.min(100, Math.round((v.value / v.goal) * 100));
      list.append(h('div', { class: `ach plank ${v.done ? 'done' : ''} ${v.ready ? 'ready' : ''}`, style: `--tilt:${[-0.6, 0.5, -0.3, 0.7, 0.2][list.childElementCount % 5]}deg` },
        h('i', { class: 'nail tl' }), h('i', { class: 'nail tr' }), h('i', { class: 'nail bl' }), h('i', { class: 'nail br' }),
        h('div', { class: 'medals' }, ...[0, 1, 2].map((i) => h('span', { class: `medal t${i} ${i < v.claimed ? 'got' : ''}`, title: TIER_NAMES[i] }))),
        h('div', { class: 'ach-main' },
          h('div', { class: 'ach-head' }, h('b', {}, a.name), h('span', { class: `tier-tag t${tier}` }, v.done ? 'Completed' : TIER_NAMES[tier])),
          h('div', { class: 'small' }, a.text.replace('{n}', fmt(v.goal)).replace(/{(\w+)}/g, (_m: string, s: string) => (v.goal === 1 ? '' : s))),
          h('div', { class: 'ach-bar' }, h('div', { style: `width:${pct}%` }), h('span', {}, `${fmt(Math.min(v.value, v.goal))} / ${fmt(v.goal)}`))),
        h('div', { class: 'ach-reward' }, coinImg(16), String(reward.coins), ' · ', `${reward.xp} XP`, reward.gems ? h('span', {}, ' ', gemImg(16), String(reward.gems)) : ''),
        v.done ? h('div', { class: 'race-active' }, '✓') : h('button', { class: `btn ${v.ready ? 'primary' : ''}`, disabled: !v.ready, onclick: () => {
          const r = claimAchievement(p, a.id); toast(r.msg, r.ok ? 'ok' : 'bad');
          if (r.ok) { synth.play('win'); ctx.save(); if (r.levelsGained) toast(`Level up! Now level ${p.level}`, 'ok'); }
          render(); onChange();
        } }, 'Claim')));
    }
  };
  render();
}
