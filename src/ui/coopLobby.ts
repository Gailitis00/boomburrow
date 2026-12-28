/**
 * Arena > Co-op: create or join a room with a 5-letter code, pick a co-op boss, fight together.
 * Start: a stone plaque with the rules, two signboards and two characters. In a room: the room's board, the bosses and a wanted poster.
 */
import { BOSSES } from '../data/bosses';
import { COOP_NODES, COOP_TROPHY_HOURS, coopUnlocked, type CoopNode } from '../data/coop';
import { COOP_BOSS } from '../game/battle';
import { getItem } from '../data/items';
import { serverNow } from '../core/serverClock';
import { getRace } from '../data/races';
import type { Profile } from '../data/types';
import { CoopSession, netError, normCode, type NetMsg } from '../net/coop';
import { portraitURL } from '../render/critters';
import { fightBlock } from '../rpg/tokens';
import { bossWonToday, REPEAT_NOTE, repeatReward } from '../rpg/rewards';
import { art, bossPortrait, rewardRow, trophyBox, whyNote } from './arenaParts';
import { fitPoster } from './bossMap';
import type { AppCtx } from './context';
import { clear, h, toast } from './dom';
import { uiPic } from './workbenchParts';
import bannerUrl from '../assets/arena/banner.svg?url';
import plaqueUrl from '../assets/arena/plaque.svg?url';
import signUrl from '../assets/arena/signboard.svg?url';
import roomBoardUrl from '../assets/arena/room-board.svg?url';
import bossBoardUrl from '../assets/arena/boss-board.svg?url';

interface Lobby { session: CoopSession; friend: Profile | null; host: Profile | null; bossId: string | null; status: string; started: boolean }
let lobby: Lobby | null = null;
let redraw: (() => void) | null = null;
let closeArena: (() => void) | null = null;

const heroLook = (p: Profile) => ({ ...getRace(p.race).look, size: 15, mask: p.loadout.mask ?? undefined });
const HERO_PX = 664, HERO_ZOOM = 0.232; // drawn at twice its size on the stage, so it stays sharp
const figure = (side: 'left' | 'right', look: Parameters<typeof portraitURL>[0]): HTMLElement => art(`ar-buddy ${side}`, portraitURL(look, HERO_PX, HERO_ZOOM));

/** Called when the arena closes: a lobby that never started is torn down. */
export function leaveLobby(): void {
  if (lobby && !lobby.started) lobby.session.close();
  if (lobby && !lobby.started) lobby = null;
  redraw = null;
  closeArena = null;
}

function playerCard(p: Profile, label: string): HTMLElement {
  return h('div', { class: 'ar-player' }, h('span', {}, art('', portraitURL(heroLook(p), 200))),
    h('div', {}, h('small', {}, label), h('b', {}, p.name), h('small', {}, `Level ${p.level} ${getRace(p.race).name}`)));
}

export function renderCoop(host: HTMLElement, ctx: AppCtx, close: () => void): void {
  const root = h('div', { class: 'ar-coop' });
  host.append(root);
  const draw = () => {
    clear(root);
    root.classList.remove('guest');
    if (!lobby) drawStart(root, ctx);
    else if (lobby.session.role === 'host') drawHost(root, ctx, close);
    else drawGuest(root, ctx);
  };
  redraw = draw;
  closeArena = close;
  draw();
}

