/** Loadout: a room with a mask shelf, the hero on a patch of ground, and an artifact shelf; stat points below. */
import { ITEMS, priceValue } from '../data/items';
import { getRace } from '../data/races';
import { allocatePoint, equip, respec, unequip } from '../rpg/shop';
import { computeStats, owns, STAT_POINT_VALUES, xpToNext } from '../rpg/progression';
import { clear, h, toast } from './dom';
import { affixText, forgedName, forgedStats, tierOf } from '../rpg/forge';
import { fmtStat, hideTip, showTip, statBlockEl, STAT_LABEL, timeLeftText } from './widgets';
import { iconURL } from '../render/icons';
import { portraitURL } from '../render/critters';
import { woodShelf } from './shelf';
import type { AppCtx } from './context';
import type { Item, Profile } from '../data/types';

export function renderLoadout(host: HTMLElement, ctx: AppCtx): void {
  const root = h('div', { class: 'loadout-room' });
  host.append(root);

  const render = () => {
    const p = ctx.profile;
    clear(root);
    hideTip();
    const st = computeStats(p);
    const race = getRace(p.race);
    const act = (fn: () => { ok: boolean; msg: string }) => () => { const r = fn(); toast(r.msg, r.ok ? 'ok' : 'bad'); ctx.save(); render(); };
    const look = { ...race.look, size: 13, mask: p.loadout.mask ?? undefined, artifact: p.loadout.artifact ?? undefined };

    // ---- centre: the hero stands on a patch of ground between the two shelves
    const stage = h('div', { class: 'lo-stage' },
      h('div', { class: 'lo-light' }),
      h('img', { class: 'lo-hero', src: portraitURL(look, 360, 0.22), alt: '' }),
      h('div', { class: 'lo-ground' }),
      h('div', { class: 'lo-name' },
        h('input', { value: p.name, maxlength: 16, onchange: (e: Event) => { p.name = (e.target as HTMLInputElement).value.trim().slice(0, 16) || 'Rookie'; ctx.save(); } }),
        h('span', { class: 'lvl' }, race.name)),
      h('div', { class: 'xpbar' }, h('div', { style: `width:${Math.round((p.xp / xpToNext(p.level)) * 100)}%` }), h('span', {}, `${p.xp}/${xpToNext(p.level)} XP`)),
    );

    const tip = (el: HTMLElement, it: Item) => {
      el.addEventListener('mousemove', (e) => { const left = timeLeftText(p, it.id); showTip(e, h('div', {}, h('b', {}, forgedName(p, it.id)), left ? h('div', { class: 'tip-time' }, `⏳ ${left}`) : '', statBlockEl(owns(p, it.id) ? forgedStats(p, it.id) : it.stats), it.passiveEffect ? h('div', { class: 'passive' }, it.passiveEffect.text) : '', ...(p.inventory[it.id]?.affixes ?? []).map((a) => h('div', { class: 'passive' }, affixText(a))))); });
      el.addEventListener('mouseleave', hideTip);
    };
    const owned = ITEMS.filter((it) => owns(p, it.id)).sort((a, b) => priceValue(a) - priceValue(b));
    // ---- thick wooden shelves: items stand on the planks; click one to wear/hold it, again to take it off
    const shelfItem = (it: Item) => {
      const on = p.loadout.mask === it.id || p.loadout.artifact === it.id;
      const tier = tierOf(p, it.id);
      const badge = p.inventory[it.id]?.expiresAt ? '24h' : tier ? `+${tier}` : '';
      const el = h('button', { class: `shelf-item ${on ? 'on' : ''}`, onclick: act(() => (on ? unequip(p, it.id) : equip(p, it.id))) },
        h('img', { src: iconURL(it, 128), alt: '' }),
        badge ? h('span', { class: 'shelf-badge' }, badge) : '',
        on ? h('span', { class: 'shelf-on' }, it.category === 'mask' ? 'Worn' : 'Held') : '',
        h('small', {}, forgedName(p, it.id)));
      tip(el, it);
      return el;
    };
    const shelf = (title: string, list: Item[], empty: string) => woodShelf({ key: `lo-${title}`, title, cols: 3, rows: 3, items: list.map(shelfItem), empty });
    const masks = owned.filter((it) => it.category === 'mask');
    const arts = owned.filter((it) => it.category === 'artifact');
    const room = h('div', { class: 'lo-room' },
      shelf('Masks', masks, 'No masks yet: buy, craft, or beat a boss.'),
      stage,
      shelf('Artifacts', arts, 'No artifacts yet: buy them or craft them.'));

    // ---- stats strip under the room
    const stats = h('div', { class: 'lo-stats' },
      h('h4', {}, `Stat points: ${p.statPoints}`),
      h('div', { class: 'lo-stat-row' },
        ...(['hp', 'armor', 'damage'] as (keyof Profile['allocated'])[]).map((k) => {
          const key = k === 'hp' ? 'maxHp' : k === 'damage' ? 'damageMult' : k;
          return h('div', { class: 'lo-stat', title: `${p.allocated[k]} pts, +${fmtStat(k, STAT_POINT_VALUES[k])} each` }, h('small', {}, STAT_LABEL[k]), h('b', {}, fmtStat(key, st[key as keyof typeof st])),
            h('button', { class: 'plus', disabled: p.statPoints <= 0, onclick: act(() => allocatePoint(p, k)) }, '+'));
        }),
        h('div', { class: 'lo-stat', title: 'Mobility is fixed: it comes from your race and gear, not stat points' }, h('small', {}, STAT_LABEL.mobility), h('b', {}, fmtStat('mobility', st.mobility))),
        h('div', { class: 'lo-stat' }, h('small', {}, 'Crit'), h('b', {}, fmtStat('critChance', st.critChance))),
        h('button', { class: 'btn small', onclick: act(() => respec(p)) }, 'Reset points (1 gem)'),
      ),
      h('p', { class: 'hint' }, 'Click a mask or artifact on the shelf to put it on. Click it again to take it off.'),
    );
    root.append(room, stats);

  };
  render();
}
