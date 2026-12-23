/** Workbench > Forge: raise masks and artifacts from +1 to +10 and reroll their bonus rolls. */
import { getItem, ITEMS } from '../data/items';
import type { Item, StatBlock } from '../data/types';
import { AFFIX_SLOT_TIERS, affixSlots, affixText, canForge, forgedName, forgedStats, forgeReroll, forgeUpgrade, MAX_TIER, REROLL_COST, tierOf, upgradeChance, upgradeCost } from '../rpg/forge';
import { h, toast } from './dom';
import { fmtStat, STAT_LABEL } from './widgets';
import { benchCard, benchIcon, itemTip, uiPic, withTip } from './workbenchParts';
import { synth } from '../audio/synth';
import type { AppCtx } from './context';

type Row = (items: { it: Item; badge?: string }[], selected: string, pick: (id: string) => void) => void;
let selected: string | null = null;

const statLines = (s: StatBlock) => Object.entries(s).filter(([, v]) => v).map(([k, v]) => h('div', {}, `${STAT_LABEL[k] ?? k} `, h('b', {}, fmtStat(k, v as number, true))));

/** Fills the Workbench paper. `redraw` draws the whole screen again (the counters change too), `row` adds the item row. */
export function renderForge(paper: HTMLElement, ctx: AppCtx, redraw: () => void, row: Row): void {
  const p = ctx.profile;
  const items = ITEMS.filter((it) => canForge(p, it.id));
  if (!items.length) {
    paper.append(h('h2', { class: 'wbs-title' }, 'Forge'), h('p', { class: 'wbs-hint middle' }, 'Buy a mask or an artifact in the Shop first. Boss trophies (24h) cannot be forged.'));
    return;
  }
  if (!selected || !canForge(p, selected)) selected = items[0].id;
  const id = selected;
  const it = getItem(id)!;
  const tier = tierOf(p, id);
  const o = p.inventory[id];

  const card = benchCard(it, { tip: () => itemTip(it) });
  const pips = h('div', { class: 'wbs-pips' }, ...Array.from({ length: MAX_TIER }, (_, i) => h('i', { class: `${i < tier ? 'on' : ''} ${AFFIX_SLOT_TIERS.includes(i + 1) ? 'slot' : ''}`, title: AFFIX_SLOT_TIERS.includes(i + 1) ? `+${i + 1} opens a bonus slot` : `+${i + 1}` })));
  const middle = h('div', { class: 'wbs-forge-mid' });
  if (tier < MAX_TIER) {
    const next = tier + 1;
    const cost = upgradeCost(tier);
    const chance = upgradeChance(next, o.forgeFails ?? 0);
    const after = { ...p, inventory: { ...p.inventory, [id]: { ...o, tier: next } } };
    const mats = Object.entries(cost.materials);
    const enough = p.coins >= cost.coins && mats.every(([m, n]) => (p.materials[m] ?? 0) >= n);
    const odds = h('div', { class: `wbs-chance ${chance < 1 ? 'risky' : ''}` }, `Success ${Math.round(chance * 100)}%`);
    if (chance < 1) withTip(odds, () => h('div', {}, `If it fails you lose the coins and resources, never the item or its level. Every failure adds 10% to the next try${o.forgeFails ? ` (${o.forgeFails} so far)` : ''}.`));
    middle.append(
      h('div', { class: 'wbs-compare' }, h('div', {}, h('small', {}, `+${tier}`), ...statLines(forgedStats(p, id))), h('span', {}, '→'), h('div', { class: 'after' }, h('small', {}, `+${next}`), ...statLines(forgedStats(after, id)))),
      h('div', { class: 'wbs-mats' }, ...mats.map(([m, n]) => {
        const x = getItem(m)!, have = p.materials[m] ?? 0;
        const el = h('span', { class: have >= n ? '' : 'no' }, h('img', { src: benchIcon(x), alt: x.name }), `${have}/${n}`);
        withTip(el, () => itemTip(x));
        return el;
      })),
      odds,
      h('button', { class: 'wbs-btn wbs-forge-btn', disabled: !enough, onclick: () => {
        const r = forgeUpgrade(p, id);
        if (!r.ok) { toast(r.reason, 'bad'); return; }
        ctx.save();
        if (r.success) { synth.play('win'); toast(`${it.name} is now +${r.tier}!`, 'ok'); }
        else { synth.play('lose'); toast('The forge failed. Your next try is 10% more likely.', 'bad'); }
        redraw();
      } }, h('span', {}, 'FORGE'), uiPic('ui-coin'), h('b', {}, cost.coins.toLocaleString('en-US'))));
  } else middle.append(h('div', { class: 'wbs-compare' }, h('div', {}, h('small', {}, `+${tier}`), ...statLines(forgedStats(p, id)))), h('div', { class: 'wbs-chance' }, 'Max level'));

  const slots = affixSlots(tier);
  const bonus = h('div', { class: 'wbs-bonus' }, ...AFFIX_SLOT_TIERS.map((t, i) => {
    const a = o.affixes?.[i];
    if (i >= slots || !a) return h('div', { class: 'wbs-affix locked' }, uiPic('ui-lock'), `Bonus at +${t}`);
    return h('div', { class: 'wbs-affix' }, h('span', {}, affixText(a)),
      h('button', { class: 'wbs-btn wbs-reroll', title: `Swap this bonus for a random new one: ${REROLL_COST.coins} coins and ${REROLL_COST.gems} gems`, disabled: p.coins < REROLL_COST.coins || p.gems < REROLL_COST.gems, onclick: () => {
        const r = forgeReroll(p, id, i);
        if (!r.ok) { toast(r.reason ?? 'Cannot reroll', 'bad'); return; }
        ctx.save(); synth.play('click'); toast(`New bonus: ${affixText(p.inventory[id].affixes![i])}`, 'ok'); redraw();
      } }, 'REROLL', uiPic('ui-coin'), h('b', {}, String(REROLL_COST.coins)), uiPic('ui-gem'), h('b', {}, String(REROLL_COST.gems))));
  }));
  paper.append(h('h2', { class: 'wbs-title' }, `Forge: ${forgedName(p, id)}`), h('div', { class: 'wbs-forge' }, h('div', { class: 'wbs-forge-item' }, card, pips), middle, bonus));
  row(items.map((x) => ({ it: x, badge: tierOf(p, x.id) ? `+${tierOf(p, x.id)}` : undefined })), id, (x) => { selected = x; redraw(); });
}
