/**
 * Online co-op over WebRTC (PeerJS). No game server: the host's browser runs the fight and streams
 * snapshots; the friend's browser draws them and sends its controls back. A free public broker
 * (0.peerjs.com) only introduces the two browsers to each other via a 5-letter room code.
 */
import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import type { Profile } from '../data/types';
import type { BattleSetup } from '../game/battle';
import { MqttLink, RelayConn, relayTopic } from './relay';

type Conn = DataConnection | RelayConn;
type Wire = { f?: string; to?: string; m?: NetMsg; t?: 'relay-hello' | 'relay-ok' };

export type Role = 'host' | 'guest';

/** guest -> host controls: held actions, edges since the last message, and UI commands */
export interface InputMsg { t: 'input'; held: string[]; pressed: string[]; released: string[] }
export type CmdMsg = { t: 'cmd'; cmd: 'select'; id: string } | { t: 'cmd'; cmd: 'skip' } | { t: 'cmd'; cmd: 'strike'; x: number } | { t: 'cmd'; cmd: 'leave' };
export type NetMsg =
  | { t: 'hello'; profile: Profile }
  | { t: 'lobby'; host: Profile; bossId: string | null }
  | { t: 'start'; setup: BattleSetup; host: Profile; guestHeroId: string }
  | { t: 'snap'; s: Record<string, unknown> }
  | InputMsg
  | CmdMsg
  | { t: 'bye' };

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const makeCode = (rnd = Math.random): string => Array.from({ length: 5 }, () => ALPHABET[Math.floor(rnd() * ALPHABET.length)]).join('');
export const normCode = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const peerId = (code: string) => `boomburrow-${code}`;

/**
 * How the two browsers find a path to each other across different networks:
 * - STUN servers let most home routers connect directly.
 * - A TURN server relays the traffic when a direct path is impossible (strict or mobile NAT).
 *   Set VITE_TURN_URLS (comma separated), VITE_TURN_USERNAME and VITE_TURN_CREDENTIAL at build time
 *   (e.g. as GitHub repository secrets for the Pages workflow) to add one.
 */
export async function iceServers(): Promise<RTCIceServer[]> {
  const list: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    // PeerJS's own public relay (its default, kept because setting iceServers replaces the defaults)
    { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
  ];
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const urls = env.VITE_TURN_URLS?.split(',').map((s) => s.trim()).filter(Boolean);
  if (urls?.length) list.push({ urls, username: env.VITE_TURN_USERNAME ?? '', credential: env.VITE_TURN_CREDENTIAL ?? '' });
  // a second free relay on ports 80/443, which get through most firewalls
  const relay = await openRelay(); if (relay) list.push(relay);
  return list;
}

/**
 * Free fallback relay: Metered's Open Relay project publishes a shared secret for its "static auth"
 * TURN server. Credentials follow the TURN REST scheme: username "<expiry>:<name>",
 * password base64(HMAC-SHA1(secret, username)), made in the browser with WebCrypto.
 */
const OPEN_RELAY = { host: 'staticauth.openrelay.metered.ca', secret: 'openrelayprojectsecret' };
async function openRelay(): Promise<RTCIceServer | null> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return null;
    const username = `${Math.floor(Date.now() / 1000) + 12 * 3600}:boomburrow`;
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(OPEN_RELAY.secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(username)));
    const credential = btoa(String.fromCharCode(...sig));
    const h = OPEN_RELAY.host;
    return { urls: [`turn:${h}:80`, `turn:${h}:80?transport=tcp`, `turn:${h}:443`, `turns:${h}:443?transport=tcp`], username, credential };
  } catch { return null; }
}

/** ?peerhost=localhost:9000 points at a self-hosted PeerJS server (used by the tests). */
async function peerOptions(): Promise<PeerOptions> {
  const config = { iceServers: await iceServers() };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('peerhost') : null;
  if (!q) return { debug: 0, config };
  const [host, port] = q.split(':');
  return { host, port: Number(port) || 9000, path: '/', secure: false, debug: 0, config };
}

/** One co-op connection, from lobby to the end of the fight. */
export class CoopSession {
  peer: Peer | null = null;
  conn: Conn | null = null;
  private link: MqttLink | null = null;
  /** live connection steps, shown in the lobby so a failure says where it broke */
  info = { direct: 'starting', relay: 'starting' };
  onInfo: () => void = () => {};
  private setInfo(k: 'direct' | 'relay', v: string): void { this.info[k] = v; this.onInfo(); }
  /** true when the fight runs through the backup web relay instead of a direct connection */
  get relayed(): boolean { return !!(this.conn as RelayConn | null)?.relay; }
  code = '';
  friend: Profile | null = null;
  closed = false;
  private handlers = new Set<(m: NetMsg) => void>();
  private closeHandlers = new Set<() => void>();