function drawStart(root: HTMLElement, ctx: AppCtx): void {
  const why = fightBlock(ctx.profile, 'coop');
  const code = h('input', { class: 'ar-slate', 'aria-label': 'Room code', maxlength: 5, placeholder: 'CODE', autocomplete: 'off', spellcheck: 'false' }) as HTMLInputElement;
  code.addEventListener('input', () => { code.value = normCode(code.value); });
  const status = h('div', { class: 'ar-status', role: 'status' });
  const create = h('button', { class: 'ar-btn', disabled: !!why }, 'CREATE ROOM') as HTMLButtonElement;
  const join = h('button', { class: 'ar-btn', disabled: !!why }, 'JOIN') as HTMLButtonElement;
  create.onclick = async () => {
    create.disabled = join.disabled = true; status.textContent = 'Opening a room…';
    const ses = new CoopSession('host');
    try {
      lobby = { session: ses, friend: null, host: null, bossId: null, status: 'Waiting for your friend…', started: false };
      ses.onInfo = () => { if (lobby?.session === ses && !lobby.started) redraw?.(); };
      await ses.host(() => { /* the friend says hello next */ });
      wireHost(ctx);
      redraw?.();
    } catch (e) { lobby = null; ses.close(); status.textContent = netError(e); create.disabled = join.disabled = !!why; }
  };
  const doJoin = async () => {
    const c = normCode(code.value);
    if (c.length !== 5) { status.textContent = 'Room codes have 5 letters.'; return; }
    create.disabled = join.disabled = true; status.textContent = `Joining ${c}…`;
    const ses = new CoopSession('guest');
    ses.onInfo = () => { status.textContent = `Joining ${c}… Direct: ${ses.info.direct}. Backup relay: ${ses.info.relay}.`; };
    try {
      await ses.join(c);
      lobby = { session: ses, friend: null, host: null, bossId: null, status: 'Connected. Waiting for the host to start…', started: false };
      wireGuest(ctx);
      ses.send({ t: 'hello', profile: ctx.profile });
      redraw?.();
    } catch (e) { ses.close(); status.textContent = `${netError(e)} (Direct: ${ses.info.direct}. Backup relay: ${ses.info.relay}.)`; create.disabled = join.disabled = !!why; }
  };
  join.onclick = doJoin;
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') void doJoin(); });

  // your own character, and a friend of another kind
  const me = heroLook(ctx.profile), friend = getRace(ctx.profile.race === 'felid' ? 'burrower' : 'felid').look;
  root.append(
    art('ar-flag', bannerUrl), art('ar-flag right', bannerUrl),
    figure('left', me), figure('right', { ...friend, size: 15 }),
    art('ar-plaque-art', plaqueUrl),
    h('div', { class: 'ar-plaque' },
      h('h2', {}, 'Fight bosses with a friend'),
      h('p', {}, `Co-op bosses have ${COOP_BOSS.hp}× health, extra armor and hit ${Math.round((COOP_BOSS.damage - 1) * 100)}% harder. Turns go: host, friend, boss.`),
      h('p', {}, `A win pays 2.5× coins and XP, double gems, guaranteed rare materials, the boss's trophy mask for ${COOP_TROPHY_HOURS}h, and exclusive co-op masks you keep for good.`),
      h('small', {}, 'Co-op v5. Each fight costs 1 battle token. One co-op boss win a day ', h('span', {}, '(co-op token).'), ' Both players need the game open in a normal browser tab.')),
    art('ar-board-art host', signUrl), art('ar-board-art join', signUrl),
    h('section', { class: 'ar-board host' }, h('h3', {}, 'HOST'), h('p', {}, 'Get a code and send it to your friend. You pick the boss.'), create),
    h('section', { class: 'ar-board join' }, h('h3', {}, 'JOIN'), h('p', {}, 'Type the code your friend sent you.'), h('div', {}, code, join)),
    why ? whyNote(why, 'coop') : status,
  );
}

function wireHost(ctx: AppCtx): void {
  const l = lobby!;
  l.session.on((m: NetMsg) => {
    if (lobby !== l || l.started) return;
    if (m.t === 'hello') {
      l.friend = m.profile; l.status = `${m.profile.name} joined!`;
      l.session.send({ t: 'lobby', host: ctx.profile, bossId: l.bossId });
      toast(`${m.profile.name} joined your room`, 'ok');
      redraw?.();
    } else if (m.t === 'bye') { l.friend = null; l.status = 'Your friend left. Waiting for someone to join…'; redraw?.(); }
  });
  l.session.onClose(() => { if (lobby === l && !l.started) { l.friend = null; l.status = 'Your friend left. Waiting for someone to join…'; redraw?.(); } });
}

function wireGuest(ctx: AppCtx): void {
  const l = lobby!;
  l.session.on((m: NetMsg) => {
    if (lobby !== l) return;
    if (m.t === 'lobby') { l.host = m.host; l.bossId = m.bossId; redraw?.(); }
    else if (m.t === 'start' && !l.started) {
      l.started = true;
      lobby = null;
      closeArena?.();
      ctx.startBattle(m.setup, { session: l.session, guestHeroId: m.guestHeroId, host: m.host });
    } else if (m.t === 'bye') { l.session.close(); lobby = null; toast('The host closed the room.', 'bad'); redraw?.(); }
  });
  l.session.onClose(() => { if (lobby === l && !l.started) { lobby = null; toast('Lost the connection to the host.', 'bad'); redraw?.(); } });
}

