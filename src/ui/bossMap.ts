/** Arena > Bosses: the treasure map on the war table (one difficulty per boss, each stronger than the last) and the wanted poster. */
import { bossWonToday, REPEAT_NOTE, repeatReward } from '../rpg/rewards';
import { BOSSES, BOSS_NODES, BOSSES_PER_PAGE } from '../data/bosses';
import { getItem } from '../data/items';
import type { BossAbilityKind, BossNode } from '../data/types';
import { h } from './dom';
import type { AppCtx } from './context';
import { art, bossPortrait, fightButton, rewardRow, trophyBox, trophyTime } from './arenaParts';
import { uiPic } from './workbenchParts';
import { inkImage } from '../render/inkPortrait';
import { synth } from '../audio/synth';
import tableUrl from '../assets/arena/war-table.svg?url';
import compassUrl from '../assets/arena/compass.svg?url';
import lockUrl from '../assets/arena/ink-lock.svg?url';
import shipUrl from '../assets/arena/ship.svg?url';
import island1 from '../assets/arena/island-1.svg?url';
import island2 from '../assets/arena/island-2.svg?url';
import island3 from '../assets/arena/island-3.svg?url';

const ISLANDS = [island1, island2, island3];

const ABILITY_NAME: Record<BossAbilityKind, string> = {
  summon: 'Calls in minions', heal: 'Heals itself', armor: 'Locks its armor', telegraph_barrage: 'Marks a zone, then bombards it',
  teleport: 'Teleports around the map', poison_rain: 'Poison rain', gale: 'Changes the wind', flood: 'Makes the water rise',
};

export function nodeUnlocked(p: AppCtx['profile'], n: BossNode): boolean {
  if (p.settings.allBosses) return true;
  if (p.level < n.requiredLevel) return false;
  if (!n.requires) return true;
  return (p.progress[n.requires] ?? 0) > 0;
}

/**
 * Where a point of the map (u: 0-1 left to right, v: 0-1 far to near) is on the stage, and how big things are there.
 * The map lies on the table, so its far edge is smaller. Same numbers as in the drawing of the table.
 */
const MAP = { x: 445, w: 772, top: 184, bottom: 642, far: 0.86 };
export function mapPoint(u: number, v: number): { x: number; y: number; s: number } {
  const s = 1 / ((1 - v) / MAP.far + v), eye = MAP.bottom - (MAP.bottom - MAP.top) / (1 - MAP.far);
  return { x: MAP.x + (u - 0.5) * MAP.w * s, y: eye + (MAP.bottom - eye) * s, s };
}

/** Free water for the compass rose and the ship on each sea. */
const DECOR = [{ rose: [0.12, 0.23], ship: [0.71, 0.82] }, { rose: [0.89, 0.8], ship: [0.5, 0.83] }, { rose: [0.89, 0.24], ship: [0.71, 0.82] }];

const arrowSvg = (d: string, shade: string, lit: string) => `<svg viewBox="0 0 92 92" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="#7cc142"/><path d="${shade}" fill="#3f7d4c"/><path d="${d}" fill="none" stroke="#2a1a2e" stroke-width="9"/><path d="${lit}" fill="none" stroke="#d3f58c" stroke-width="6"/></svg>`;
const PREV = arrowSvg('M8 46L48 8V29H84V63H48V84Z', 'M14 52L48 84V63H84V52Z', 'M20 44L41 24');
const NEXT = arrowSvg('M84 46L44 8V29H8V63H44V84Z', 'M78 52L44 84V63H8V52Z', 'M16 37H40');
const CROSS = '<svg viewBox="0 0 90 90" fill="none" stroke-linecap="round"><path d="M14 16L77 75M75 13L15 77" stroke="#f0d9a4" stroke-width="20"/><path d="M14 16L77 75M75 13L15 77" stroke="#c4232f" stroke-width="10"/></svg>';