  constructor(readonly role: Role) {}

  on(f: (m: NetMsg) => void): () => void { this.handlers.add(f); return () => this.handlers.delete(f); }
  onClose(f: () => void): () => void { this.closeHandlers.add(f); return () => this.closeHandlers.delete(f); }
  send(m: NetMsg): void { if (this.conn?.open) this.conn.send(m); }
  get connected(): boolean { return !!this.conn?.open; }

  private attach(conn: Conn): void {
    this.conn = conn;
    conn.on('data', (d) => { for (const f of [...this.handlers]) f(d as NetMsg); });
    conn.on('close', () => this.lost());
    conn.on('error', () => this.lost());
  }

  private lost(): void {
    if (this.closed) return;
    this.conn = null;
    for (const f of [...this.closeHandlers]) f();
  }

  /** Host: claim a room code and wait for the friend. Resolves with the code once the broker accepts it. */
  async host(onFriend: (conn: Conn) => void, tries = 4): Promise<string> {
    const opts = await peerOptions();
    return new Promise((resolve, reject) => {
      const code = makeCode();
      const peer = new Peer(peerId(code), opts);
      this.peer = peer;
      peer.on('open', () => { this.setInfo('direct', 'ready'); this.code = code; resolve(code); void this.hostRelay(code, onFriend); });
      peer.on('connection', (conn) => {
        if (this.conn?.open) { conn.on('open', () => conn.close()); return; } // room is full
        conn.on('open', () => { this.attach(conn); onFriend(conn); });
      });
      peer.on('error', (err: { type?: string }) => {
        if (err.type === 'unavailable-id' && tries > 0) { peer.destroy(); this.host(onFriend, tries - 1).then(resolve, reject); return; }
        if (this.code || err.type === 'browser-incompatible') { if (!this.code) reject(new Error(err.type)); return; }
        // the PeerJS broker is unreachable: run the room on the backup relay alone
        peer.destroy(); this.setInfo('direct', `unavailable (${err.type ?? 'error'})`);
        this.code = code; resolve(code); void this.hostRelay(code, onFriend);
      });
      peer.on('disconnected', () => { if (!this.closed && peer && !peer.destroyed) try { peer.reconnect(); } catch { /* ignore */ } });
    });
  }

  /** Host: also listen on the backup relay, for friends whose network blocks direct connections. */
  private async hostRelay(code: string, onFriend: (conn: Conn) => void): Promise<void> {
    let guest = '';
    let rc: RelayConn | null = null;
    try {
      this.link = await MqttLink.connect(relayTopic(code, 'g2h'), (_t, raw) => {
        let w: Wire; try { w = JSON.parse(raw) as Wire; } catch { return; }
        if (w.t === 'relay-hello' && w.f) {
          if (this.closed) return;
          if ((!guest || !rc?.open) && !this.conn?.open) {
            guest = w.f;
            rc = new RelayConn(this.link!, relayTopic(code, 'h2g'), guest);
            this.attach(rc);
            onFriend(rc);
          }
          if (w.f === guest) this.link!.publish(relayTopic(code, 'h2g'), JSON.stringify({ t: 'relay-ok', to: guest }));
        } else if (w.m && w.f === guest && rc) rc.receive(w.m);
      }, () => rc?.drop());
      this.setInfo('relay', 'ready');
      if (this.closed) this.link.close();
    } catch (e) { this.setInfo('relay', `unavailable (${e instanceof Error ? e.message : 'error'})`); }
  }

