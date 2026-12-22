/** Shop: buy-only. No rarity, no ammo, no selling: items unlock permanently and better (pricier) items allow more uses per battle. */
import type { Item } from '../data/types';
import { ITEMS, isWeapon, maxUses, priceGrade, priceValue, startUses, SUBCATEGORY_LABEL } from '../data/items';
import { buy, buyState, canBuyMoreUses, compareEquip, equip, usesText } from '../rpg/shop';
import { owns, weaponUses } from '../rpg/progression';
import { clear, h, modal, toast } from './dom';
import { costEl, damageEl, damageText, fmtStat, hideTip, itemCard, showTip, statBlockEl, STAT_LABEL } from './widgets';
import { iconURL } from '../render/icons';
import type { AppCtx } from './context';
import { synth } from '../audio/synth';

type Tab = 'close_range' | 'special' | 'long_range' | 'mask' | 'artifact';
const TABS: [Tab, string][] = [['close_range', SUBCATEGORY_LABEL.close_range], ['special', SUBCATEGORY_LABEL.special], ['long_range', SUBCATEGORY_LABEL.long_range], ['mask', 'Masks'], ['artifact', 'Artifacts']];

export function openShop(ctx: AppCtx, startTab: Tab = 'close_range'): void {
  const m = modal('Shop', () => { hideTip(); ctx.refresh(); }, 'shop');
  let tab: Tab = startTab;
  let selected: string | null = null;
  const tabs = h('div', { class: 'tabs' });
  const grid = h('div', { class: 'grid' });
  const detail = h('div', { class: 'detail' });
  m.body.append(tabs, h('div', { class: 'shop-split' }, grid, detail),
    h('p', { class: 'hint' }, 'Purchases are permanent. Better items cost more and can be used more times per battle. Materials cannot be bought: find them in supply crates during fights.'));

  const itemsFor = (t: Tab): Item[] => ITEMS.filter((i) => !i.shopHidden && (i.category === 'weapon' ? i.subCategory === t : i.category === t)).sort((a, b) => priceValue(a) - priceValue(b));

  const compareEl = (it: Item): HTMLElement | null => {
    const cmp = compareEquip(ctx.profile, it.id);
    if (!cmp.length) return null;
    return h('div', { class: 'compare' }, h('div', { class: 'compare-h' }, 'Equipped → With this'),
      ...cmp.map((r) => h('div', { class: `crow ${r.after > r.before ? 'up' : 'down'}` }, h('span', {}, STAT_LABEL[r.key] ?? r.key), h('span', {}, `${fmtStat(r.key, r.before)} → ${fmtStat(r.key, r.after)}`))));
  };

  const render = () => {
    const p = ctx.profile;
    clear(tabs);
    for (const [t, label] of TABS) tabs.append(h('button', { class: `tab ${tab === t ? 'on' : ''}`, onclick: () => { tab = t; selected = null; render(); } }, label));
    clear(grid);
    for (const it of itemsFor(tab)) {
      const have = owns(p, it.id);
      const more = canBuyMoreUses(p, it);
      const badge = isWeapon(it) ? (it.weapon.uses === -1 ? '∞' : have ? `${weaponUses(p, it.id)}/${maxUses(it)}` : `×${startUses(it)}`) : undefined;
      const card = itemCard(it, p, { badge, owned: (have && !more) || buyState(p, it) === 'upgraded', selected: selected === it.id, showCost: true, onclick: () => { selected = it.id; synth.play('click'); render(); } });
      card.addEventListener('mousemove', (e) => {
        const c = compareEl(it);
        showTip(e, h('div', {}, h('b', {}, it.name), h('div', { class: 'small' }, it.description), damageEl(it), statBlockEl(it.stats), c ?? ''));
      });
      card.addEventListener('mouseleave', hideTip);
      grid.append(card);
    }
    clear(detail);
    const it = ITEMS.find((i) => i.id === selected) ?? itemsFor(tab)[0];
    if (!it) return;
    selected = it.id;
    const have = owns(p, it.id);
    const st = buyState(p, it);
    const w = it.weapon;
    const weaponRows: [string, string][] = w ? [
      ['Uses per battle', w.uses === -1 ? 'Unlimited' : maxUses(it) === 1 ? '1 (maximum)' : have ? `${weaponUses(p, it.id)} of ${maxUses(it)} (each purchase adds 1)` : `${startUses(it)} with the first purchase, +1 for each extra (up to ${maxUses(it)})`],
      ['Damage', damageText(it)],
      ['Blast radius', w.radius ? `${w.radius}px` : '-'],
      ['Wind effect', w.windFactor ? `${Math.round(w.windFactor * 100)}%` : 'none'],
      ['Ends turn', w.endsTurn ? 'Yes' : 'No'],
      ...(w.status ? [['Effect', `${w.status.id} (${w.status.turns} turn${w.status.turns > 1 ? 's' : ''})`] as [string, string]] : []),
      ...(w.cluster ? [['Bomblets', `${w.cluster.count} × ${w.cluster.damage}`] as [string, string]] : []),
      ...(w.chain ? [['Chain lightning', `${w.chain.damage} within ${w.chain.range}px`] as [string, string]] : []),
    ] : [];
    const equipped = p.loadout.mask === it.id || p.loadout.artifact === it.id || p.loadout.quickBar.includes(it.id);
    const more = canBuyMoreUses(p, it);
    const btnLabel = { ok: more ? `Buy +1 use (${weaponUses(p, it.id)}/${maxUses(it)})` : 'Buy', level: `Requires level ${it.requiredLevel}`, funds: 'Not enough coins', owned: isWeapon(it) && it.weapon.uses !== -1 ? `Maxed (${maxUses(it)}/${maxUses(it)})` : 'Owned', hidden: 'Not for sale', upgraded: 'Upgraded at the Workbench' }[st];
    detail.append(
      h('div', { class: 'detail-head' }, h('img', { src: iconURL(it, 192), alt: '' }),
        h('div', {}, h('h2', {}, it.name), h('div', { class: 'grade-line' }, it.category === 'weapon' ? `${priceGrade(it)} · ${usesText(it, p)} per battle` : it.category === 'mask' ? 'Mask (worn)' : 'Artifact (held in hand)'), h('p', {}, it.description))),
      statBlockEl(it.stats),
      it.passiveEffect ? h('div', { class: 'passive' }, it.passiveEffect.text) : '',
      weaponRows.length ? h('table', { class: 'wstats' }, ...weaponRows.map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', {}, b)))) : '',
      compareEl(it) ?? '',
      have && !more ? '' : h('div', { class: 'price' }, more ? 'Price for +1 use: ' : 'Price: ', costEl(it.cost, p)),
      h('div', { class: 'btn-row' },
        h('button', { class: `btn ${st === 'ok' ? 'primary' : ''}`, disabled: st !== 'ok', onclick: () => {
          const r = buy(p, it.id); toast(r.msg, r.ok ? 'ok' : 'bad'); if (r.ok) { synth.play('heal'); ctx.save(); } render(); ctx.refresh();
        } }, btnLabel),
        have && !equipped ? h('button', { class: 'btn', onclick: () => { const r = equip(p, it.id); toast(r.msg, r.ok ? 'ok' : 'bad'); ctx.save(); render(); } }, it.category === 'weapon' ? 'Add to quick bar' : it.category === 'mask' ? 'Wear' : 'Hold') : '',
        equipped ? h('span', { class: 'small' }, 'Equipped') : '',
      ),
    );
  };
  render();
}
