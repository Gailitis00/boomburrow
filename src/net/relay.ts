/**
 * Backup co-op transport for networks where WebRTC cannot connect (strict NAT, blocked relays).
 * Messages go through a free public MQTT broker over a secure WebSocket (port 443-style wss),
 * which works anywhere a normal website works. A tiny MQTT 3.1.1 client: CONNECT, SUBSCRIBE,
 * PUBLISH at QoS 0 and PINGREQ, nothing else. Each room uses its own topics:
 *   boomburrow/v1/<code>/h2g  host -> friend
 *   boomburrow/v1/<code>/g2h  friend -> host
 */

const DEFAULT_BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
/** ?relay=ws://localhost:8888 points at a local broker (used by the tests). */
const BROKERS = (() => {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('relay') : null;
  return q ? [q] : DEFAULT_BROKERS;
})();
export const relayTopic = (code: string, dir: 'h2g' | 'g2h') => `boomburrow/v1/${code}/${dir}`;

const enc = new TextEncoder();
const dec = new TextDecoder();

function varLen(n: number): number[] {
  const out: number[] = [];
  do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; out.push(b); } while (n > 0);
  return out;
}
const str = (s: string): number[] => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type: number, body: number[]): Uint8Array<ArrayBuffer> {
  const head = [type, ...varLen(body.length)];
  const out = new Uint8Array(head.length + body.length);
  out.set(head, 0); out.set(body, head.length);
  return out;
}

/** One broker connection with a single subscribed topic. */
export class MqttLink {
  private ws: WebSocket | null = null;
  private buf = new Uint8Array(0);
  private ping: ReturnType<typeof setInterval> | null = null;
  private onMsg: (topic: string, payload: string) => void = () => {};
  private onDown: () => void = () => {};
  open = false;

  /** Connect to the first broker that answers, subscribe to `topic`. */
  static async connect(topic: string, onMsg: (topic: string, payload: string) => void, onDown: () => void): Promise<MqttLink> {
    const why: string[] = [];
    for (const url of BROKERS) {
      try { const l = new MqttLink(); await l.start(url, topic, onMsg, onDown); return l; } catch (e) { why.push(`${new URL(url).hostname.split('.')[1] ?? url}: ${e instanceof Error ? e.message : 'error'}`); }
    }
    throw new Error(why.join(', ') || 'relay');
  }

  private start(url: string, topic: string, onMsg: (t: string, p: string) => void, onDown: () => void): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url, 'mqtt');
      ws.binaryType = 'arraybuffer';
      this.ws = ws;
      let ready = false;
      const tm = setTimeout(() => { if (!ready) { try { ws.close(); } catch { /* ignore */ } reject(new Error('relay-timeout')); } }, 7000);
      ws.onopen = () => {
        const id = 'bb' + Math.random().toString(36).slice(2, 12);
        ws.send(packet(0x10, [...str('MQTT'), 4, 0x02, 0, 30, ...str(id)]));
      };
      ws.onmessage = (ev) => {
        const add = new Uint8Array(ev.data as ArrayBuffer);
        const all = new Uint8Array(this.buf.length + add.length); all.set(this.buf); all.set(add, this.buf.length);
        this.buf = all;
        for (;;) {
          if (this.buf.length < 2) break;
          let mult = 1, len = 0, i = 1, b = 0;
          do { if (i >= this.buf.length) return; b = this.buf[i++]; len += (b & 127) * mult; mult *= 128; } while (b & 128);
          if (this.buf.length < i + len) break;
          const type = this.buf[0] >> 4, body = this.buf.subarray(i, i + len);
          this.buf = this.buf.slice(i + len);
          if (type === 2) { // CONNACK
            if (body[1] !== 0) { reject(new Error('relay-refused')); return; }
            ws.send(packet(0x82, [0, 1, ...str(topic), 0]));
          } else if (type === 9) { // SUBACK
            ready = true; clearTimeout(tm); this.open = true;
            this.onMsg = onMsg; this.onDown = onDown;
            this.ping = setInterval(() => { if (ws.readyState === 1) ws.send(new Uint8Array([0xc0, 0])); }, 20000);
            resolve();
          } else if (type === 3) { // PUBLISH (QoS 0)
            const tl = (body[0] << 8) | body[1];
            const t = dec.decode(body.subarray(2, 2 + tl));
            this.onMsg(t, dec.decode(body.subarray(2 + tl)));
          }
        }
      };
      ws.onerror = () => { if (!ready) { clearTimeout(tm); reject(new Error('relay-error')); } };
      ws.onclose = () => { clearTimeout(tm); if (!ready) reject(new Error('relay-closed')); this.down(); };
    });
  }

  publish(topic: string, payload: string): void {
    if (this.ws?.readyState !== 1) return;
    this.ws.send(packet(0x30, [...str(topic), ...enc.encode(payload)]));
  }

  private down(): void {
    if (!this.open) return;
    this.open = false;
    if (this.ping) clearInterval(this.ping);
    this.onDown();
  }

  close(): void {
    if (this.ping) clearInterval(this.ping);
    const ws = this.ws; this.ws = null; this.open = false;
    try { ws?.send(new Uint8Array([0xe0, 0])); ws?.close(); } catch { /* ignore */ }
  }
}

type Ev = 'data' | 'close' | 'error' | 'open';
/**
 * A relay connection shaped like the bits of a PeerJS DataConnection that CoopSession uses
 * (open, send, on('data'|'close'|'error'), close), so the rest of the game cannot tell them apart.
 * The host side sends `{to, m}`, the friend side sends `{f, m}`, so strangers on the topic are ignored.
 */
export class RelayConn {
  open = true;
  readonly relay = true;
  private ls: Record<Ev, ((d?: unknown) => void)[]> = { data: [], close: [], error: [], open: [] };
  constructor(private link: MqttLink, private outTopic: string, private guestId: string, private isHost = outTopic.endsWith('/h2g')) {}
  on(ev: Ev, f: (d?: unknown) => void): void { this.ls[ev].push(f); }
  private emit(ev: Ev, d?: unknown): void { for (const f of [...this.ls[ev]]) f(d); }
  send(m: unknown): void {
    if (!this.open) return;
    this.link.publish(this.outTopic, JSON.stringify(this.isHost ? { to: this.guestId, m } : { f: this.guestId, m }));
  }
  /** A message from the other player. A 'bye' also ends the connection. */
  receive(m: unknown): void {
    if (!this.open) return;
    this.emit('data', m);
    if ((m as { t?: string }).t === 'bye') this.drop();
  }
  /** The other side or the broker went away. */
  drop(): void { if (!this.open) return; this.open = false; this.emit('close'); }
  close(): void { if (!this.open) return; this.open = false; this.link.close(); this.emit('close'); }
}
