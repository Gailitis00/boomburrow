/** Battle screen: wires input -> Battle commands, runs renderer, weapon dock, arsenal grid, results. */
import { Battle, type BattleSetup } from '../game/battle';
import { BattleRenderer } from '../render/renderer';
import { Input } from '../core/input';
import { getItem, ITEMS, isWeapon } from '../data/items';
import type { Profile } from '../data/types';
import { h, clear, modal, toast } from './dom';
import { damageText, statBlockEl } from './widgets';
import { iconURL } from '../render/icons';
import { synth } from '../audio/synth';
import { settleBattle, type Payout } from '../rpg/rewards';
import { matchResult } from '../rpg/matchResult';
import { saveProfile } from '../rpg/profile';
import { fightBlock } from '../rpg/tokens';
import { getRace } from '../data/races';
import { showResults } from './results';
import { ALT_KEYS, DEFAULT_KEYS, keyLabel, type Action } from '../data/keybinds';
import type { CoopSession, NetMsg } from '../net/coop';
import { EMPTY_INPUT, LocalTicks, RemoteTicks, TickControl, type TickCmd, type TickInput } from '../net/lockstep';
import type { Character } from '../data/types';
import { PHYS } from '../physics/constants';
import { ROPE, resetRope } from '../physics/ropeSettings';
import { resetJump } from '../physics/jumpSettings';
import { backflipPanel, barrelPanel, meteorPanel, ropePanel } from './ropePractice';
import { resetBarrel } from '../physics/barrelSettings';
import { METEOR, resetMeteor } from '../physics/meteorSettings';
import { lastImpact, METEOR_ID, meteorSpot } from '../game/meteorShower';
import { barrelSpot } from '../game/oilBarrels';
import { openArsenal } from './arsenal';
import { BattleHud, hudIcon } from './battleHud';
import { matchStart } from '../stats/econ';
import { beforeSettle, logMatch } from '../stats/econHooks';

/** What the control code reads: the keyboard, or the friend's controls arriving over the network. */
interface ControlInput {
  down(...c: string[]): boolean; hit(...c: string[]): boolean; up(...c: string[]): boolean;
  mousePressed: boolean; dblClick: { x: number; y: number } | null; mouse: { x: number; y: number };
}

/** Co-op link for this battle. The host also passes the friend's hero id. */
export interface CoopLink { session: CoopSession; guestHeroId: string; host?: Profile }

const NET_ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'fire', 'jump', 'backflip'];
/** co-op: send our turn's controls every N ticks (direct connection / backup relay) */
const SEND_EVERY = 3, SEND_EVERY_RELAY = 10;
/** co-op: ticks of the friend's controls to have in hand before playing their turn (smooths out network bumps) */
const BUFFER = 6, BUFFER_RELAY = 18;
/** co-op: the host sends a fingerprint of the fight this often (ticks); the friend reloads the host's state on a mismatch */
const HASH_EVERY = 60;

const CHARGE_RATE = 0.75; // power per second

export class BattleView {
  readonly battle: Battle;
  private renderer: BattleRenderer;
  private input: Input;
  private dock: HTMLElement;
  private dockSig = '';
  private paused = false;
  private debug: boolean;
  private fps = 60;
  /** where a targeted weapon comes down, and from which side the meteors come (1 = from the left) */
  private strike: { x: number; y: number; dir: 1 | -1 } | null = null;
  /** slow motion: part of a simulation step saved up */
  private slowed = 0;
  private settled = false;
  private openModal: { close: () => void } | null = null;
  /** codes bound to each action (binding + fixed alternates) */
  private keys: Record<Action, string[]>;
  private k = (a: Action): string[] => this.keys[a];
  /** co-op */
  private net: CoopLink | null = null;
  private remoteK = (a: Action): string[] => [a];
  /** co-op lockstep */
  private tick = 0;
  private localTicks = new LocalTicks();
  private remoteTicks = new RemoteTicks();
  private pending: TickInput = { held: [], pressed: [], released: [], cmds: [] };
  private sendT = 0;
  private buffering = true;
  /** false while replaying our own logged turn after a resync */
  private live = true;
  private hostHashes = new Map<number, number>();
  private myHashes = new Map<number, number>();
  private resyncAsked = -1e9;
  private friendGone = false;
  private netOff: (() => void)[] = [];
  private get role(): 'host' | 'guest' | null { return this.net?.session.role ?? null; }