  /** Friend: join the host's room. Tries a direct connection first, then the backup relay. */
  async join(code: string, timeoutMs = 30000, directMs = 9000): Promise<void> {
    const opts = await peerOptions();
    return new Promise((resolve, reject) => {
      const peer = new Peer(opts);
      this.peer = peer;
      this.code = code;
      let done = false, noRoom = false, relayStarted = false, relayFailed = false;
      const fail = (why: string) => { if (!done) { done = true; clearTimeout(tm); clearTimeout(fb); reject(new Error(why)); } };
      const win = (conn: Conn) => { if (done) { try { conn.close(); } catch { /* ignore */ } return; } done = true; clearTimeout(tm); clearTimeout(fb); this.attach(conn); resolve(); };
      const tm = setTimeout(() => fail(noRoom ? 'no-room' : 'timeout'), timeoutMs);
      const tryRelay = () => {
        if (relayStarted || done) return;
        relayStarted = true;
        this.setInfo('relay', 'connecting');
        void this.joinRelay(code, () => done).then((rc) => { if (rc) win(rc); }, (e) => { relayFailed = true; this.setInfo('relay', `unavailable (${e instanceof Error ? e.message : 'error'})`); if (noRoom) fail('no-room'); });
      };
      const fb = setTimeout(tryRelay, directMs);
      this.setInfo('direct', 'connecting'); this.setInfo('relay', 'waiting');
      peer.on('open', () => {
        this.setInfo('direct', 'looking for the room');
        const conn = peer.connect(peerId(code), { reliable: true, serialization: 'json' });
        conn.on('open', () => win(conn));
      });
      peer.on('error', (err: { type?: string }) => {
        this.setInfo('direct', err.type === 'peer-unavailable' ? 'room not found' : `failed (${err.type ?? 'error'})`);
        if (err.type === 'peer-unavailable') { noRoom = true; if (relayFailed) fail('no-room'); }
        if (err.type === 'browser-incompatible') { fail('browser-incompatible'); return; }
        tryRelay();
      });
    });
  }

  /** Friend side of the backup relay: say hello until the host answers. */
  private async joinRelay(code: string, given: () => boolean): Promise<RelayConn | null> {
    const me = Math.random().toString(36).slice(2, 10);
    let rc: RelayConn | null = null;
    let ok: () => void = () => {};
    const answered = new Promise<void>((r) => { ok = r; });
    const link = await MqttLink.connect(relayTopic(code, 'h2g'), (_t, raw) => {
      let w: Wire; try { w = JSON.parse(raw) as Wire; } catch { return; }
      if (w.to !== me) return;
      if (w.t === 'relay-ok') ok();
      else if (w.m && rc) rc.receive(w.m);
    }, () => rc?.drop());
    this.setInfo('relay', 'connected, waiting for the host to answer');
    rc = new RelayConn(link, relayTopic(code, 'g2h'), me);
    const hello = () => link.publish(relayTopic(code, 'g2h'), JSON.stringify({ t: 'relay-hello', f: me }));
    hello();
    const iv = setInterval(() => { if (given()) { clearInterval(iv); link.close(); } else hello(); }, 1500);
    await answered;
    clearInterval(iv);
    if (given()) { link.close(); return null; }
    this.link = link;
    return rc;
  }

  close(): void {
    if (this.closed) return;
    try { this.send({ t: 'bye' }); } catch { /* ignore */ }
    this.closed = true;
    const peer = this.peer;
    const link = this.link;
    setTimeout(() => { try { this.conn?.close(); peer?.destroy(); link?.close(); } catch { /* ignore */ } }, 150);
  }
}

/** Human-readable reason a connection failed. */
export function netError(e: unknown): string {
  const t = e instanceof Error ? e.message : String(e);
  if (t === 'no-room') return 'No room with that code. Check the code with your friend.';
  if (t === 'timeout') return 'Could not connect to your friend in time. Both of you reload the page (Ctrl+F5), make a new room and try again.';
  if (t === 'browser-incompatible') return 'This browser does not support online play.';
  return 'Online play could not connect. If you are playing inside Claude, download the game file and open it in your browser instead.';
}

/** Host side: the friend's controls, in the same shape BattleView reads from the keyboard. */
export class RemoteInput {
  private held = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  mousePressed = false;
  dblClick: { x: number; y: number } | null = null;
  mouse = { x: 0, y: 0, inside: false };
  feed(m: InputMsg): void {
    for (const a of m.pressed) this.pressed.add(a);
    for (const a of m.released) this.released.add(a);
    this.held = new Set(m.held);
  }
  clear(): void { this.held.clear(); this.pressed.clear(); this.released.clear(); }
  down(...codes: string[]): boolean { return codes.some((c) => this.held.has(c)); }
  hit(...codes: string[]): boolean { return codes.some((c) => this.pressed.has(c)); }
  up(...codes: string[]): boolean { return codes.some((c) => this.released.has(c)); }
  endFrame(): void { this.pressed.clear(); this.released.clear(); }
}
