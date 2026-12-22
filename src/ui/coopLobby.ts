/** Arena > Co-op: create or join a room with a 5-letter code, pick a co-op boss, fight together. */
import { BOSSES } from '../data/bosses';
import { COOP_NODES, COOP_TROPHY_HOURS, coopUnlocked, type CoopNode } from '../data/coop';
import { COOP_BOSS } from '../game/battle';
import { getItem } from '../data/items';
import { getRace } from '../data/races';
import type { Profile, Reward } from '../data/types';
import { CoopSession, netError, normCode, type NetMsg } from '../net/coop';
import { portraitURL } from '../render/critters';
import { iconURL } from '../render/icons';
import { fightBlock } from '../rpg/tokens';
import { repeatReward } from './bossMap';
import type { AppCtx } from './context';
import { clear, h, toast } from './dom';
import { coinImg, gemImg } from './widgets';

interface Lobby { session: CoopSession; friend: Profile | null; host: Profile | null; bossId: string | null; status: string; started: boolean }
let lobby: Lobby | null = null;
let redraw: (() => void) | null = null;
let closeArena: (() => void) | null = null;

const heroLook = (p: Profile) => ({ ...getRace(p.race).look, size: 15, mask: p.loadout.mask ?? undefined });

/** Called when the arena closes: a lobby that never started is torn down. */
export function leaveLobby(): void {
  if (lobby && !lobby.started) lobby.session.close();
  if (lobby && !lobby.started) lobby = null;
  redraw = null;
  closeArena = null;
}

function rewardEl(r: Reward): HTMLElement {
  return h('div', { class: 'reward-line' },
    h('span', {}, coinImg(16), String(r.coins)), h('span', {}, `${r.xp} XP`),
    r.gems ? h('span', {}, gemImg(16), String(r.gems)) : '',
    ...Object.entries(r.materials).map(([m, n]) => h('span', { title: getItem(m)?.name ?? m }, h('img', { src: iconURL(getItem(m)!, 22), alt: '' }), `×${n}`)));
}

function playerCard(p: Profile, label: string): HTMLElement {
  return h('div', { class: 'coop-player' }, h('img', { src: portraitURL(heroLook(p), 72), alt: '' }),
    h('div', {}, h('small', {}, label), h('b', {}, p.name), h('small', {}, `Level ${p.level} ${getRace(p.race).name}`)));
}

export function renderCoop(host: HTMLElement, ctx: AppCtx, close: () => void): void {
  const root = h('div', { class: 'coop-tab' });
  host.append(root);
  const draw = () => {
    clear(root);
    if (!lobby) drawStart(root, ctx);
    else if (lobby.session.role === 'host') drawHost(root, ctx, close);
    else drawGuest(root);
  };
  redraw = draw;
  closeArena = close;
  draw();
}

