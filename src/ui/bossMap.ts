/** Arena: Bots tab (skirmish) and Bosses tab (boss map: one difficulty per boss, each stronger than the last; winning grants the boss's mask for 24h). */
import { arenaReward, BOSSES, BOSS_NODES, BOSSES_PER_PAGE } from '../data/bosses';
import { getItem } from '../data/items';
import { clear, h, modal, tabs } from './dom';
import { coinImg, gemImg } from './widgets';
import { portraitURL } from '../render/critters';
import { iconURL } from '../render/icons';
import { pirateMapURL } from '../render/pirateMap';
import type { AppCtx } from './context';
import { BATTLE_TOKENS_MAX, BOSS_TOKENS_PER_DAY, fightBlock, mmss, nextTokenIn, refreshTokens } from '../rpg/tokens';
import type { BossNode, Reward } from '../data/types';
import { leaveLobby, renderCoop } from './coopLobby';
import { REPEAT_FACTOR } from '../rpg/rewards';

const ABILITY_NAME: Record<string, string> = {
  summon: 'Calls in minions', heal: 'Heals itself', armor: 'Locks its armor', telegraph_barrage: 'Marks a zone, then bombards it',
  teleport: 'Teleports around the map', poison_rain: 'Poison rain',
};

export function nodeUnlocked(p: AppCtx['profile'], n: BossNode): boolean {
  if (p.settings.allBosses) return true;
  if (p.level < n.requiredLevel) return false;
  if (!n.requires) return true;
  return (p.progress[n.requires] ?? 0) > 0;
}

/** What a boss you already beat pays: half the coins and XP, no gems. */
export function repeatReward(r: Reward): Reward {
  const m: Record<string, number> = {};
  for (const [k, n] of Object.entries(r.materials)) { const x = Math.floor(n * REPEAT_FACTOR); if (x) m[k] = x; }
  return { ...r, coins: Math.round(r.coins * REPEAT_FACTOR), xp: Math.round(r.xp * REPEAT_FACTOR), gems: 0, materials: m };
}

function rewardEl(r: Reward): HTMLElement {
  return h('div', { class: 'reward-line' },
    h('span', {}, coinImg(16), String(r.coins)),
    h('span', {}, `${r.xp} XP`),
    r.gems ? h('span', {}, gemImg(16), String(r.gems)) : '',
    r.drop ? h('span', { class: 'drop', title: `${Math.round(r.drop.chance * 100)}% drop chance` }, h('img', { src: iconURL(getItem(r.drop.itemId)!, 22), alt: '' }), `${Math.round(r.drop.chance * 100)}%`) : '');
}

function trophyEl(maskId: string, p: AppCtx['profile']): HTMLElement {
  const it = getItem(maskId)!;
  const exp = p.inventory[maskId]?.expiresAt;
  const left = exp && exp > Date.now() ? `Owned: ${Math.floor((exp - Date.now()) / 3600_000)}h ${Math.floor(((exp - Date.now()) % 3600_000) / 60_000)}m left` : 'Worn for 24 hours after victory';
  return h('div', { class: 'trophy' }, h('img', { src: iconURL(it, 96), alt: '' }), h('div', {}, h('b', {}, `Trophy: ${it.name}`), h('small', {}, it.passiveEffect?.text ?? it.description), h('small', { class: 'timer' }, left)));
}

/** Boss and battle token counters at the top of the arena (the refill timer ticks live). */
function tokensBar(ctx: AppCtx): { el: HTMLElement; stop: () => void } {
  const el = h('div', { class: 'tokens-bar' });
  const draw = () => {
    const p = ctx.profile;
    const t = refreshTokens(p);
    const next = nextTokenIn(p);
    clear(el);
    el.append(
      h('div', { class: `token boss ${t.boss ? '' : 'empty'}`, title: `One boss win a day (${BOSS_TOKENS_PER_DAY} new token every day). Losing a boss fight does not use it.` },
        h('span', { class: 'tk-ico' }, '☠'), h('span', {}, 'Boss tokens'), h('b', {}, String(t.boss))),
      h('div', { class: `token battle ${t.battle ? '' : 'empty'}`, title: `Every fight costs 1. One comes back every 15 minutes, up to ${BATTLE_TOKENS_MAX}.${next ? ` Next one in ${mmss(next)}.` : ''}` },
        h('span', { class: 'tk-ico' }, '⚔'), h('span', {}, 'Battle tokens'), h('b', {}, String(t.battle))),
      h('div', { class: `token coop ${t.coop ? '' : 'empty'}`, title: 'One co-op boss win a day. Losing does not use it.' },
        h('span', { class: 'tk-ico' }, '⚭'), h('span', {}, 'Co-op tokens'), h('b', {}, String(t.coop ?? 0))),
    );
  };
  draw();
  const iv = window.setInterval(draw, 1000);
  return { el, stop: () => window.clearInterval(iv) };
}

