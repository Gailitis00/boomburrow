/** Races: a room where the chosen race stands in the middle; arrows flip through races and a notice board lists its perks. */
import { RACES } from '../data/races';
import { buyRace, raceState, setRace } from '../rpg/shop';
import { clear, h, toast } from './dom';
import { portraitURL } from '../render/critters';
import { costEl } from './widgets';
import type { AppCtx } from './context';
import { synth } from '../audio/synth';

const PIN = ['#e8483a', '#3a8ad8', '#f2c22a', '#4aa83a'];
let shown: string | null = null;

export function renderRaces(host: HTMLElement, ctx: AppCtx): void {
  const room = h('div', { class: 'race-room' });
  host.append(room);
  const render = () => {
    const p = ctx.profile;
    clear(room);
    let idx = RACES.findIndex((r) => r.id === (shown ?? p.race));
    if (idx < 0) idx = 0;
    const r = RACES[idx];
    const st = raceState(p, r.id);
    const go = (d: number) => { shown = RACES[(idx + d + RACES.length) % RACES.length].id; synth.play('click'); render(); };
    const look = { ...r.look, size: 13, mask: p.loadout.mask ?? undefined, artifact: p.loadout.artifact ?? undefined };
    const action = st === 'active' ? h('div', { class: 'race-active' }, '✓ Playing as this race')
      : st === 'owned' ? h('button', { class: 'btn primary', onclick: () => { const res = setRace(p, r.id); toast(res.msg, 'ok'); ctx.save(); render(); } }, 'Play as ' + r.name)
      : st === 'level' ? h('div', { class: 'race-lock' }, `🔒 Unlocks at level ${r.unlockLevel}`)
      : h('button', { class: `btn ${st === 'ok' ? 'primary' : ''}`, disabled: st !== 'ok', onclick: () => { const res = buyRace(p, r.id); toast(res.msg, res.ok ? 'ok' : 'bad'); if (res.ok) { synth.play('win'); ctx.save(); } render(); } }, 'Buy ', costEl(r.cost, p));
    const note = (cls: string, i: number, ...kids: (HTMLElement | string)[]) =>
      h('div', { class: `note ${cls}`, style: `--rot:${[-2.5, 1.8, -1.2, 2.4, -1.8][i % 5]}deg; --pin:${PIN[i % PIN.length]}` }, ...kids);
    room.append(
      h('div', { class: 'race-stage' },
        h('div', { class: 'race-sign' }, r.name),
        h('div', { class: 'race-pick' },
          h('button', { class: 'race-arrow', title: 'Previous race', onclick: () => go(-1) }, '◀'),
          h('div', { class: `race-figure ${st === 'level' ? 'locked' : ''}` },
            h('div', { class: 'lo-light' }),
            h('img', { class: 'lo-hero', src: portraitURL(look, 360, 0.22), alt: '' }),
            h('div', { class: 'lo-ground' })),
          h('button', { class: 'race-arrow', title: 'Next race', onclick: () => go(1) }, '▶')),
        h('div', { class: 'race-dots' }, ...RACES.map((x, i) => h('span', { class: `${i === idx ? 'on' : ''} ${raceState(p, x.id) === 'level' ? 'lock' : ''}`, title: x.name, onclick: () => { shown = x.id; render(); } }))),
        h('div', { class: 'race-action' }, action)),
      h('div', { class: 'cork' },
        note('title', 0, h('b', {}, r.name), h('div', {}, r.lore)),
        ...r.perks.map((t, i) => note('perk', i + 1, t)),
      ),
    );
  };
  render();
}