function drawStart(root: HTMLElement, ctx: AppCtx): void {
  const why = fightBlock(ctx.profile, 'coop');
  const code = h('input', { class: 'code-input', maxlength: 5, placeholder: 'CODE', autocomplete: 'off', spellcheck: 'false' }) as HTMLInputElement;
  code.addEventListener('input', () => { code.value = normCode(code.value); });
  const status = h('div', { class: 'small center coop-status' });
  const create = h('button', { class: 'btn big green', disabled: !!why }, 'Create room') as HTMLButtonElement;
  const join = h('button', { class: 'btn big', disabled: !!why }, 'Join') as HTMLButtonElement;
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

  root.append(
    h('div', { class: 'coop-intro' },
      h('h3', {}, 'Fight bosses with a friend'),
      h('p', {}, `Co-op bosses have ${COOP_BOSS.hp}× health, extra armor and hit ${Math.round((COOP_BOSS.damage - 1) * 100)}% harder. Turns go: host, friend, boss.`),
      h('p', {}, `A win pays 2.5× coins and XP, double gems, guaranteed rare materials, the boss's trophy mask for ${COOP_TROPHY_HOURS}h, and exclusive co-op masks you keep for good.`),
      h('p', { class: 'small' }, 'Co-op v5. Each fight costs 1 battle token. One co-op boss win a day (co-op token). Both players need the game open in a normal browser tab.')),
    h('div', { class: 'coop-cards' },
      h('div', { class: 'coop-card' }, h('h4', {}, 'Host'), h('p', { class: 'small' }, 'Get a code and send it to your friend. You pick the boss.'), create),
      h('div', { class: 'coop-card' }, h('h4', {}, 'Join'), h('p', { class: 'small' }, 'Type the code your friend sent you.'), h('div', { class: 'join-row' }, code, join))),
    why ? h('div', { class: 'fight-block' }, why) : '',
    status,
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
  const copy = h('button', { class: 'btn small', onclick: () => { void navigator.clipboard?.writeText(l.session.code).then(() => toast('Code copied', 'ok'), () => {}); } }, 'Copy');
  const list = h('div', { class: 'coop-bosses' });
  nodes.forEach((n, i) => {
    const def = BOSSES[n.bossId];
    const open = coopUnlocked(p, n);
    list.append(h('button', {
      class: `coop-boss ${open ? '' : 'locked'} ${n.bossId === l.bossId ? 'sel' : ''}`, disabled: !open,
      title: open ? def.title : `Reach level ${n.requiredLevel} and beat co-op boss ${i} first`,
      onclick: () => { l.bossId = n.bossId; l.session.send({ t: 'lobby', host: p, bossId: n.bossId }); redraw?.(); },
    }, h('img', { src: portraitURL({ body: def.body, belly: def.belly, species: def.species, size: 22, mask: def.maskId }, 56), alt: '' }),
      h('span', {}, `${i + 1}. ${def.name}`), (p.progress[n.id] ?? 0) ? h('span', { class: 'x-mark' }, '✕') : '', n.exclusive ? h('span', { class: 'excl', title: 'Exclusive mask on first clear' }, '★') : ''));
  });
  const why = fightBlock(p, 'coop');
  const start = h('button', { class: 'btn big green', disabled: !l.friend || !!why || !coopUnlocked(p, sel), onclick: () => {
    if (!l.friend) return;
    l.started = true;
    const setup = { mode: 'boss' as const, bossId: sel.bossId, difficulty: 'medium' as const, seed: (Math.random() * 1e9) | 0, coop: { guest: l.friend } };
    const ses = l.session;
    lobby = null;
    close();
    ctx.startBattle(setup, { session: ses, guestHeroId: '' });
  } }, 'Start fight');
  root.append(
    h('div', { class: 'coop-room' },
      h('div', { class: 'code-box' }, h('small', {}, 'Room code'), h('b', { class: 'code' }, l.session.code), copy),
      h('div', { class: 'coop-team' }, playerCard(p, 'You (host)'), l.friend ? playerCard(l.friend, 'Friend') : h('div', { class: 'coop-player waiting' }, h('div', { class: 'spinner' }), h('small', {}, 'Send the code to your friend'))),
      h('div', { class: 'small center coop-status' }, l.status),
      h('div', { class: 'small center coop-status' }, `Direct: ${l.session.info.direct}. Backup relay: ${l.session.info.relay}. (co-op v5)`)),
    h('div', { class: 'coop-pick' },
      list,
      coopSide(sel, (p.progress[sel.id] ?? 0) > 0),
    ),
    h('div', { class: 'fight-wrap' }, start, why ? h('div', { class: 'fight-block' }, why) : h('div', { class: 'small center' }, l.friend ? 'Costs 1 battle token each. A win uses the co-op token for today.' : 'Waiting for your friend to join.')),
    h('button', { class: 'btn', onclick: () => { l.session.close(); lobby = null; redraw?.(); } }, 'Close room'),
  );
}

function coopSide(n: CoopNode, beaten = false): HTMLElement {
  const def = BOSSES[n.bossId];
  const ex = n.exclusive ? getItem(n.exclusive) : null;
  return h('div', { class: 'coop-side' },
    h('img', { class: 'boss-portrait', src: portraitURL({ body: def.body, belly: def.belly, species: def.species, size: 22, mask: def.maskId }, 120), alt: '' }),
    h('h3', {}, `${def.name} (co-op)`), h('div', { class: 'subtitle' }, def.title),
    h('div', { class: 'small center' }, `${Math.round((def.baseHp + (getItem(def.maskId)?.stats.hp ?? 0)) * COOP_BOSS.hp)} HP · +${COOP_BOSS.armor} armor · level ${n.requiredLevel}+`),
    h('h4', {}, 'Victory reward (each player)'), rewardEl(beaten ? repeatReward(n.reward) : n.reward),
    beaten ? h('div', { class: 'small repeat-note' }, 'Already beaten: half rewards, no gems. The mask is the same.') : '',
    h('div', { class: 'small' }, `${getItem(def.maskId)?.name} for ${COOP_TROPHY_HOURS}h`),
    ex ? h('div', { class: 'trophy' }, h('img', { src: iconURL(ex, 64), alt: '' }), h('div', {}, h('b', {}, `First clear: ${ex.name}`), h('small', {}, ex.passiveEffect?.text ?? ''), h('small', {}, 'Co-op exclusive, yours for good'))) : '',
  );
}

function drawGuest(root: HTMLElement): void {
  const l = lobby!;
  const n = l.bossId ? COOP_NODES.find((x) => x.bossId === l.bossId) : null;
  root.append(
    h('div', { class: 'coop-room' },
      h('div', { class: 'code-box' }, h('small', {}, 'Room'), h('b', { class: 'code' }, l.session.code)),
      h('div', { class: 'coop-team' }, l.host ? playerCard(l.host, 'Host') : h('div', { class: 'coop-player waiting' }, h('div', { class: 'spinner' }))),
      h('div', { class: 'small center coop-status' }, l.status)),
    n ? h('div', { class: 'coop-pick guest' }, coopSide(n)) : '',
    h('button', { class: 'btn', onclick: () => { l.session.close(); lobby = null; redraw?.(); } }, 'Leave room'),
  );
}