export function renderBosses(host: HTMLElement, ctx: AppCtx, close: () => void): void {
  const seas = Math.ceil(BOSS_NODES.length / BOSSES_PER_PAGE);
  const beaten = (n: BossNode) => ctx.profile.progress[n.id] ?? 0;
  const isNext = (n: BossNode) => nodeUnlocked(ctx.profile, n) && !beaten(n);
  const current = BOSS_NODES.find(isNext);
  const onSea = (s: number) => BOSS_NODES.slice(s * BOSSES_PER_PAGE, (s + 1) * BOSSES_PER_PAGE);
  let sel = current ?? BOSS_NODES[0];
  let sea = Math.floor(BOSS_NODES.indexOf(sel) / BOSSES_PER_PAGE);

  const turn = (by: number) => {
    sea = Math.min(seas - 1, Math.max(0, sea + by));
    sel = onSea(sea).find(isNext) ?? onSea(sea)[0]; // the next boss to beat there, or the first one
    synth.play('click');
    draw();
  };
  const arrow = (cls: string, label: string, svg: string, by: number) => { const b = h('button', { class: `ar-arrow ${cls}`, title: label, 'aria-label': label, onclick: () => turn(by) }); b.innerHTML = svg; return b; };
  const prev = arrow('', 'Previous sea', PREV, -1), next = arrow('next', 'Next sea', NEXT, 1);
  const map = h('div', { class: 'ar-map' }), label = h('div', { class: 'ar-sea' }), poster = h('div', { class: 'ar-poster' });
  host.append(art('ar-table', tableUrl), map, label, prev, next, poster);

  const at = (u: number, v: number, w: number, hh: number) => { const p = mapPoint(u, v); return `left:${p.x - w / 2}px;top:${p.y - hh / 2}px;width:${w}px;height:${hh}px;transform:scale(${p.s.toFixed(3)})`; };
  const picture = (src: string, u: number, v: number, w: number, hh: number) => { const el = art('ar-decor', src); el.setAttribute('style', at(u, v, w, hh)); return el; };

  const paths = (shown: BossNode[]): SVGSVGElement => {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 1280 720');
    for (const n of shown) {
      const from = shown.find((x) => x.id === n.requires);
      if (!from) continue;
      const pt = (u: number, v: number) => { const q = mapPoint(u, v); return `${q.x.toFixed(1)} ${q.y.toFixed(1)}`; };
      const d = `M${pt(from.x, from.y)}Q${pt((from.x + n.x) / 2 + (from.y - n.y) * 0.08, (from.y + n.y) / 2 + (n.x - from.x) * 0.08)} ${pt(n.x, n.y)}`;
      for (const cls of ['under', beaten(from) ? 'open' : 'shut']) {
        const l = document.createElementNS(NS, 'path');
        l.setAttribute('d', d); l.setAttribute('class', cls);
        svg.append(l);
      }
    }
    return svg;
  };

  const node = (n: BossNode): HTMLElement => {
    const def = BOSSES[n.bossId], times = beaten(n), open = nodeUnlocked(ctx.profile, n), state = times ? 'beaten' : n === current ? 'next' : open ? 'open' : 'locked';
    const b = h('button', {
      class: `ar-node ${state} ${n === sel ? 'on' : ''}`, 'data-boss': n.bossId, 'aria-pressed': String(n === sel), style: at(n.x, n.y, 120, 120),
      title: times ? `Defeated ×${times}` : undefined, 'aria-label': `${def.name}, ${times ? 'defeated' : open ? 'ready to fight' : 'locked'}`,
      onclick: () => { sel = n; synth.play('click'); draw(); },
    }, h('span', { class: 'ar-ring' }), inkImage(bossPortrait(def, 'ar-sketch', 420)), h('span', { class: 'ar-name' }, def.name));
    if (times) { const x = h('span', { class: 'ar-x' }); x.innerHTML = CROSS; b.append(x); }
    if (state === 'locked') b.append(art('ar-lock', lockUrl));
    return b;
  };

  const drawPoster = () => {
    const p = ctx.profile, def = BOSSES[sel.bossId], again = bossWonToday(p, sel.id), mask = getItem(def.maskId)!;
    const before = BOSS_NODES.find((x) => x.id === sel.requires);
    poster.classList.toggle('dense', def.abilities.length > 3);
    poster.replaceChildren(
      h('h2', {}, 'WANTED'),
      h('div', { class: 'ar-who' }, h('div', { class: 'ar-photo' }, bossPortrait(def, '', 420)),
        h('div', {}, h('h3', {}, def.name), h('em', {}, def.title), h('small', {}, `Boss ${BOSS_NODES.indexOf(sel) + 1} of ${BOSS_NODES.length}`), def.noDrown ? h('small', {}, 'Cannot drown') : '')),
      h('h4', {}, 'Abilities'),
      h('ul', { class: def.abilities.length > 3 ? 'two' : '' }, ...def.abilities.map((a) => h('li', {}, ABILITY_NAME[a.kind])),
        h('li', { class: 'wide' }, `Weapons: ${def.weapons.map((w) => getItem(w)?.name).join(', ')}`)),
      h('h4', {}, 'Victory reward'),
      rewardRow(again ? repeatReward(sel.reward) : sel.reward),
      again ? h('small', { class: 'ar-again' }, REPEAT_NOTE) : '',
      trophyBox(mask, `Trophy: ${mask.name}`, mask.passiveEffect?.text ?? mask.description, trophyTime(p, def.maskId)),
      nodeUnlocked(p, sel)
        ? fightButton(ctx, 'boss', () => { close(); ctx.startBattle({ mode: 'boss', bossId: sel.bossId, nodeId: sel.id, difficulty: 'medium', seed: (Math.random() * 1e9) | 0 }); })
        : h('div', { class: 'ar-shut' }, uiPic('ui-lock', ''), p.level < sel.requiredLevel ? `Reach level ${sel.requiredLevel} to unlock.` : `Defeat ${BOSSES[before!.bossId].title} first.`));
    fitPoster(poster);
  };

  const draw = () => {
    const shown = onSea(sea), decor = DECOR[sea % DECOR.length];
    map.replaceChildren(
      picture(compassUrl, decor.rose[0], decor.rose[1], 92, 92), picture(shipUrl, decor.ship[0], decor.ship[1], 88, 90),
      ...shown.map((n, i) => picture(ISLANDS[(i + sea) % ISLANDS.length], n.x, n.y + 0.05, 184, 108)),
      paths(shown), ...shown.map(node));
    label.textContent = `SEA ${sea + 1} OF ${seas}`;
    prev.disabled = sea === 0; next.disabled = sea === seas - 1;
    drawPoster();
  };
  draw();
  void document.fonts?.ready.then(() => { if (poster.isConnected) fitPoster(poster); });
}

/** Bosses with many abilities get smaller letters instead of running off the paper. */
export function fitPoster(el: HTMLElement): void {
  for (let px = 20; px >= 12; px -= 0.5) { el.style.fontSize = `${px}px`; if (el.scrollHeight <= el.clientHeight) return; }
}
