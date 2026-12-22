/** Battle screen: wires input -> Battle commands, runs renderer, weapon dock, arsenal grid, results. */
import { Battle, type BattleSetup } from '../game/battle';
import { BattleRenderer } from '../render/renderer';
import { Input } from '../core/input';
import { getItem, ITEMS, isWeapon, priceValue, SUBCATEGORY_LABEL } from '../data/items';
import type { Profile } from '../data/types';
import { h, clear, modal, toast } from './dom';
import { damageText, statBlockEl } from './widgets';
import { iconURL } from '../render/icons';
import { synth } from '../audio/synth';
import { settleBattle, type Payout } from '../rpg/rewards';
import { xpToNext } from '../rpg/progression';
import { ALT_KEYS, DEFAULT_KEYS, keyLabel, type Action } from '../data/keybinds';
import { RemoteInput, type CoopSession, type NetMsg } from '../net/coop';
import { SnapSmoother, makeSnap } from '../net/snapshot';
import type { Character } from '../data/types';

/** What the control code reads: the keyboard, or the friend's controls arriving over the network. */
interface ControlInput {
  down(...c: string[]): boolean; hit(...c: string[]): boolean; up(...c: string[]): boolean;
  mousePressed: boolean; dblClick: { x: number; y: number } | null; mouse: { x: number; y: number };
}

/** Co-op link for this battle. The host also passes the friend's hero id. */
export interface CoopLink { session: CoopSession; guestHeroId: string; host?: Profile }