  constructor(
    private canvas: HTMLCanvasElement,
    private ui: HTMLElement,
    private profile: Profile,
    setup: BattleSetup,
    private onExit: (payout: Payout | null, rematch: boolean) => void,
    net?: CoopLink,
  ) {
    this.net = net ?? null;
    // both players build the same fight from the seed (with the host's hero first) and play it tick by tick
    this.battle = new Battle(setup, net?.session.role === 'guest' && net.host ? net.host : profile);
    if (net) this.setupNet(net);
    this.renderer = new BattleRenderer(this.battle);
    this.input = new Input(canvas);
    this.debug = profile.settings.debug;
    const bound = { ...DEFAULT_KEYS, ...profile.settings.keys } as Record<Action, string>;
    this.keys = Object.fromEntries((Object.keys(DEFAULT_KEYS) as Action[]).map((a) => [a, [bound[a], ...(ALT_KEYS[a] ?? [])]])) as Record<Action, string[]>;
    this.dock = h('div', { class: 'dock' });
    this.ui.append(this.dock, this.sideBar, this.sideControls());
    this.hud = new BattleHud(this.ui, this.battle);
    if (!setup.practice) matchStart();
    if (setup.practice === 'barrels') this.ui.append(barrelPanel(this.battle, () => this.onExit(null, true), () => this.onExit(null, false)));
    else if (setup.practice === 'meteors') this.ui.append(meteorPanel(this.battle, () => this.onExit(null, true), () => this.onExit(null, false)));
    else if (setup.practice === 'backflip') this.ui.append(backflipPanel(this.battle, () => this.onExit(null, true), () => this.onExit(null, false)));
    else if (setup.practice) this.ui.append(ropePanel(() => this.onExit(null, true), () => this.onExit(null, false)));
    // click a character to see its stats and item bonuses; any other click closes the card
    this.onCanvasClick = (e: MouseEvent) => this.inspectAt(e);
    canvas.addEventListener('click', this.onCanvasClick);
  }

  private onCanvasClick: (e: MouseEvent) => void;
  private hud: BattleHud;
  private card: HTMLElement | null = null;
  private closeCard(): void { this.card?.remove(); this.card = null; document.removeEventListener('mousedown', this.outside, true); }
  private outside = (e: MouseEvent) => { if (this.card && !this.card.contains(e.target as Node) && e.target !== this.canvas) this.closeCard(); };

  private inspectAt(e: MouseEvent): void {
    if (this.hookMode()) return; // the click was for the hook
    const r = this.canvas.getBoundingClientRect();
    const w = this.renderer.cam.screenToWorld(e.clientX - r.left, e.clientY - r.top);
    const c = this.battle.alive().filter((x) => !x.totem).find((x) => Math.hypot(w.x - x.x, w.y - (x.y - x.look.size)) < x.look.size * 1.5);
    this.closeCard();
    if (!c) return;
    const st = c.stats;
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const gear = [c.look.mask, c.artifact].filter((id): id is string => !!id).map((id) => getItem(id)).filter((it): it is NonNullable<ReturnType<typeof getItem>> => !!it);
    const STATUS: Record<string, string> = { poison: '☠ Poisoned', frozen: '❄ Frozen', shield: '🛡 Shielded', armored: '⛨ Armored', burning: '🔥 Burning', oiled: '🛢 Oiled' };
    this.card = h('div', { class: `char-card ${c.team === 'player' ? 'ally' : 'foe'}` },
      h('div', { class: 'cc-head' }, h('b', {}, c.name), h('span', {}, `${Math.max(0, Math.round(c.hp))} / ${st.maxHp} HP`)),
      h('div', { class: 'cc-grid' },
        h('span', {}, 'Armor'), h('b', {}, String(Math.round(st.armor))),
        h('span', {}, 'Damage'), h('b', {}, pct(st.damageMult)),
        h('span', {}, 'Crit'), h('b', {}, pct(st.critChance)),
        h('span', {}, 'Mobility'), h('b', {}, pct(st.mobility)),
        ...(c.plating ? [h('span', {}, 'Plating'), h('b', {}, String(Math.round(c.plating)))] : [])),
      ...gear.map((it) => h('div', { class: 'cc-item' }, h('img', { src: iconURL(it, 64), alt: '' }), h('div', {}, h('b', {}, it.name), statBlockEl(it.stats), it.passiveEffect ? h('small', {}, it.passiveEffect.text) : ''))),
      ...c.passives.filter((pv) => !gear.some((it) => it.passiveEffect?.id === pv.id)).map((pv) => h('div', { class: 'cc-passive' }, '★ ', pv.text ?? pv.id)),
      c.statuses.length ? h('div', { class: 'cc-status' }, ...c.statuses.map((s) => h('span', {}, `${STATUS[s.id] ?? s.id} (${s.turns})`))) : '',
    );
    this.card.style.left = `${Math.min(window.innerWidth - 270, e.clientX + 14)}px`;
    this.card.style.top = `${Math.min(window.innerHeight - 260, Math.max(10, e.clientY - 40))}px`;
    this.ui.append(this.card);
    setTimeout(() => document.addEventListener('mousedown', this.outside, true));
  }

  private disposed = false;
  dispose(): void {
    this.disposed = true; this.input.dispose(); this.hud.dispose();
    if (this.battle.setup.practice) { resetRope(); resetBarrel(); resetJump(); resetMeteor(); }
    this.closeCard(); this.canvas.removeEventListener('click', this.onCanvasClick);
    for (const f of this.netOff) f();
    this.net?.session.close();
  }

