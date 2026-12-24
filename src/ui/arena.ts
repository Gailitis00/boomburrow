/**
 * Arena: a full screen of its own, in layers on one stage that is scaled to the window: the hall inside the castle (SVG,
 * the same behind every tab), then the tab's own drawings (gates, war table and map, or the co-op boards), the characters,
 * and in HTML the header, tokens, tab signs, texts and buttons. Bots are here; Bosses are in bossMap.ts, Co-op in coopLobby.ts.
 */
import { arenaReward } from '../data/bosses';
import { h } from './dom';
import type { AppCtx } from './context';
import { portraitURL } from '../render/critters';
import { BATTLE_TOKENS_MAX, BOSS_TOKENS_PER_DAY, fightBlock, mmss, nextTokenIn, refreshTokens, type FightMode } from '../rpg/tokens';
import { art, fightButton, rewardRow } from './arenaParts';
import { renderBosses } from './bossMap';
import { openMapPicker } from './mapPicker';
import { leaveLobby, renderCoop } from './coopLobby';
import { synth } from '../audio/synth';
import castleUrl from '../assets/arena/castle.svg?url';
import roomUrl from '../assets/arena/room.svg?url';
import bossTokenUrl from '../assets/arena/token-boss.svg?url';
import battleTokenUrl from '../assets/arena/token-battle.svg?url';
import coopTokenUrl from '../assets/arena/token-coop.svg?url';
import passageLeft from '../assets/arena/gate-left-back.svg?url';
import passageMiddle from '../assets/arena/gate-middle-back.svg?url';
import passageRight from '../assets/arena/gate-right-back.svg?url';
import portcullisUrl from '../assets/arena/portcullis.svg?url';
import archUrl from '../assets/arena/gate-frame.svg?url';
import signUrl from '../assets/arena/gate-sign.svg?url';
import shieldEasy from '../assets/arena/shield-easy.svg?url';
import shieldMedium from '../assets/arena/shield-medium.svg?url';
import shieldHard from '../assets/arena/shield-hard.svg?url';
import clothEasy from '../assets/arena/cloth-easy.svg?url';
import clothMedium from '../assets/arena/cloth-medium.svg?url';
import clothHard from '../assets/arena/cloth-hard.svg?url';

export type ArenaTab = 'bots' | 'bosses' | 'coop';
const TABS: [ArenaTab, string][] = [['bots', 'BOTS'], ['bosses', 'BOSSES'], ['coop', 'CO-OP']];
const CROSS = '<svg viewBox="0 0 28 28" fill="none" stroke-linecap="round"><path d="M5 5L23 23M23 5L5 23" stroke="#2a1a2e" stroke-width="12"/><path d="M5 5L23 23M23 5L5 23" stroke="#fff" stroke-width="6"/></svg>';

export function openArena(ctx: AppCtx, start: ArenaTab = 'bots'): void {
  let tab = start;
  const tokens = h('div', { class: 'ar-tokens' }), signs = h('div', { class: 'ar-tabs', role: 'tablist' }), panel = h('div', { class: 'ar-panel' });
  const closeButton = h('button', { class: 'wbs-close', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => close() });
  closeButton.innerHTML = CROSS;
  const stage = h('div', { class: 'wbs ar' },
    art('wbs-room', roomUrl), panel,
    h('header', { class: 'home-bar' }, art('home-bar-pic', castleUrl), h('h1', {}, 'ARENA')),
    signs, tokens, closeButton);
  const root = h('div', { class: 'wbs-screen ar-screen', role: 'dialog', 'aria-label': 'Arena' }, stage);

  // ---- window ----
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.min(W / 1280, H / 720), x = (W - 1280 * s) / 2, y = (H - 720 * s) / 2;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    // the window's edges in stage units: the header reaches them
    for (const [k, v] of Object.entries({ left: -x / s, top: -y / s, right: 1280 - (W - x) / s })) stage.style.setProperty(`--${k}`, `${v}px`);
  };
  const esc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    const maps = stage.querySelector('.mp');
    if (maps) maps.remove(); else close();
  };
  const close = () => {
    window.clearInterval(clock); root.remove();
    window.removeEventListener('resize', fit); document.removeEventListener('keydown', esc, true);
    leaveLobby(); ctx.refresh();
  };

  // ---- tokens ----
  const drawTokens = () => {
    const p = ctx.profile, t = refreshTokens(p), next = nextTokenIn(p);
    const counter = (src: string, name: string, n: number, title: string) =>
      h('div', { class: n ? '' : 'empty', title: `${name} tokens. ${title}`, 'aria-label': `${name} tokens: ${n}` }, art('', src), h('small', {}, name), h('b', {}, String(n)));
    tokens.replaceChildren(
      counter(bossTokenUrl, 'Boss', t.boss, `One boss win a day (${BOSS_TOKENS_PER_DAY} new token every day). Losing a boss fight does not use it.`),
      counter(battleTokenUrl, 'Battle', t.battle, `Every fight costs 1. One comes back every 15 minutes, up to ${BATTLE_TOKENS_MAX}.${next ? ` Next one in ${mmss(next)}.` : ''}`),
      counter(coopTokenUrl, 'Co-op', t.coop ?? 0, 'One co-op boss win a day. Losing does not use it.'));
  };
  const clock = window.setInterval(() => {
    drawTokens();
    for (const el of panel.querySelectorAll<HTMLElement>('.ar-why')) {
      const why = fightBlock(ctx.profile, el.dataset.mode as FightMode);
      if (!why) { drawPanel(); return; } // a token came back
      el.textContent = why;
    }
  }, 1000);

  // ---- tabs ----
  const drawPanel = () => {
    panel.replaceChildren();
    (tab === 'bots' ? renderBots : tab === 'bosses' ? renderBosses : renderCoop)(panel, ctx, close);
  };
  const draw = () => {
    signs.replaceChildren(...TABS.map(([id, label]) => h('button', {
      class: `sp-tab ${id === tab ? 'on' : ''}`, role: 'tab', 'data-tab': id, 'aria-selected': String(id === tab),
      onclick: () => { if (id === tab) return; tab = id; synth.play('click'); draw(); },
    }, label)));
    drawPanel();
  };

  document.getElementById('ui')!.append(root);
  window.addEventListener('resize', fit);
  document.addEventListener('keydown', esc, true);
  fit();
  drawTokens();
  draw();
}