/** Fight button that is blocked (with the reason) when there aren't enough tokens. */
function fightButton(ctx: AppCtx, mode: 'arena' | 'boss', go: () => void): HTMLElement {
  const why = fightBlock(ctx.profile, mode);
  return h('div', { class: 'fight-wrap' },
    h('button', { class: 'btn big green', disabled: !!why, onclick: (e: Event) => { e.stopPropagation(); if (!fightBlock(ctx.profile, mode)) go(); } }, 'Fight'),
    why ? h('div', { class: 'fight-block' }, why) : h('div', { class: 'small center' }, mode === 'boss' ? 'Costs 1 battle token. A win uses your boss token for today.' : 'Costs 1 battle token.'));
}

export function openArena(ctx: AppCtx, start: 'bots' | 'bosses' | 'coop' = 'bots'): void {
  const bar = tokensBar(ctx);
  const m = modal('Arena', () => { bar.stop(); leaveLobby(); ctx.refresh(); }, 'bossmap');
  m.body.append(bar.el);
  tabs(m.body, [['bots', 'Bots'], ['bosses', 'Bosses'], ['coop', 'Co-op']], start, (id, panel) => (id === 'bots' ? renderBots(panel, ctx, m.close) : id === 'bosses' ? renderBosses(panel, ctx, m.close) : renderCoop(panel, ctx, m.close)));
}

function renderBosses(host: HTMLElement, ctx: AppCtx, close: () => void): void {
  const m = { close };
  const map = h('div', { class: 'map' });
  const side = h('div', { class: 'map-side' });
  const pages = Math.ceil(BOSS_NODES.length / BOSSES_PER_PAGE);
  const prev = h('button', { class: 'map-arrow left', title: 'Previous sea', onclick: () => { page = Math.max(0, page - 1); pickOnPage(); render(); } }, '❮');
  const next = h('button', { class: 'map-arrow right', title: 'Next sea', onclick: () => { page = Math.min(pages - 1, page + 1); pickOnPage(); render(); } }, '❯');
  const pageLbl = h('div', { class: 'map-page' });
  host.append(h('div', { class: 'map-split' }, h('div', { class: 'map-wrap' }, map, prev, next, pageLbl), side));
  let sel = BOSS_NODES.find((n) => nodeUnlocked(ctx.profile, n) && !(ctx.profile.progress[n.id] ?? 0)) ?? BOSS_NODES[0];
  let page = Math.floor(BOSS_NODES.indexOf(sel) / BOSSES_PER_PAGE);
  /** after turning the page, select the next boss to beat there (or the first one) */
  const pickOnPage = () => {
    const onPage = BOSS_NODES.slice(page * BOSSES_PER_PAGE, (page + 1) * BOSSES_PER_PAGE);
    sel = onPage.find((n) => nodeUnlocked(ctx.profile, n) && !(ctx.profile.progress[n.id] ?? 0)) ?? onPage[0];
  };

  const render = () => {
    const p = ctx.profile;
    clear(map);
    const shown = BOSS_NODES.slice(page * BOSSES_PER_PAGE, (page + 1) * BOSSES_PER_PAGE);
    map.style.backgroundImage = `url(${pirateMapURL(shown, 1100, 680, page)})`;
    prev.disabled = page === 0; next.disabled = page === pages - 1;
    pageLbl.textContent = `Sea ${page + 1} of ${pages}`;
    // path lines
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.classList.add('paths');
    for (const n of shown) {
      if (!n.requires) continue;
      const a = shown.find((x) => x.id === n.requires);
      if (!a) continue;
      const l = document.createElementNS(svgNS, 'path');
      const mx = (a.x + n.x) * 50 + (a.y - n.y) * 8, my = (a.y + n.y) * 50 + (n.x - a.x) * 8;
      l.setAttribute('d', `M ${a.x * 100} ${a.y * 100} Q ${mx} ${my} ${n.x * 100} ${n.y * 100}`);
      l.setAttribute('class', (p.progress[n.requires] ?? 0) > 0 ? 'open' : 'locked');
      svg.append(l);
    }
    map.append(svg);
    for (const n of shown) {
      const def = BOSSES[n.bossId];
      const open = nodeUnlocked(p, n);
      const beaten = p.progress[n.id] ?? 0;
      map.append(h('button', {
        class: `node ${open ? '' : 'locked'} ${sel.id === n.id ? 'sel' : ''}`, style: `left:${n.x * 100}%;top:${n.y * 100}%`,
        onclick: () => { sel = n; render(); },
      }, h('img', { src: portraitURL({ body: def.body, belly: def.belly, species: def.species, size: 22, mask: def.maskId }, 72), alt: '' }),
        h('span', { class: 'node-name' }, def.name), beaten ? h('span', { class: 'x-mark', title: `Defeated ×${beaten}` }, '✕') : '',
        open ? '' : h('span', { class: 'lock' }, '🔒')));
    }
    // side
    clear(side);
    const def = BOSSES[sel.bossId];
    const open = nodeUnlocked(p, sel);
    const reqNode = sel.requires ? BOSS_NODES.find((x) => x.id === sel.requires) : null;
    side.append(
      h('img', { class: 'boss-portrait', src: portraitURL({ body: def.body, belly: def.belly, species: def.species, size: 22, mask: def.maskId }, 140), alt: '' }),
      h('h2', {}, def.name), h('div', { class: 'subtitle' }, def.title),
      h('div', { class: 'small center' }, `Boss ${BOSS_NODES.indexOf(sel) + 1} of ${BOSS_NODES.length}${def.noDrown ? ' · Cannot drown' : ''}`),
      h('h4', {}, 'Abilities'),
      h('ul', { class: 'abilities' }, ...def.abilities.map((a) => h('li', {}, ABILITY_NAME[a.kind] ?? a.kind)), h('li', {}, `Weapons: ${def.weapons.map((w) => getItem(w)?.name).join(', ')}`)),
      h('h4', {}, 'Victory reward'),
      rewardEl((p.progress[sel.id] ?? 0) ? repeatReward(sel.reward) : sel.reward),
      (p.progress[sel.id] ?? 0) ? h('div', { class: 'small center repeat-note' }, 'Already beaten: half coins and XP, no gems. The mask is the same.') : '',
      trophyEl(def.maskId, p),
      open
        ? fightButton(ctx, 'boss', () => { m.close(); ctx.startBattle({ mode: 'boss', bossId: sel.bossId, nodeId: sel.id, difficulty: 'medium', seed: (Math.random() * 1e9) | 0 }); })
        : h('div', { class: 'locked-msg' }, p.level < sel.requiredLevel ? `Reach level ${sel.requiredLevel} to unlock.` : `Defeat ${BOSSES[reqNode!.bossId].title} first.`),
    );
  };
  render();
}