  private setupNet(net: CoopLink): void {
    const b = this.battle, ses = net.session;
    if (ses.role === 'host') {
      // the friend's hero is the second one on the player team; tell the friend to build the same battle
      net.guestHeroId = b.chars.filter((c) => c.team === 'player')[1]?.id ?? '';
      ses.send({ t: 'start', setup: b.setup, host: this.profile, guestHeroId: net.guestHeroId });
    } else b.localHeroId = net.guestHeroId;
    this.netOff.push(ses.on((m: NetMsg) => {
      if (m.t === 'ticks') this.remoteTicks.feed(m.upto, m.ev);
      else if (m.t === 'hash') { this.hostHashes.set(m.tick, m.h); this.checkHash(m.tick); }
      else if (m.t === 'resync' && ses.role === 'host') ses.send({ t: 'state', tick: this.tick, s: b.saveState() });
      else if (m.t === 'state' && ses.role === 'guest') this.loadHostState(m.tick, m.s);
      else if (m.t === 'bye' || (m.t === 'cmd' && m.cmd === 'leave')) this.friendLeft();
    }));
    this.netOff.push(ses.onClose(() => this.friendLeft()));
  }

  /** The friend's hero (host side) or the host's hero (friend side). */
  private remoteHero(): Character | undefined {
    if (!this.net) return undefined;
    return this.battle.chars.find((c) => c.team === 'player' && !c.ai && c.id !== this.battle.localHeroId && !c.totem);
  }

  /** Friend side: compare fingerprints; ask the host for its state if the two fights have drifted apart. */
  private checkHash(tick: number): void {
    if (this.role !== 'guest') return;
    const a = this.hostHashes.get(tick), m = this.myHashes.get(tick);
    if (a === undefined || m === undefined) return;
    this.hostHashes.delete(tick); this.myHashes.delete(tick);
    if (a !== m && performance.now() - this.resyncAsked > 3000) {
      this.resyncAsked = performance.now();
      this.net!.session.send({ t: 'resync' });
    }
  }

  /** Friend side: load the host's fight, then replay our own turn's controls up to where we were. */
  private loadHostState(tick: number, st: Record<string, unknown>): void {
    const b = this.battle, was = this.tick;
    if (b.loadState(st)) this.renderer.rebuildTerrain();
    this.tick = tick;
    this.myHashes.clear(); this.hostHashes.clear();
    this.live = false;
    while (this.tick < was && this.step(PHYS.DT)) { /* replay */ }
    this.live = true;
    b.sounds.length = 0;
    this.resyncAsked = -1e9;
  }

  private friendLeft(): void {
    if (this.friendGone || this.disposed) return;
    this.friendGone = true;
    if (this.battle.phase !== 'over') toast('Your friend left. Their turns are skipped now.', 'bad');
  }

  /** UI command: applied now in a solo fight; in co-op it goes into this tick's controls (both games apply it). */
  private cmd(m: NetMsg & { t: 'cmd' }): void {
    const b = this.battle;
    if (this.net) {
      if (!b.isLocalTurn()) return;
      if (m.cmd === 'select') this.pending.cmds.push({ c: 'select', id: m.id });
      else if (m.cmd === 'skip') this.pending.cmds.push({ c: 'skip' });
      else if (m.cmd === 'strike') this.pending.cmds.push({ c: 'strike', x: m.x, y: m.y, dir: m.dir });
      return;
    }
    if (m.cmd === 'select') b.selectWeapon(m.id);
    else if (m.cmd === 'skip') b.skipTurn();
  }