function drawHost(root: HTMLElement, ctx: AppCtx, close: () => void): void {
  const l = lobby!, p = ctx.profile;
  const nodes = COOP_NODES;
  if (!l.bossId) l.bossId = (nodes.find((n) => coopUnlocked(p, n) && !(p.progress[n.id] ?? 0)) ?? nodes.find((n) => coopUnlocked(p, n)) ?? nodes[0]).bossId;
  const sel = nodes.find((n) => n.bossId === l.bossId)!;
  const list = h('div', { class: 'ar-bosses' });
  nodes.forEach((n, i) => {
    const def = BOSSES[n.bossId];
    const open = coopUnlocked(p, n), times = p.progress[n.id] ?? 0;
    list.append(h('button', {
      class: `${open ? '' : 'locked'} ${n.bossId === l.bossId ? 'on' : ''}`, disabled: !open, 'data-boss': n.bossId,
      title: open ? def.title : `Reach level ${n.requiredLevel} and beat co-op boss ${i} first`,
      onclick: () => { l.bossId = n.bossId; l.session.send({ t: 'lobby', host: p, bossId: n.bossId }); redraw?.(); },
    }, h('span', { class: 'ar-frame' }, bossPortrait(def, '', 200)), h('span', { class: 'ar-name' }, `${i + 1}. ${def.name}`),
      times ? h('i', { class: 'done', title: `Defeated ×${times}` }, '✕') : '', n.exclusive ? h('i', { class: 'star', title: 'Exclusive mask on first clear' }, '★') : '',
      open ? '' : h('span', { class: 'ar-lock' }, uiPic('ui-lock', ''))));
  });
  const why = fightBlock(p, 'coop');
  const start = h('button', { class: 'ar-btn red', disabled: !l.friend || !!why || !coopUnlocked(p, sel), onclick: () => {
    if (!l.friend) return;
    l.started = true;
    const setup = { mode: 'boss' as const, bossId: sel.bossId, difficulty: 'medium' as const, seed: (Math.random() * 1e9) | 0, coop: { guest: l.friend }, startedAt: serverNow() };
    const ses = l.session;
    lobby = null;
    close();
    ctx.startBattle(setup, { session: ses, guestHeroId: '' });
  } }, 'START FIGHT');
  root.append(
    ...roomBoard(l, 'Room code', playerCard(p, 'You (host)'), l.friend ? playerCard(l.friend, 'Friend') : waiting('Send the code to your friend'), 'CLOSE ROOM'),
    art('ar-bosses-art', bossBoardUrl), list,
    coopPoster(sel, bossWonToday(p, sel.id), h('div', { class: 'ar-fight' }, start,
      why ? whyNote(why, 'coop') : h('div', { class: 'ar-cost' }, l.friend ? 'Costs 1 battle token each. A win uses the co-op token for today.' : 'Waiting for your friend to join.'))));
  fitPosterIn(root);
}

const waiting = (text: string): HTMLElement => h('div', { class: 'ar-player waiting' }, h('span', {}, '?'), h('div', {}, h('small', {}, text)));

/** The board on the left while you are in a room: the code on a slate, both players, the connection, and the way out. */
function roomBoard(l: Lobby, title: string, one: HTMLElement, two: HTMLElement, leave: string): HTMLElement[] {
  const copy = h('button', { class: 'ar-btn small', onclick: () => { void navigator.clipboard?.writeText(l.session.code).then(() => toast('Code copied', 'ok'), () => {}); } }, 'COPY');
  return [art('ar-room-art', roomBoardUrl), h('section', { class: 'ar-room' },
    h('h3', {}, title), h('div', { class: 'ar-code' }, h('b', { class: 'ar-slate' }, l.session.code), copy),
    one, two,
    h('p', { role: 'status' }, l.status), h('small', {}, `Direct: ${l.session.info.direct}. Backup relay: ${l.session.info.relay}. (co-op v5)`),
    h('button', { class: 'ar-btn small grey', onclick: () => { l.session.close(); lobby = null; redraw?.(); } }, leave))];
}

function fitPosterIn(root: HTMLElement): void {
  const el = root.querySelector<HTMLElement>('.ar-poster');
  if (el) fitPoster(el);
}

function coopPoster(n: CoopNode, beatenToday: boolean, action: HTMLElement | string): HTMLElement {
  const def = BOSSES[n.bossId], mask = getItem(def.maskId)!;
  const ex = n.exclusive ? getItem(n.exclusive) : null;
  return h('div', { class: 'ar-poster' },
    h('h2', {}, 'WANTED'),
    h('div', { class: 'ar-who' }, h('div', { class: 'ar-photo' }, bossPortrait(def, '', 420)),
      h('div', {}, h('h3', {}, def.name), h('em', {}, def.title), h('small', {}, `${Math.round((def.baseHp + (mask.stats.hp ?? 0)) * COOP_BOSS.hp)} HP`), h('small', {}, `+${COOP_BOSS.armor} armor · level ${n.requiredLevel}+`))),
    h('h4', {}, 'Victory reward (each player)'), rewardRow(beatenToday ? repeatReward(n.reward) : n.reward),
    beatenToday ? h('small', { class: 'ar-again' }, REPEAT_NOTE) : '',
    trophyBox(mask, `Trophy: ${mask.name}`, mask.passiveEffect?.text ?? mask.description, `Yours for ${COOP_TROPHY_HOURS}h`),
    ex ? trophyBox(ex, `First clear: ${ex.name}`, ex.passiveEffect?.text ?? '', 'Co-op exclusive, yours for good') : '',
    action);
}

function drawGuest(root: HTMLElement, ctx: AppCtx): void {
  const l = lobby!;
  const n = l.bossId ? COOP_NODES.find((x) => x.bossId === l.bossId) : null;
  root.append(
    ...roomBoard(l, 'Room', l.host ? playerCard(l.host, 'Host') : waiting('Waiting for the host'), playerCard(ctx.profile, 'You'), 'LEAVE ROOM'),
    ...(l.host ? [figure('left', heroLook(l.host))] : []), figure('right', heroLook(ctx.profile)),
    n ? coopPoster(n, false, h('div', { class: 'ar-cost' }, 'The host picks the boss and starts the fight.')) : '');
  root.classList.add('guest');
  fitPosterIn(root);
}
