/**
 * Online co-op over WebRTC (PeerJS). No game server: the host's browser runs the fight and streams
 * snapshots; the friend's browser draws them and sends its controls back. A free public broker
 * (0.peerjs.com) only introduces the two browsers to each other via a 5-letter room code.
 */
import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import type { Profile } from '../data/types';
import type { BattleSetup } from '../game/battle';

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
export function iceServers(): RTCIceServer[] {
  const list: RTCIceServer[] = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const urls = env.VITE_TURN_URLS?.split(',').map((s) => s.trim()).filter(Boolean);
  if (urls?.length) list.push({ urls, username: env.VITE_TURN_USERNAME ?? '', credential: env.VITE_TURN_CREDENTIAL ?? '' });
  return list;
}

/** ?peerhost=localhost:9000 points at a self-hosted PeerJS server (used by the tests). */
function peerOptions(): PeerOptions {
  const config = { iceServers: iceServers() };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('peerhost') : null;
  if (!q) return { debug: 0, config };
  const [host, port] = q.split(':');
  return { host, port: Number(port) || 9000, path: '/', secure: false, debug: 0, config };
}

/** One co-op connection, from lobby to the end of the fight. */
export class CoopSession {
  peer: Peer | null = null;
  conn: DataConnection | null = null;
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

  private attach(conn: DataConnection): void {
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
  host(onFriend: (conn: DataConnection) => void, tries = 4): Promise<string> {
    return new Promise((resolve, reject) => {
      const code = makeCode();
      const peer = new Peer(peerId(code), peerOptions());
      this.peer = peer;
      peer.on('open', () => { this.code = code; resolve(code); });
      peer.on('connection', (conn) => {
        if (this.conn?.open) { conn.on('open', () => conn.close()); return; } // room is full
        conn.on('open', () => { this.attach(conn); onFriend(conn); });
      });
      peer.on('error', (err: { type?: string }) => {
        if (err.type === 'unavailable-id' && tries > 0) { peer.destroy(); this.host(onFriend, tries - 1).then(resolve, reject); return; }
        if (!this.code) reject(new Error(err.type ?? 'error'));
      });
      peer.on('disconnected', () => { if (!this.closed && peer && !peer.destroyed) try { peer.reconnect(); } catch { /* ignore */ } });
    });
  }

  /** Friend: join the host's room. */
  join(code: string, timeoutMs = 25000): Promise<void> {
    return new Promise((resolve, reject) => {
      const peer = new Peer(peerOptions());
      this.peer = peer;
      this.code = code;
      let done = false;
      const fail = (why: string) => { if (!done) { done = true; reject(new Error(why)); } };
      const tm = setTimeout(() => fail('timeout'), timeoutMs);
      peer.on('open', () => {
        const conn = peer.connect(peerId(code), { reliable: true, serialization: 'json' });
        conn.on('open', () => { if (done) return; done = true; clearTimeout(tm); this.attach(conn); resolve(); });
      });
      peer.on('error', (err: { type?: string }) => { clearTimeout(tm); fail(err.type === 'peer-unavailable' ? 'no-room' : err.type ?? 'error'); });
    });
  }

  close(): void {
    if (this.closed) return;
    try { this.send({ t: 'bye' }); } catch { /* ignore */ }
    this.closed = true;
    const peer = this.peer;
    setTimeout(() => { try { this.conn?.close(); peer?.destroy(); } catch { /* ignore */ } }, 150);
  }
}

/** Human-readable reason a connection failed. */
export function netError(e: unknown): string {
  const t = e instanceof Error ? e.message : String(e);
  if (t === 'no-room') return 'No room with that code. Check the code with your friend.';
  if (t === 'timeout') return 'Could not reach your friend in time. Try again, or try another network.';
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