  private sideControls(): HTMLElement {
    const btn = (icon: Parameters<typeof hudIcon>[0], title: string, fn: () => void) => h('button', { class: 'round-btn', title, 'aria-label': title, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); fn(); } }, hudIcon(icon, 18));
    return h('div', { class: 'side-controls' },
      btn('plus', 'Zoom in (+ / wheel)', () => this.renderer.cam.zoomBy(1.2)),
      btn('minus', 'Zoom out (- / wheel)', () => this.renderer.cam.zoomBy(1 / 1.2)),
      btn('center', `Re-centre camera (${keyLabel(this.keys?.center?.[0] ?? 'KeyC')})`, () => { this.renderer.cam.manualT = 0; }),
      btn('bug', 'Debug overlay', () => this.toggleDebug()),
      btn('skip', 'Skip turn', () => { if (this.battle.isLocalTurn()) this.cmd({ t: 'cmd', cmd: 'skip' }); }),
      btn('menu', 'Menu (Esc)', () => this.pauseMenu()),
    );
  }

  private toggleDebug(): void {
    this.debug = !this.debug;
    this.profile.settings.debug = this.debug;
    toast(`Debug overlay ${this.debug ? 'on' : 'off'}`);
  }

  // ------------------------------------------------------------------ frame handling
  /** Discrete per-frame input (presses/releases) */
  frame(frameDt: number): void {
    const inp = this.input, b = this.battle;
    this.fps = this.fps * 0.95 + (1 / Math.max(frameDt, 1e-3)) * 0.05;
    if (inp.mouse.wheel) this.renderer.cam.zoomBy(inp.mouse.wheel > 0 ? 1 / 1.12 : 1.12);
    if (inp.panDelta.x || inp.panDelta.y) this.renderer.cam.pan(inp.panDelta.x, inp.panDelta.y);
    if (inp.hit(...this.k('zoomIn'))) this.renderer.cam.zoomBy(1.2);
    if (inp.hit(...this.k('zoomOut'))) this.renderer.cam.zoomBy(1 / 1.2);
    if (inp.hit(...this.k('center'))) this.renderer.cam.manualT = 0;
    if (inp.hit(...this.k('debug'))) this.toggleDebug();
    if (inp.hit('Escape') && !this.openModal) this.pauseMenu();

    const blocked = this.paused || (!!this.openModal && !this.net);
    if (!blocked && !this.openModal && b.isLocalTurn()) {
      if (inp.hit(...this.k('skip'))) this.cmd({ t: 'cmd', cmd: 'skip' });
      if (inp.hit(...this.k('arsenal'))) this.arsenal();
    }
    const hook = !blocked && !this.openModal && this.hookMode();
    if (hook) this.mouseHook();
    if (this.net) {
      // co-op: presses wait for the next tick, which records and sends them
      if (b.isLocalTurn() && !this.openModal) {
        const c = b.current()!;
        const pr = this.pending;
        for (const a of NET_ACTIONS) { if (inp.hit(...this.k(a))) pr.pressed.push(a); if (inp.up(...this.k(a))) pr.released.push(a); }
        if (hook && inp.mousePressed && !this.shootsFromRope()) pr.pressed.push('fire');
        for (let i = 1; i <= 8; i++) if (inp.hit(`Digit${i}`)) {
          pr.pressed.push(`Digit${i}`);
          const id = c.quickBar[i - 1]; if (id && !(c.ammo[id] === -1 || c.ammo[id] > 0)) toast('No ammo for that weapon', 'bad');
        }
        this.localStrike();
      }
    } else if (!blocked) {
      if (b.isLocalTurn() && !this.openModal) this.control(inp, this.k);
    }
    inp.endFrame();
  }

  /** Our turn, with the hook in hand or hanging on it: the mouse aims and a click is the fire button. */
  private hookMode(): boolean {
    const b = this.battle, c = b.current();
    return !!c && b.isLocalTurn() && b.canMove() && (!!c.rope || b.weaponSpec(c)?.kind === 'grapple');
  }

  /** Our turn, with an oil barrel in hand. */
  private barrelMode(): boolean {
    const b = this.battle, c = b.current();
    return !!c && b.isLocalTurn() && b.canAim() && !c.rope && b.weaponSpec(c)?.kind === 'barrel';
  }

  /** Hanging with a weapon that is shot rather than dropped ('endsRope' setting): it charges and aims as usual. */
  private shootsFromRope(): boolean {
    const b = this.battle, c = b.current();
    return !!c?.rope && ROPE.attackWhileHanging === 'endsRope' && b.canAim() && b.weaponSpec(c)?.kind !== 'grapple';
  }

  /** the last mouse aim sent, and when the aim keys were last used (the mouse takes over again once it moves) */
  private sentAim = NaN;
  private keyAimAt = 0;

  /** Angle from the character to the mouse, or null while the keys are aiming. */
  private mouseAngle(): number | null {
    const c = this.battle.current(), m = this.input.mouse;
    if (!c || (!this.input.mousePressed && m.movedAt <= this.keyAimAt)) return null;
    const w = this.renderer.cam.screenToWorld(m.x, m.y), dx = w.x - c.x, dy = c.y - c.look.size - w.y;
    return Math.hypot(dx, dy) < 12 ? null : Math.round(Math.atan2(dy, dx) * 1000) / 1000;
  }

  private mouseHook(): void {
    const b = this.battle, c = b.current()!, inp = this.input;
    if (!c.rope && inp.down(...this.k('up'), ...this.k('down'))) this.keyAimAt = performance.now();
    const a = this.mouseAngle();
    const fire = inp.mousePressed || inp.hit(...this.k('fire')) || inp.up(...this.k('fire'));
    // walking turns the character, so the mouse only aims again when it stops (or fires)
    if (a === null || (c.rope && !this.shootsFromRope()) || (!fire && c.grounded && inp.down(...this.k('left'), ...this.k('right')))) return;
    if (!this.net) { b.aimAt(a); return; }
    // co-op: small mouse shakes are not worth a message, but a shot always goes exactly where the mouse is
    if (!fire && Math.abs(a - this.sentAim) < 0.02) return;
    this.sentAim = a;
    this.pending.cmds = this.pending.cmds.filter((q) => q.c !== 'aim');
    this.pending.cmds.push({ c: 'aim', a });
  }

  /** Co-op: the airstrike marker is placed on this screen; the drop spot goes out as a command. */
  private localStrike(): void {
    const b = this.battle, c = b.current()!, inp = this.input;
    const spec = getItem(c.weaponId)?.weapon;
    if (!spec?.targeted || !b.canAim()) { this.strike = null; return; }
    const s = this.strike ??= this.firstStrike(c);
    if (this.pointStrike(s, inp) || inp.hit(...this.k('fire'))) this.cmd({ t: 'cmd', cmd: 'strike', ...s });
  }

  /** The marker starts on an enemy; the meteors come from the player's own side. */
  private firstStrike(c: Character): { x: number; y: number; dir: 1 | -1 } {
    const foe = this.battle.enemiesOf(c)[0], x = foe?.x ?? c.x + 300;
    return { x, y: (foe?.y ?? c.y) - 10, dir: x >= c.x ? 1 : -1 };
  }

  /** A left click moves the marker, up / down turn the meteors to the other side. True for a double-click: drop it right there. */
  private pointStrike(s: { x: number; y: number; dir: 1 | -1 }, inp: ControlInput): boolean {
    const at = inp.dblClick ?? (inp.mousePressed ? inp.mouse : null);
    if (at) { this.renderer.lookAt = null; const w = this.renderer.cam.screenToWorld(at.x, at.y); s.x = Math.max(20, Math.min(this.battle.width - 20, w.x)); s.y = w.y; }
    if (this.battle.current()?.weaponId === METEOR_ID && inp.hit(...this.k('up'), ...this.k('down'))) s.dir = s.dir === 1 ? -1 : 1;
    return !!inp.dblClick;
  }

  /** Meteor Shower in hand: buttons for the side the meteors come from. */
  private sideBar = h('div', { class: 'meteor-sides', hidden: true });
  private sideSig = '';
  private updateSideBar(): void {
    const s = this.battle.isLocalTurn() && this.battle.current()?.weaponId === METEOR_ID ? this.strike : null, sig = s ? String(s.dir) : '';
    if (sig === this.sideSig) return;
    this.sideSig = sig;
    this.sideBar.hidden = !s;
    clear(this.sideBar);
    if (s) for (const [dir, label] of [[1, '↘ From the left'], [-1, 'From the right ↙']] as const) {
      this.sideBar.append(h('button', { class: `btn small ${s.dir === dir ? 'green' : ''}`, 'aria-pressed': String(s.dir === dir), onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); if (this.strike) this.strike.dir = dir; } }, label));
    }
  }

  /** Turn controls for the active hero, from the keyboard or from the friend. */
  private control(inp: ControlInput, k: (a: Action) => string[], local = true): void {
    const b = this.battle, c = b.current()!;
    if (inp.hit(...k('jump'))) b.jump(false);
    if (inp.hit(...k('backflip'))) b.jump(true);
    if (!local && inp.hit(...k('skip'))) b.skipTurn();
    for (let i = 1; i <= 8; i++) if (inp.hit(`Digit${i}`)) { const id = c.quickBar[i - 1]; if (id && !b.selectWeapon(id) && local) toast('No ammo for that weapon', 'bad'); }

    const spec = getItem(c.weaponId)?.weapon;
    // keyboard fires; the mouse is for the camera, the hook, and double-click targeting for the airstrike.
    const firePressed = inp.hit(...k('fire')) || (local && inp.mousePressed && this.hookMode() && !this.shootsFromRope());
    const fireReleased = inp.up(...k('fire'));
    if (spec?.targeted && b.canAim()) {
      this.strike ??= this.firstStrike(c);
    } else this.strike = null;
    if (b.canDrop(c) && b.canAim()) {
      if (firePressed) b.fire(1);
    } else if ((c.rope || spec?.kind === 'grapple') && !this.shootsFromRope() && b.canMove()) {
      if (firePressed) b.useGrapple();
    } else if (spec && b.canAim()) {
      const instant = spec.fixedPower || ['jetpack', 'heal', 'shield', 'bunker', 'drill', 'dynamite'].includes(spec.kind);
      if (spec.targeted) {
        if (!local) return; // the friend sends the spot as a command
        if (this.pointStrike(this.strike!, inp) || firePressed) b.fire(1, { ...this.strike! });
      } else if (instant) {
        if (firePressed) b.fire(1);
      } else {
        if (firePressed) { b.charging = true; c.power = 0; }
        if (fireReleased && b.charging) b.fire(c.power);
      }
    }
  }

  /** Continuous input + simulation, at fixed dt. */
  update(dt: number): void {
    const b = this.battle;
    if (this.net) { this.netUpdate(dt); return; }
    if (this.paused || this.openModal) return;
    // the last meteor hits in slow motion: the same steps, only fewer of them a second
    if (lastImpact(b) && (this.slowed += METEOR.slowMotion) < 1) return;
    this.slowed = 0;
    if (b.isPlayerTurn()) this.held(this.input, this.k, dt);
    b.update(dt);
    this.afterTick();
  }

  /** Co-op: play ticks (waiting for the friend's controls on their turn) and send ours. */
  private netUpdate(dt: number): void {
    const relayed = this.net!.session.relayed;
    const remote = this.remoteHero();
    const theirTurn = !this.friendGone && !!remote && this.battle.isPlayerTurn() && this.battle.currentId === remote.id && this.battle.phase !== 'over';
    if (theirTurn) {
      const have = this.remoteTicks.upto - this.tick, buf = relayed ? BUFFER_RELAY : BUFFER;
      const quiet = performance.now() - this.remoteTicks.grewAt > 250; // the friend is waiting too: play what we have
      if (this.buffering && have < buf && !(quiet && have > 0)) { this.flush(relayed); return; }
      this.buffering = false;
      // catch up gently when far behind
      const steps = have > buf * 3 ? 2 : 1;
      for (let i = 0; i < steps; i++) if (!this.step(dt)) { this.buffering = true; break; }
    } else {
      this.buffering = true;
      this.step(dt);
    }
    this.flush(relayed);
    this.afterTick();
  }

  /** One lockstep tick. Returns false (and does nothing) when the friend's controls for it have not arrived. */
  private step(dt: number): boolean {
    const b = this.battle;
    let inp: TickInput | null = null;
    if (b.isPlayerTurn() && b.phase !== 'over') {
      if (b.currentId === b.localHeroId) {
        inp = this.localTicks.get(this.tick) ?? (this.live ? this.capture() : EMPTY_INPUT);
      } else if (this.friendGone) {
        if (b.phase === 'aim') b.skipTurn();
      } else {
        inp = this.remoteTicks.get(this.tick);
        if (!inp) return false;
      }
    }
    if (inp) this.applyTick(inp, dt);
    b.update(dt);
    this.tick++;
    if (this.tick % HASH_EVERY === 0 && this.live) {
      const hsh = b.stateHash();
      if (this.role === 'host') this.net!.session.send({ t: 'hash', tick: this.tick, h: hsh });
      else { this.myHashes.set(this.tick, hsh); this.checkHash(this.tick); }
    }
    return true;
  }

  /** Our controls for this tick: held keys now, plus presses since the last tick. */
  private capture(): TickInput {
    const inp = this.input, open = !!this.openModal;
    const t: TickInput = {
      held: open ? [] : NET_ACTIONS.filter((a) => inp.down(...this.k(a))),
      pressed: this.pending.pressed, released: this.pending.released, cmds: this.pending.cmds,
    };
    this.pending = { held: [], pressed: [], released: [], cmds: [] };
    this.localTicks.record(this.tick, t);
    return t;
  }

  /** Apply one tick of a player's controls (ours or the friend's) to the active hero. */
  private applyTick(t: TickInput, dt: number): void {
    const b = this.battle;
    for (const c of t.cmds as TickCmd[]) {
      if (c.c === 'select') b.selectWeapon(c.id);
      else if (c.c === 'skip') b.skipTurn();
      else if (c.c === 'aim') b.aimAt(c.a);
      else if (c.c === 'strike' && b.canAim()) b.fire(1, { x: Math.max(20, Math.min(b.width - 20, c.x)), y: c.y, dir: c.dir });
    }
    if (!b.isPlayerTurn()) return;
    const ctl = new TickControl(t);
    this.control(ctl, this.remoteK, false);
    if (b.isPlayerTurn()) this.held(ctl, this.remoteK, dt);
  }

  /** Send our recorded controls (and how far we have played) every few ticks. */
  private flush(relayed: boolean): void {
    this.sendT++;
    const every = relayed ? SEND_EVERY_RELAY : SEND_EVERY;
    const ours = this.battle.isLocalTurn();
    if (this.sendT < every || (!ours && !this.localTicks.pending && this.sendT < 60)) return;
    this.sendT = 0;
    this.net!.session.send({ t: 'ticks', upto: this.tick, ev: this.localTicks.take() });
  }

  private afterTick(): void {
    const b = this.battle;
    for (const s of b.sounds) synth.play(s);
    b.sounds.length = 0;
    if (b.phase === 'over' && !this.settled) {
      this.settled = true;
      setTimeout(() => this.results(), 1200);
    }
  }

  /** Held controls (walk, aim, fly, rope, charge) for the active hero. */
  private held(inp: ControlInput, k: (a: Action) => string[], dt: number): void {
    const b = this.battle;
    const c = b.current()!;
    const left = inp.down(...k('left')), right = inp.down(...k('right'));
    const upK = inp.down(...k('up')), downK = inp.down(...k('down'));
    const dir = left === right ? 0 : left ? -1 : 1;
    b.ropeInput = { swing: 0, climb: 0 };
    if (c.drill) {
      b.drillSteer = upK === downK ? 0 : upK ? -1 : 1;
    } else if (c.rope?.state === 'attached') {
      b.ropeInput = { swing: dir as -1 | 0 | 1, climb: upK === downK ? 0 : upK ? 1 : -1 };
    } else if (this.strike) {
      if (dir) { this.strike.x = Math.max(20, Math.min(b.width - 20, this.strike.x + dir * 650 * dt)); this.renderer.lookAt = this.strike; }
      if (c.weaponId !== METEOR_ID && b.canAim() && (upK || downK)) b.setAim(c.aimAngle + (upK ? 1 : -1) * 1.3 * dt);
    } else if (c.jetFuel > 0 && upK && (c.jetItem || !c.grounded)) {
      // jetpack item, or Wyrmling flight once airborne (jump first)
      b.thrust = left ? -1 : right ? 1 : 2;
    } else {
      if (upK && !c.grounded && c.abilities.includes('glide')) b.glide = left ? -1 : right ? 1 : 2;
      if (dir && !b.charging) b.move(dir as -1 | 1, dt);
      if (b.canAim() && (upK || downK)) b.setAim(c.aimAngle + (upK ? 1 : -1) * 1.3 * dt);
      // aim keys also work while airborne / on the move so the hook can be re-fired mid-air
      else if (!b.canAim() && b.canMove() && (upK || downK)) c.aimAngle = Math.max(-1.48, Math.min(1.55, c.aimAngle + (upK ? 1 : -1) * 1.3 * dt));
    }
    if (b.charging) {
      c.power = Math.min(1, c.power + CHARGE_RATE * dt);
    }
  }

  render(g: CanvasRenderingContext2D, frameDt: number): void {
    if ((!this.paused && !this.openModal) || this.net) this.renderer.update(!this.net && lastImpact(this.battle) ? frameDt * METEOR.slowMotion : frameDt);
    if (!this.strike) this.renderer.lookAt = null;
    this.renderer.cam.resize(this.canvas.clientWidth || window.innerWidth, this.canvas.clientHeight || window.innerHeight);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.scale(this.canvas.width / (this.canvas.clientWidth || window.innerWidth), this.canvas.height / (this.canvas.clientHeight || window.innerHeight));
    this.renderer.draw(g, { debug: this.debug, mouseWorld: this.input.mouse.inside ? this.mouseWorld() : null, fps: this.fps, strike: this.strike && { ...this.strike, spot: this.battle.current()?.weaponId === METEOR_ID ? meteorSpot(this.battle, this.strike.x, this.strike.y) : null }, nextHook: this.hookMode() && this.input.mouse.inside && !this.shootsFromRope() ? this.mouseAngle() : null, barrel: !this.paused && !this.openModal && this.barrelMode() ? barrelSpot(this.battle, this.battle.current()!) : null });
    g.restore();
    this.hud.update(frameDt);
    this.updateDock();
    this.updateSideBar();
  }

  private mouseWorld(): { x: number; y: number } | null {
    return this.renderer.cam.screenToWorld(this.input.mouse.x, this.input.mouse.y);
  }

  // ------------------------------------------------------------------ dock
  private updateDock(): void {
    const b = this.battle;
    const c = b.localHero();
    if (!c) return;
    const can = b.canAim() && b.isLocalTurn();
    const sig = `${c.weaponId}|${c.quickBar.map((id) => c.ammo[id]).join(',')}|${can}`;
    if (sig === this.dockSig) return;
    this.dockSig = sig;
    clear(this.dock);
    c.quickBar.slice(0, 7).forEach((id, i) => {
      const it = getItem(id);
      if (!it) return;
      const ammo = c.ammo[id] ?? 0;
      const empty = ammo !== -1 && ammo <= 0;
      this.dock.append(h('button', {
        class: `slot ${c.weaponId === id ? 'sel' : ''} ${empty ? 'empty' : ''}`,
        title: `${it.name}: ${it.description}\nDamage: ${damageText(it)}`,
        disabled: !can || empty,
        onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); this.cmd({ t: 'cmd', cmd: 'select', id }); },
      }, h('img', { src: iconURL(it, 96), alt: '' }), h('span', { class: 'key' }, String(i + 1)), h('span', { class: 'ammo' }, ammo === -1 ? '∞' : String(ammo))));
    });
    this.dock.append(h('button', { class: 'slot arsenal-btn', title: 'Full arsenal (Q)', disabled: !can, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); this.arsenal(); } }, hudIcon('grid', 26), h('span', { class: 'key' }, 'Q')));
  }

  private arsenal(): void {
    const b = this.battle, c = b.current();
    if (!c || !b.canAim() || !b.isLocalTurn() || this.openModal) return;
    const ammo: Record<string, number | undefined> = {};
    for (const it of ITEMS) if (isWeapon(it)) ammo[it.id] = c.ammo[it.id];
    this.openModal = openArsenal(this.ui, {
      ammo, selected: c.weaponId, toggleKeys: this.k('arsenal'),
      onPick: (id) => this.cmd({ t: 'cmd', cmd: 'select', id }),
      onClose: () => { this.openModal = null; },
    });
  }

  private pauseMenu(): void {
    if (this.openModal) return;
    this.paused = !this.net; // co-op keeps running: your friend is still playing
    const m = modal(this.net ? 'Menu' : 'Paused', () => { this.paused = false; this.openModal = null; });
    this.openModal = m;
    m.body.append(
      h('div', { class: 'controls-help' }, ...controlsFor(this.profile.settings.keys).map(([k, v]) => h('div', { class: 'row' }, h('kbd', {}, k), h('span', {}, v)))),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn green', onclick: () => m.close() }, 'Resume'),
        h('button', { class: 'btn', onclick: () => { synth.enabled = !synth.enabled; this.profile.settings.sound = synth.enabled; toast(`Sound ${synth.enabled ? 'on' : 'off'}`); } }, 'Toggle sound'),
        h('button', { class: 'btn red', onclick: () => { m.close(); this.forfeit(); } }, this.net ? 'Leave fight' : this.battle.setup.practice ? 'Leave practice' : 'Forfeit'),
      ),
    );
  }

  private forfeit(): void {
    const b = this.battle;
    if (b.setup.practice) { this.onExit(null, false); return; }
    if (this.net) {
      // leaving: your friend carries on alone; no rewards for you
      this.net!.session.send({ t: 'cmd', cmd: 'leave' });
      this.settled = true;
      this.onExit(null, false);
      return;
    }
    b.forfeited = true;
    for (const c of b.alive('player')) { c.hp = 0; c.alive = false; }
    b.endTurn();
  }

  private results(): void {
    if (this.disposed) return;
    const before = beforeSettle(this.profile);
    const payout = settleBattle(this.profile, this.battle);
    logMatch(this.profile, this.battle, payout, before);
    const p = this.profile, hero = this.battle.localHero(), setup = this.battle.setup;
    // the rewards are the player's from here on, even if the page is closed on this screen
    saveProfile(p);
    const view = showResults({
      result: matchResult(this.battle, payout),
      look: hero?.look ?? { ...getRace(p.race).look, size: 15 },
      weaponId: hero?.weaponId ?? 'bazooka',
      rematch: !this.net && !fightBlock(p, setup.mode),
      onExit: (rematch) => { this.openModal = null; this.onExit(payout, rematch); },
    });
    this.openModal = view;
    this.netOff.push(view.close);
  }
}