const NET_ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'fire', 'jump', 'backflip'];
const SNAP_EVERY = 1 / 30;
/** the backup web relay is slower, so send fewer snapshots through it */
const SNAP_RELAY = 1 / 12;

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
  private strikeX: number | null = null;
  private settled = false;
  private openModal: { close: () => void } | null = null;
  /** codes bound to each action (binding + fixed alternates) */
  private keys: Record<Action, string[]>;
  private k = (a: Action): string[] => this.keys[a];
  /** co-op */
  private net: CoopLink | null = null;
  private remote = new RemoteInput();
  private remoteK = (a: Action): string[] => [a];
  private snapT = 0;
  private smooth = new SnapSmoother();
  private sentHeld = '';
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
    // the friend builds the same map from the seed (with the host's hero first); the host's snapshots then drive it
    this.battle = new Battle(setup, net?.session.role === 'guest' && net.host ? net.host : profile);
    if (net) this.setupNet(net);
    this.renderer = new BattleRenderer(this.battle);
    this.input = new Input(canvas);
    this.debug = profile.settings.debug;
    const bound = { ...DEFAULT_KEYS, ...profile.settings.keys } as Record<Action, string>;
    this.keys = Object.fromEntries((Object.keys(DEFAULT_KEYS) as Action[]).map((a) => [a, [bound[a], ...(ALT_KEYS[a] ?? [])]])) as Record<Action, string[]>;
    this.dock = h('div', { class: 'dock' });
    this.ui.append(this.dock, this.sideControls());
    // click a character to see its stats and item bonuses; any other click closes the card
    this.onCanvasClick = (e: MouseEvent) => this.inspectAt(e);
    canvas.addEventListener('click', this.onCanvasClick);
  }

  private onCanvasClick: (e: MouseEvent) => void;
  private card: HTMLElement | null = null;
  private closeCard(): void { this.card?.remove(); this.card = null; document.removeEventListener('mousedown', this.outside, true); }
  private outside = (e: MouseEvent) => { if (this.card && !this.card.contains(e.target as Node) && e.target !== this.canvas) this.closeCard(); };

  private inspectAt(e: MouseEvent): void {
    const r = this.canvas.getBoundingClientRect();
    const w = this.renderer.cam.screenToWorld(e.clientX - r.left, e.clientY - r.top);
    const c = this.battle.alive().filter((x) => !x.totem).find((x) => Math.hypot(w.x - x.x, w.y - (x.y - x.look.size)) < x.look.size * 1.5);
    this.closeCard();
    if (!c) return;
    const st = c.stats;
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const gear = [c.look.mask, c.artifact].filter((id): id is string => !!id).map((id) => getItem(id)).filter((it): it is NonNullable<ReturnType<typeof getItem>> => !!it);
    const STATUS: Record<string, string> = { poison: '☠ Poisoned', frozen: '❄ Frozen', shield: '🛡 Shielded', armored: '⛨ Armored', burning: '🔥 Burning' };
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
    this.disposed = true; this.input.dispose();
    this.closeCard(); this.canvas.removeEventListener('click', this.onCanvasClick);
    for (const f of this.netOff) f();
    this.net?.session.close();
  }

  private setupNet(net: CoopLink): void {
    const b = this.battle, ses = net.session;
    if (ses.role === 'host') {
      b.netOut = { fx: [], terrain: [], sounds: [] };
      // the friend's hero is the second one on the player team; tell the friend to build the same battle
      net.guestHeroId = b.chars.filter((c) => c.team === 'player')[1]?.id ?? '';
      ses.send({ t: 'start', setup: b.setup, host: this.profile, guestHeroId: net.guestHeroId });
      this.netOff.push(ses.on((m: NetMsg) => {
        if (m.t === 'input') this.remote.feed(m);
        else if (m.t === 'cmd') this.remoteCmd(m.cmd, m as { id?: string; x?: number });
        else if (m.t === 'bye') this.friendLeft();
      }));
    } else {
      b.localHeroId = net.guestHeroId;
      this.netOff.push(ses.on((m: NetMsg) => {
        if (m.t === 'snap') this.smooth.apply(b, m.s);
        else if (m.t === 'bye' && b.phase !== 'over') this.hostLeft();
      }));
    }
    this.netOff.push(ses.onClose(() => (ses.role === 'host' ? this.friendLeft() : b.phase !== 'over' && this.hostLeft())));
  }

  private remoteHero(): Character | undefined { return this.net && this.role === 'host' ? this.battle.char(this.net.guestHeroId) : undefined; }

  private remoteCmd(cmd: string, m: { id?: string; x?: number }): void {
    if (cmd === 'leave') { this.friendLeft(); return; }
    const b = this.battle, c = b.current();
    if (!c || c.id !== this.net?.guestHeroId) return;
    if (cmd === 'select' && m.id) b.selectWeapon(m.id);
    else if (cmd === 'skip') b.skipTurn();
    else if (cmd === 'strike' && typeof m.x === 'number' && b.canAim()) b.fire(1, { x: Math.max(20, Math.min(b.width - 20, m.x)), y: 0 });
  }

  private friendLeft(): void {
    if (this.friendGone || this.disposed) return;
    this.friendGone = true;
    this.remote.clear();
    if (this.battle.phase !== 'over') toast('Your friend left. Their turns are skipped now.', 'bad');
  }

  private hostLeft(): void {
    if (this.disposed || this.settled) return;
    this.settled = true;
    toast('The host left the fight.', 'bad');
    this.onExit(null, false);
  }

  /** Friend: send held controls when they change, and every press/release. */
  private sendControls(): void {
    const inp = this.input, ses = this.net!.session;
    const held = NET_ACTIONS.filter((a) => inp.down(...this.k(a)));
    const pressed: string[] = NET_ACTIONS.filter((a) => inp.hit(...this.k(a)));
    const released: string[] = NET_ACTIONS.filter((a) => inp.up(...this.k(a)));
    for (let i = 1; i <= 8; i++) if (inp.hit(`Digit${i}`)) pressed.push(`Digit${i}`);
    const c = this.battle.current();
    const spec = c ? getItem(c.weaponId)?.weapon : undefined;
    if (spec?.targeted) {
      // the airstrike marker lives on this screen; the host gets the final spot
      const fi = pressed.indexOf('fire'); if (fi >= 0) pressed.splice(fi, 1);
      if (inp.hit(...this.k('fire')) && this.strikeX !== null) this.cmd({ t: 'cmd', cmd: 'strike', x: this.strikeX });
    }
    const sig = held.join(',');
    if (sig !== this.sentHeld || pressed.length || released.length) {
      this.sentHeld = sig;
      ses.send({ t: 'input', held, pressed, released });
    }
  }

  /** UI command: the host applies it, the friend sends it. */
  private cmd(m: NetMsg & { t: 'cmd' }): void {
    if (this.role === 'guest') { this.net!.session.send(m); return; }
    const b = this.battle;
    if (m.cmd === 'select') b.selectWeapon(m.id);
    else if (m.cmd === 'skip') b.skipTurn();
  }

  private sideControls(): HTMLElement {
    const btn = (label: string, title: string, fn: () => void) => h('button', { class: 'round-btn', title, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); fn(); } }, label);
    return h('div', { class: 'side-controls' },
      btn('+', 'Zoom in (+ / wheel)', () => this.renderer.cam.zoomBy(1.2)),
      btn('−', 'Zoom out (- / wheel)', () => this.renderer.cam.zoomBy(1 / 1.2)),
      btn('⌖', `Re-centre camera (${keyLabel(this.keys?.center?.[0] ?? 'KeyC')})`, () => { this.renderer.cam.manualT = 0; }),
      btn('🐞', 'Debug overlay', () => this.toggleDebug()),
      btn('⏭', 'Skip turn', () => { if (this.battle.isLocalTurn()) this.cmd({ t: 'cmd', cmd: 'skip' }); }),
      btn('☰', 'Menu (Esc)', () => this.pauseMenu()),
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
    if (this.role === 'guest') {
      if (b.isLocalTurn() && !this.openModal) {
        const c = b.current()!;
        for (let i = 1; i <= 8; i++) if (inp.hit(`Digit${i}`)) { const id = c.quickBar[i - 1]; if (id && !(c.ammo[id] === -1 || c.ammo[id] > 0)) toast('No ammo for that weapon', 'bad'); }
        this.guestStrike();
        this.sendControls();
      } else if (this.sentHeld) { this.sentHeld = ''; this.net!.session.send({ t: 'input', held: [], pressed: [], released: [] }); }
    } else if (!blocked) {
      if (b.isLocalTurn() && !this.openModal) this.control(inp, this.k);
      else if (b.isPlayerTurn() && b.currentId === this.remoteHero()?.id) { this.control(this.remote, this.remoteK); this.remote.endFrame(); }
    }
    inp.endFrame();
  }

  /** Friend's screen: the airstrike marker is placed locally and the spot is sent to the host. */
  private guestStrike(): void {
    const b = this.battle, c = b.current()!, inp = this.input;
    const spec = getItem(c.weaponId)?.weapon;
    if (!spec?.targeted || !b.canAim()) { this.strikeX = null; return; }
    if (this.strikeX === null) this.strikeX = b.enemiesOf(c)[0]?.x ?? c.x + 300;
    const toX = (sx: number, sy: number) => Math.max(20, Math.min(b.width - 20, this.renderer.cam.screenToWorld(sx, sy).x));
    if (inp.mousePressed) this.strikeX = toX(inp.mouse.x, inp.mouse.y);
    if (inp.dblClick) { this.strikeX = toX(inp.dblClick.x, inp.dblClick.y); this.cmd({ t: 'cmd', cmd: 'strike', x: this.strikeX }); }
  }

  /** Turn controls for the active hero, from the keyboard or from the friend. */
  private control(inp: ControlInput, k: (a: Action) => string[]): void {
    const b = this.battle, c = b.current()!;
    const local = inp !== this.remote;
    if (inp.hit(...k('jump'))) b.jump(false);
    if (inp.hit(...k('backflip'))) b.jump(true);
    if (!local && inp.hit(...k('skip'))) b.skipTurn();
    for (let i = 1; i <= 8; i++) if (inp.hit(`Digit${i}`)) { const id = c.quickBar[i - 1]; if (id && !b.selectWeapon(id) && local) toast('No ammo for that weapon', 'bad'); }

    const spec = getItem(c.weaponId)?.weapon;
    // keyboard fires; the mouse is for the camera, plus double-click targeting for the airstrike.
    const firePressed = inp.hit(...k('fire'));
    const fireReleased = inp.up(...k('fire'));
    if (spec?.targeted && b.canAim()) {
      if (this.strikeX === null) this.strikeX = (b.enemiesOf(c)[0]?.x ?? c.x + 300);
    } else this.strikeX = null;
    if ((c.rope || spec?.kind === 'grapple') && firePressed && b.canMove()) {
      b.useGrapple();
    } else if (spec && b.canAim()) {
      const instant = spec.fixedPower || ['jetpack', 'heal', 'shield', 'bunker', 'drill', 'dynamite'].includes(spec.kind);
      if (spec.targeted) {
        if (!local) return; // the friend sends the airstrike spot as a command
        // a left click moves the marker; a double-click drops the airstrike right there
        if (inp.mousePressed) this.strikeX = Math.max(20, Math.min(b.width - 20, this.renderer.cam.screenToWorld(inp.mouse.x, inp.mouse.y).x));
        if (inp.dblClick) { this.strikeX = Math.max(20, Math.min(b.width - 20, this.renderer.cam.screenToWorld(inp.dblClick.x, inp.dblClick.y).x)); b.fire(1, { x: this.strikeX, y: 0 }); }
        else if (firePressed && this.strikeX !== null) b.fire(1, { x: this.strikeX, y: 0 });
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
    if (this.role === 'guest') {
      // the host runs the fight; here only effects move. The airstrike marker still slides with left/right.
      if (this.strikeX !== null && b.isLocalTurn() && !this.openModal) {
        const l = this.input.down(...this.k('left')), r = this.input.down(...this.k('right'));
        if (l !== r) this.strikeX = Math.max(20, Math.min(b.width - 20, this.strikeX + (l ? -1 : 1) * 650 * dt));
      }
      b.guestTick(dt);
      this.smooth.tick(b, dt);
      this.afterTick();
      return;
    }
    if ((this.paused || this.openModal) && !this.net) return;
    if (b.isPlayerTurn()) {
      const remote = b.currentId === this.remoteHero()?.id;
      if (remote && this.friendGone) { if (b.phase === 'aim') b.skipTurn(); }
      else if (remote) this.held(this.remote, this.remoteK, dt);
      else if (!this.paused && !this.openModal) this.held(this.input, this.k, dt);
    }
    b.update(dt);
    if (this.role === 'host') {
      b.netOut!.sounds.push(...b.sounds);
      this.snapT += dt;
      if (this.snapT >= (this.net!.session.relayed ? SNAP_RELAY : SNAP_EVERY) || b.phase === 'over') { this.snapT = 0; this.net!.session.send({ t: 'snap', s: makeSnap(b) }); }
    }
    this.afterTick();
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
    } else if (this.strikeX !== null) {
      if (dir) this.strikeX = Math.max(20, Math.min(b.width - 20, this.strikeX + dir * 650 * dt));
      if (b.canAim() && (upK || downK)) b.setAim(c.aimAngle + (upK ? 1 : -1) * 1.3 * dt);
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
    if ((!this.paused && !this.openModal) || this.net) this.renderer.update(frameDt);
    this.renderer.cam.resize(this.canvas.width / devicePixelRatio, this.canvas.height / devicePixelRatio);
    g.save();
    g.scale(devicePixelRatio, devicePixelRatio);
    this.renderer.draw(g, { debug: this.debug, mouseWorld: this.input.mouse.inside ? this.mouseWorld() : null, fps: this.fps, strikeX: this.strikeX });
    g.restore();
    this.updateDock();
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
    c.quickBar.slice(0, 8).forEach((id, i) => {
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
    this.dock.append(h('button', { class: 'slot arsenal-btn', title: 'Full arsenal (Q)', disabled: !can, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); this.arsenal(); } }, h('span', { class: 'grid-ico' }, '▦'), h('span', { class: 'key' }, 'Q')));
  }

  private arsenal(): void {
    const b = this.battle, c = b.current();
    if (!c || !b.canAim() || !b.isLocalTurn() || this.openModal) return;
    const m = modal('Arsenal', () => { this.openModal = null; }, 'arsenal');
    this.openModal = m;
    const cols = h('div', { class: 'arsenal-cols' });
    for (const sub of ['close_range', 'special', 'long_range'] as const) {
      const col = h('div', { class: 'arsenal-col' }, h('h3', {}, SUBCATEGORY_LABEL[sub]));
      const grid = h('div', { class: 'arsenal-grid' });
      for (const it of ITEMS.filter((i) => isWeapon(i) && i.subCategory === sub).sort((a, b2) => priceValue(a) - priceValue(b2))) {
        const ammo = c.ammo[it.id];
        const has = ammo === -1 || (ammo ?? 0) > 0;
        grid.append(h('button', {
          class: `acell ${has ? '' : 'locked'} ${c.weaponId === it.id ? 'sel' : ''}`,
          title: `${it.name}\n${it.description}\nDamage: ${damageText(it)}\nUses this battle: ${ammo === -1 ? 'unlimited' : ammo ?? 0}`, disabled: !has,
          onclick: () => { this.cmd({ t: 'cmd', cmd: 'select', id: it.id }); m.close(); },
        }, h('img', { src: iconURL(it, 96), alt: '' }), h('span', { class: 'ammo' }, ammo === undefined ? '—' : ammo === -1 ? '∞' : `×${ammo}`), h('span', { class: 'nm' }, it.name)));
      }
      col.append(grid);
      cols.append(col);
    }
    m.body.append(cols, h('p', { class: 'hint' }, 'Greyed weapons are not owned (buy them in the Shop) or have no uses left this battle.'));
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
        h('button', { class: 'btn red', onclick: () => { m.close(); this.forfeit(); } }, this.role === 'guest' ? 'Leave fight' : 'Forfeit'),
      ),
    );
  }

  private forfeit(): void {
    const b = this.battle;
    if (this.role === 'guest') {
      // leaving: the host carries on alone; no rewards for you
      this.net!.session.send({ t: 'cmd', cmd: 'leave' });
      this.settled = true;
      this.onExit(null, false);
      return;
    }
    for (const c of b.alive('player')) { c.hp = 0; c.alive = false; }
    b.endTurn();
  }

  private results(): void {
    if (this.disposed) return;
    const payout = settleBattle(this.profile, this.battle);
    const win = payout.win;
    let rematch = false;
    const m = modal(win ? 'Victory!' : 'Defeat', () => { this.openModal = null; this.onExit(payout, rematch); }, `results ${win ? 'win' : 'lose'}`);
    this.openModal = m;
    const row = h('div', { class: 'reward-row' });
    const add = (label: string, icon: string | null, n: number | string) => row.append(h('div', { class: 'reward' }, icon ? h('img', { src: icon, alt: '' }) : h('span', { class: label === 'Coins' ? 'cur coin' : 'cur' }, label === 'Coins' ? '' : '★'), h('b', {}, `+${n}`), h('small', {}, label)));
    if (win) { add('Coins', null, payout.coins); add('XP', null, payout.xp); }
    if (payout.gems) add('Gems', iconURL({ icon: 'gem', color: '#5ad8ff' }, 40), payout.gems);
    for (const [mId, n] of Object.entries(payout.materials)) { const it = getItem(mId)!; add(this.net ? it.name : `${it.name} (crate)`, iconURL(it, 40), n); }
    if (payout.mask) { const it = getItem(payout.mask)!; add(`${it.name}, ${this.net ? 48 : 24}h`, iconURL(it, 40), 1); }
    if (payout.exclusive) { const it = getItem(payout.exclusive)!; add(`${it.name} (co-op exclusive)`, iconURL(it, 40), 1); }
    const p = this.profile;
    m.body.append(
      h('div', { class: 'ribbon' }, win ? 'Victory!' : 'Defeat'),
      h('p', { class: 'center' }, win ? (payout.exclusive ? `You and your friend earned ${getItem(payout.exclusive)!.name} for good!` : payout.mask ? `You claimed ${getItem(payout.mask)!.name} for ${this.net ? 48 : 24} hours. Equip it in Loadout.` : 'Well fought!') : 'No rewards for a defeat. Upgrade your gear and try again.'),
      row,
      payout.repeat && win ? h('p', { class: 'center small' }, 'You had already beaten this boss: half coins and XP, no gems.') : '',
      payout.levelsGained ? h('p', { class: 'center levelup' }, `LEVEL UP! You are now level ${p.level}. +${payout.levelsGained * 3} stat points (open Loadout).`) : '',
      h('div', { class: 'xpbar' }, h('div', { style: `width:${Math.round((p.xp / xpToNext(p.level)) * 100)}%` }), h('span', {}, `Lv ${p.level}  ${p.xp}/${xpToNext(p.level)} XP`)),
      h('p', { class: 'center small' }, `Damage dealt ${this.battle.stats.damageDealt} · taken ${this.battle.stats.damageTaken} · shots ${this.battle.stats.shots}`),
      h('div', { class: 'btn-row' },
        this.net ? '' : h('button', { class: 'btn', onclick: () => { rematch = true; m.close(); } }, 'Rematch'),
        h('button', { class: 'btn green', onclick: () => m.close() }, 'Back to Hub'),
      ),
    );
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
    ['Grappling hook', `${k('fire')} fires · ${k('up')}/${k('down')} climb · ${k('left')}/${k('right')} swing · ${k('fire')} releases`],
    [`${k('jump')} / ${k('backflip')}`, 'Jump / backflip (higher, further back, with a full spin)'],
    [`${k('jump')} ${k('jump')}`, 'Felids: double-tap to climb. Walk on walls and ceilings with left/right, tap Jump to let go'],
    [`${k('up')} with Jetpack`, 'Fly (steer left/right). Wyrmlings: jump, then hold to fly'],
    [`${k('up')} in the air`, 'Corvids glide'],
    ['1 – 8', 'Quick-bar weapons'],
    [`${k('arsenal')} / Tab`, 'Full arsenal grid'],
    [`Wheel, ${k('zoomIn')} / ${k('zoomOut')}`, 'Zoom (mouse is for the camera only)'],
    ['Right-drag', `Pan camera (${k('center')} re-centres)`],
    [k('debug'), 'Debug overlay (AI trajectory, hitboxes, wind)'],
    [k('skip'), 'Skip turn'],
    ['Esc', 'Pause / menu'],
  ];
}
