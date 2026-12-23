/** Small pieces shared by the three Arena tabs: pictures, rewards, the fight button and its blocked state. */
import { h } from './dom';
import { uiPic } from './workbenchParts';
import type { AppCtx } from './context';
import type { BossDef, Item, Profile, Reward } from '../data/types';
import { portraitURL } from '../render/critters';
import { iconURL, maskURL } from '../render/icons';
import { getItem } from '../data/items';
import { fightBlock, type FightMode } from '../rpg/tokens';
import { REPEAT_FACTOR } from '../rpg/rewards';
import starUrl from '../assets/races/icons/star.svg?url';
import mannequinUrl from '../assets/wardrobe/mannequin.svg?url';

export const art = (cls: string, src: string): HTMLImageElement => h('img', { class: cls, src, alt: '', draggable: 'false' });

export const bossPortrait = (def: BossDef, cls: string, px = 280): HTMLImageElement =>
  art(cls, portraitURL({ body: def.body, belly: def.belly, species: def.species, size: 22, mask: def.maskId }, px));

/** What a boss you already beat pays: half the coins and XP, no gems. */
export function repeatReward(r: Reward): Reward {
  const m: Record<string, number> = {};
  for (const [k, n] of Object.entries(r.materials)) { const x = Math.floor(n * REPEAT_FACTOR); if (x) m[k] = x; }
  return { ...r, coins: Math.round(r.coins * REPEAT_FACTOR), xp: Math.round(r.xp * REPEAT_FACTOR), gems: 0, materials: m };
}

export function rewardRow(r: Reward): HTMLElement {
  return h('div', { class: 'ar-reward' },
    h('span', { title: 'Coins' }, uiPic('ui-coin', ''), r.coins.toLocaleString('en-US')),
    h('span', { title: 'Experience' }, art('', starUrl), `${r.xp.toLocaleString('en-US')} XP`),
    r.gems ? h('span', { title: 'Gems' }, uiPic('ui-gem', ''), String(r.gems)) : '',
    r.drop ? h('span', { title: `${getItem(r.drop.itemId)!.name}: ${Math.round(r.drop.chance * 100)}% drop chance` }, art('', iconURL(getItem(r.drop.itemId)!, 64)), `${Math.round(r.drop.chance * 100)}%`) : '',
    ...Object.entries(r.materials).map(([m, n]) => h('span', { title: getItem(m)?.name ?? m }, art('', iconURL(getItem(m)!, 64)), `×${n}`)));
}

/** A mask on a mannequin head next to a few lines of text. */
export function trophyBox(mask: Item, title: string, ...lines: string[]): HTMLElement {
  return h('div', { class: 'ar-trophy' },
    h('div', { class: 'ar-head' }, art('', mannequinUrl), art('', maskURL(mask, 280))),
    h('div', {}, h('b', {}, title), ...lines.filter(Boolean).map((t, i) => h('small', { class: i ? 'late' : '' }, t))));
}

/** "Owned: 23h 30m left" while you have the boss's mask, otherwise what you get. */
export function trophyTime(p: Profile, maskId: string, now = Date.now()): string {
  const left = (p.inventory[maskId]?.expiresAt ?? 0) - now;
  return left > 0 ? `Owned: ${Math.floor(left / 3600_000)}h ${Math.floor((left % 3600_000) / 60_000)}m left` : 'Worn for 24 hours after victory';
}

/** The reason a fight can't start. The Arena keeps its countdown running (see openArena). */
export const whyNote = (why: string, mode: FightMode): HTMLElement => h('div', { class: 'ar-why', 'data-mode': mode }, why);

/** Red fight button with its cost, or greyed out with the reason when there aren't enough tokens. */
export function fightButton(ctx: AppCtx, mode: 'arena' | 'boss', go: () => void): HTMLElement {
  const why = fightBlock(ctx.profile, mode);
  return h('div', { class: 'ar-fight' },
    h('button', { class: 'ar-btn red', disabled: !!why, onclick: () => { if (!fightBlock(ctx.profile, mode)) go(); } }, 'FIGHT'),
    why ? whyNote(why, mode) : h('div', { class: 'ar-cost' }, mode === 'boss' ? 'Costs 1 battle token. A win uses your boss token for today.' : 'Costs 1 battle token.'));
}