/** Help text built from the player's current key bindings. */
export function controlsFor(keys: Partial<Record<Action, string>>): [string, string][] {
  const k = (a: Action) => keyLabel(keys[a] ?? DEFAULT_KEYS[a]);
  return [
    [`${k('left')} / ${k('right')}  or  ← →`, 'Walk (no limit until your turn ends)'],
    [`${k('up')} / ${k('down')}  or  ↑ ↓`, 'Aim angle up / down'],
    [`Hold ${k('fire')}, release`, 'Charge power and fire (rifles, shotguns, wrench fire instantly)'],
    ['Airstrike', `Double-click where to drop it, or ${k('left')}/${k('right')} to move the marker and ${k('fire')} to call it`],
    ['Meteor Shower', `Like the airstrike, and ${k('up')}/${k('down')} or the two buttons choose the side it comes from. A red marker means a ceiling is in the way`],
    ['Oil barrel', `${k('fire')} puts it down right in front of you. Free: you can still move and attack. Shoot it, burn it, or knock it with a wrench or hammer`],
    ['Grappling hook', `Aim with the mouse or ${k('up')}/${k('down')}, click or ${k('fire')} to shoot. Hanging: ${k('left')}/${k('right')} swing, ${k('up')}/${k('down')} shorten or lengthen the rope, click, ${k('fire')} or ${k('jump')} lets go`],
    ['Bombs from the rope', 'Hang on the rope, pick dynamite or a grenade, then fire to drop it'],
    [`${k('jump')} / ${k('backflip')}`, 'Jump forward / backflip (high, and a little back; hold left or right to adjust the landing)'],
    [`${k('jump')} ${k('jump')}`, 'Felids: double-tap to climb. Walk on walls and ceilings with left/right, tap Jump to let go'],
    [`${k('up')} with Jetpack`, 'Fly (steer left/right). Wyrmlings: jump, then hold to fly'],
    [`${k('up')} in the air`, 'Corvids glide'],
    ['1 – 8', 'Quick-bar weapons'],
    [`${k('arsenal')} / Tab`, 'Full arsenal grid'],
    [`Wheel, ${k('zoomIn')} / ${k('zoomOut')}`, 'Zoom'],
    ['Right-drag', `Pan camera (${k('center')} re-centres)`],
    [k('debug'), 'Debug overlay (AI trajectory, hitboxes, wind)'],
    [k('skip'), 'Skip turn'],
    ['Esc', 'Pause / menu'],
  ];
}
