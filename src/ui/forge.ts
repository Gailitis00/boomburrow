/** Workbench > Forge: raise masks and artifacts from +1 to +10 and reroll their bonus rolls. */
import { getItem, ITEMS } from '../data/items';
import { AFFIX_SLOT_TIERS, affixSlots, affixText, canForge, forgedName, forgedStats, forgeReroll, forgeUpgrade, MAX_TIER, REROLL_COST, tierOf, upgradeChance, upgradeCost } from '../rpg/forge';
import { clear, h, toast } from './dom';
import { iconURL } from '../render/icons';
import { coinImg, gemImg, statBlockEl } from './widgets';
import { synth } from '../audio/synth';
import type { AppCtx } from './context';

let selected: string | null = null;

export function renderForge(host: HTMLElement, ctx: AppCtx): void {
  const draw = (flash?: 'ok' | 'fail') => {
    clear(host);
    const p = ctx.profile;
    const items = ITEMS.filter((it) => canForge(p, it.id));
    if (!items.length) {
      host.append(h('p', { class: 'hint wb-lead' }, 'Buy a mask or an artifact in the Shop first. Boss trophies (24h) cannot be forged.'));
      return;
    }
    if (!selected || !canForge(p, selected)) selected = items[0].id;
    const id = selected;
    const it = getItem(id)!;
    const tier = tierOf(p, id);
    const o = p.inventory[id];
    const list = h('div', { class: 'forge-list' }, ...items.map((x) => h('button', { class: `forge-item ${x.id === id ? 'sel' : ''}`, onclick: () => { selected = x.id; draw(); } },
      h('img', { src: iconURL(x, 64), alt: '' }), h('span', {}, x.name), tierOf(p, x.id) ? h('b', { class: 'tier' }, `+${tierOf(p, x.id)}`) : '')));

    const pips = h('div', { class: 'tier-pips' }, ...Array.from({ length: MAX_TIER }, (_, i) => h('span', { class: `pip ${i < tier ? 'on' : ''} ${AFFIX_SLOT_TIERS.includes(i + 1) ? 'slot' : ''}`, title: AFFIX_SLOT_TIERS.includes(i + 1) ? `+${i + 1} opens a bonus slot` : `+${i + 1}` })));
    const side = h('div', { class: `forge-side ${flash ?? ''}` },
      h('img', { class: 'forge-pic', src: iconURL(it, 160), alt: '' }),
      h('h3', {}, forgedName(p, id)), pips,
      it.passiveEffect ? h('div', { class: 'passive' }, it.passiveEffect.text) : '',
    );
    if (tier < MAX_TIER) {
      const next = tier + 1;
      const cost = upgradeCost(tier);
      const chance = upgradeChance(next, o.forgeFails ?? 0);
      const preview = { ...p, inventory: { ...p.inventory, [id]: { ...o, tier: next } } };
      const enough = p.coins >= cost.coins && Object.entries(cost.materials).every(([m, n]) => (p.materials[m] ?? 0) >= n);
      side.append(
        h('div', { class: 'forge-compare' },
          h('div', {}, h('small', {}, `Now (+${tier})`), statBlockEl(forgedStats(p, id))),
          h('div', { class: 'arrow' }, '→'),
          h('div', {}, h('small', {}, `At +${next}`), statBlockEl(forgedStats(preview, id)))),
        AFFIX_SLOT_TIERS.includes(next) ? h('div', { class: 'small forge-note' }, `+${next} opens a new bonus slot with a random bonus.`) : '',
        h('div', { class: 'forge-cost' },
          h('span', { class: p.coins >= cost.coins ? '' : 'no' }, coinImg(18), ` ${cost.coins}`),
          ...Object.entries(cost.materials).map(([m, n]) => h('span', { class: (p.materials[m] ?? 0) >= n ? '' : 'no', title: getItem(m)!.name }, h('img', { src: iconURL(getItem(m)!, 24), alt: '' }), ` ${p.materials[m] ?? 0}/${n}`))),
        h('div', { class: `forge-chance ${chance < 1 ? 'risky' : ''}` }, chance >= 1 ? 'Success: 100%' : `Success: ${Math.round(chance * 100)}%${o.forgeFails ? ` (+${o.forgeFails * 10}% from ${o.forgeFails} failed ${o.forgeFails === 1 ? 'try' : 'tries'})` : ''}`),
        chance < 1 ? h('div', { class: 'small forge-note' }, 'If it fails you lose the coins and materials, never the item or its level.') : '',
        h('button', { class: 'btn big green', disabled: !enough, onclick: () => {
          const r = forgeUpgrade(p, id);
          if (!r.ok) { toast(r.reason, 'bad'); return; }
          ctx.save();
          if (r.success) { synth.play('win'); toast(`${it.name} is now +${r.tier}!`, 'ok'); draw('ok'); }
          else { synth.play('lose'); toast('The forge failed. Your next try is 10% more likely.', 'bad'); draw('fail'); }
        } }, `Forge to +${next}`),
      );
    } else side.append(h('div', { class: 'forge-chance' }, 'Max level: +10'), h('div', { class: 'forge-compare' }, statBlockEl(forgedStats(p, id))));

    const slots = affixSlots(tier);
    const bonus = h('div', { class: 'forge-bonus' }, h('h4', {}, 'Bonus rolls'),
      ...AFFIX_SLOT_TIERS.map((t, i) => {
        const a = o.affixes?.[i];
        if (i >= slots || !a) return h('div', { class: 'affix locked' }, `Opens at +${t}`);
        return h('div', { class: 'affix' }, h('b', {}, affixText(a)),
          h('button', { class: 'btn small', title: `Reroll for ${REROLL_COST.coins} coins and ${REROLL_COST.gems} gems`, disabled: p.coins < REROLL_COST.coins || p.gems < REROLL_COST.gems, onclick: () => {
            const r = forgeReroll(p, id, i);
            if (!r.ok) { toast(r.reason ?? 'Cannot reroll', 'bad'); return; }
            ctx.save(); synth.play('click'); toast(`New bonus: ${affixText(p.inventory[id].affixes![i])}`, 'ok'); draw();
          } }, 'Reroll ', coinImg(14), String(REROLL_COST.coins), ' ', gemImg(14), String(REROLL_COST.gems)));
      }));
    side.append(bonus);
    host.append(h('p', { class: 'hint wb-lead' }, 'Forge masks and artifacts you own up to +10. Each level adds 8% to the item\'s stats. From +5 a try can fail, and every failure makes the next try 10% more likely. Bonus slots open at +3, +6 and +9.'),
      h('div', { class: 'forge' }, list, side));
  };
  draw();
}