// ---- Bots ----

type Difficulty = 'easy' | 'medium' | 'hard';
/** How many bots you face is rolled for each fight: Easy 1-2, Medium 2, Hard 2-3. */
export const BOT_COUNTS: Record<Difficulty, [number, number]> = { easy: [1, 2], medium: [2, 2], hard: [2, 3] };
export const rollBots = (d: Difficulty, rnd = Math.random): number => { const [lo, hi] = BOT_COUNTS[d]; return lo + Math.floor(rnd() * (hi - lo + 1)); };

const GATES: { id: Difficulty; name: string; text: string; body: string; mask?: string; passage: string; shield: string; cloth: string }[] = [
  { id: 'easy', name: 'EASY', text: 'Bots aim loosely and carry a basic kit.', body: '#c8a070', passage: passageLeft, shield: shieldEasy, cloth: clothEasy },
  { id: 'medium', name: 'MEDIUM', text: 'Steadier aim, mortars and medkits.', body: '#8a9aa8', mask: 'gas_mask', passage: passageMiddle, shield: shieldMedium, cloth: clothMedium },
  { id: 'hard', name: 'HARD', text: 'Sharp shooters with snipers and poison.', body: '#7a3a2a', mask: 'horned_helm', passage: passageRight, shield: shieldHard, cloth: clothHard },
];

/** Three gates in the back wall. SELECT opens a gate and turns into FIGHT, and what a win pays shows in the gateway. */
function renderBots(host: HTMLElement, ctx: AppCtx, close: () => void): void {
  const gates = GATES.map((g) => {
    const [lo, hi] = BOT_COUNTS[g.id], action = h('div', { class: 'ar-action' });
    const el = h('section', { class: `ar-gate ${g.id}`, 'data-gate': g.id },
      art('ar-passage', g.passage), h('div', { class: 'ar-bars' }, art('', portcullisUrl)), art('ar-arch', archUrl),
      h('div', { class: 'ar-win' }, h('b', {}, 'WIN'), rewardRow(arenaReward(g.id, lo)), lo === hi ? '' : h('small', {}, `with ${lo} bot${lo > 1 ? 's' : ''}, more with ${hi}`)),
      art('ar-cloth', g.cloth), h('h2', {}, g.name),
      art('ar-shield', g.shield), h('div', { class: 'ar-bot' }, art('', portraitURL({ body: g.body, belly: '#ffffff', species: 'burrower', size: 15, mask: g.mask }, 280))),
      art('ar-sign-art', signUrl),
      h('div', { class: 'ar-sign' }, h('p', {}, g.text), h('b', {}, lo === hi ? `${lo} bots` : `${lo} or ${hi} bots (random)`)),
      action);
    return { g, el, action };
  });
  const select = (picked: Difficulty | null) => {
    for (const { g, el, action } of gates) {
      const on = g.id === picked;
      el.classList.toggle('on', on);
      action.replaceChildren(on
        ? fightButton(ctx, 'arena', () => openMapPicker(host.parentElement!, (map) => { close(); ctx.startBattle({ mode: 'arena', difficulty: g.id, bots: rollBots(g.id), seed: (Math.random() * 1e9) | 0, ...map }); }))
        : h('button', { class: 'ar-btn', 'aria-label': `Select ${g.name.toLowerCase()}`, onclick: () => { synth.play('click'); select(g.id); } }, 'SELECT'));
    }
  };
  host.append(...gates.map((x) => x.el));
  select(null);
}