/** How many bots you face is rolled for each fight: Easy 1-2, Medium 2, Hard 2-3. */
export const BOT_COUNTS: Record<'easy' | 'medium' | 'hard', [number, number]> = { easy: [1, 2], medium: [2, 2], hard: [2, 3] };
export const rollBots = (d: 'easy' | 'medium' | 'hard', rnd = Math.random): number => { const [lo, hi] = BOT_COUNTS[d]; return lo + Math.floor(rnd() * (hi - lo + 1)); };

function renderBots(host: HTMLElement, ctx: AppCtx, close: () => void): void {
  type D = 'easy' | 'medium' | 'hard';
  let diff: D | null = null;
  const info: Record<D, { name: string; text: string }> = {
    easy: { name: 'Easy', text: 'Bots aim loosely and carry a basic kit.' },
    medium: { name: 'Medium', text: 'Steadier aim, mortars and medkits.' },
    hard: { name: 'Hard', text: 'Sharp shooters with snipers and poison.' },
  };
  const body = h('div', { class: 'bot-boxes' });
  host.append(body);
  const render = () => {
    clear(body);
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const on = diff === d;
      const [lo, hi] = BOT_COUNTS[d];
      const look = { body: { easy: '#c8a070', medium: '#8a9aa8', hard: '#7a3a2a' }[d], belly: '#ffffff', species: 'burrower' as const, size: 15, mask: d === 'hard' ? 'horned_helm' : d === 'medium' ? 'gas_mask' : undefined };
      const count = lo === hi ? `${lo} bots` : `${lo} or ${hi} bots (random)`;
      body.append(h('div', { class: `bot-box ${d} ${on ? 'on' : ''}`, onclick: () => { diff = d; render(); } },
        h('div', { class: 'bot-title' }, info[d].name),
        h('img', { class: 'bot-portrait', src: portraitURL(look, 150), alt: '' }),
        h('p', { class: 'small' }, info[d].text),
        h('div', { class: 'bot-count' }, count),
        on ? h('div', { class: 'bot-sel' },
          h('div', { class: 'win-reward' }, h('small', {}, lo === hi ? 'Reward for winning' : `Reward for winning (${lo} bots; more with ${hi})`), rewardEl(arenaReward(d, lo))),
          fightButton(ctx, 'arena', () => { close(); ctx.startBattle({ mode: 'arena', difficulty: d, bots: rollBots(d), seed: (Math.random() * 1e9) | 0 }); }),
        ) : h('div', { class: 'bot-pick' }, 'Select'),
      ));
    }
  };
  render();
}
