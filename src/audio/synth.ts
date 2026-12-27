/** Tiny Web Audio synth: the fight's sounds are generated. The victory and defeat screens play files (src/audio/resultSounds.ts). */
import type { SoundEvent } from '../game/battle';

/** The one-file build keeps its files inside the page as data: URLs, which some pages may not fetch. */
async function fileBytes(url: string): Promise<ArrayBuffer> {
  if (!url.startsWith('data:')) return (await fetch(url)).arrayBuffer();
  return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;
}

export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = true;

  /** Must be called from a user gesture (browser autoplay rules). */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol = 0.4, slideTo?: number, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay;
    const o = c.createOscillator(), gn = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(gn).connect(this.master!); o.start(t); o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol = 0.5, lp = 1200, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
    const gn = c.createGain(); gn.gain.value = vol;
    src.connect(f).connect(gn).connect(this.master!); src.start(t);
  }

  /** Air rushing past: noise through a band that slides up and back down. */
  private sweep(dur: number, vol: number, from: number, to: number) {
    const c = this.ctx!, t = c.currentTime, len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur * 0.4); f.frequency.exponentialRampToValueAtTime(from, t + dur);
    const gn = c.createGain(); gn.gain.value = vol;
    src.connect(f).connect(gn).connect(this.master!); src.start(t);
  }

  private files = new Map<string, Promise<AudioBuffer | null>>();
  private file(url: string): Promise<AudioBuffer | null> {
    let f = this.files.get(url);
    if (!f) this.files.set(url, f = fileBytes(url).then((b) => this.ctx!.decodeAudioData(b)).catch(() => null));
    return f;
  }

  /** Load sound files before they are needed, so the first one is on time. */
  preloadFiles(urls: string[]): void { if (this.ctx) for (const u of urls) void this.file(u); }

  /** Play a sound file. `rate` 2 is an octave higher. */
  playFile(url: string, volume = 1, rate = 1): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, asked = c.currentTime;
    void this.file(url).then((buffer) => {
      if (!buffer || c.currentTime - asked > 0.25) return; // still loading: too late to be in step with the picture
      const src = c.createBufferSource(), gn = c.createGain();
      src.buffer = buffer; src.playbackRate.value = rate; gn.gain.value = volume;
      src.connect(gn).connect(this.master!); src.start();
    });
  }

  play(e: SoundEvent): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    switch (e) {
      case 'boom': this.noise(0.7, 0.9, 700); this.tone(90, 0.5, 'sine', 0.6, 35); break;
      case 'small_boom': this.noise(0.3, 0.6, 1400); break;
      case 'shoot': this.noise(0.25, 0.4, 2500); this.tone(300, 0.2, 'square', 0.1, 120); break;
      case 'gun': this.noise(0.12, 0.6, 4000); break;
      case 'swing': this.noise(0.18, 0.3, 3000); this.tone(500, 0.15, 'sine', 0.1, 200); break;
      case 'hurt': this.tone(420, 0.12, 'square', 0.12, 260); break;
      case 'jump': this.tone(300, 0.15, 'sine', 0.2, 600); break;
      case 'splash': this.noise(0.6, 0.5, 900); this.tone(200, 0.3, 'sine', 0.2, 80); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'sine', 0.2, undefined, i * 0.08)); break;
      case 'shield': this.tone(220, 0.4, 'triangle', 0.25, 660); break;
      case 'zap': this.noise(0.2, 0.4, 6000); this.tone(1200, 0.2, 'sawtooth', 0.12, 300); break;
      case 'freeze': this.tone(1500, 0.4, 'sine', 0.15, 700); break;
      case 'turn': this.tone(660, 0.1, 'sine', 0.15); this.tone(880, 0.12, 'sine', 0.15, undefined, 0.09); break;
      case 'click': this.tone(900, 0.04, 'square', 0.08); break;
      case 'tick': this.tone(1300, 0.03, 'square', 0.06); this.tone(650, 0.05, 'triangle', 0.08, undefined, 0.01); break;
      case 'anvil': this.tone(1760, 0.35, 'triangle', 0.18, 1700); this.tone(2640, 0.25, 'sine', 0.1); this.noise(0.08, 0.5, 5000); break;
      case 'rope_fire': this.tone(170, 0.16, 'square', 0.16, 420); this.noise(0.35, 0.3, 2600, 0.02); break;
      case 'rope_thunk': this.tone(150, 0.16, 'triangle', 0.6, 55); this.noise(0.07, 0.7, 900); this.tone(1250, 0.12, 'triangle', 0.1, 1100, 0.01); break;
      case 'rope_creak': [0, 0.05, 0.11, 0.18].forEach((d, i) => this.tone(120 + i * 22 + Math.random() * 25, 0.06, 'sawtooth', 0.07, 95 + i * 20, d)); break;
      case 'rope_whoosh': this.sweep(0.45, 0.55, 500, 2600); break;
      case 'barrel_place': this.tone(95, 0.22, 'triangle', 0.7, 48); this.noise(0.09, 0.8, 700); this.tone(310, 0.3, 'triangle', 0.16, 270, 0.02); this.tone(523, 0.22, 'sine', 0.07, 500, 0.02); break;
      case 'barrel_ping': this.tone(2350, 0.4, 'triangle', 0.24, 2250); this.tone(3710, 0.26, 'sine', 0.13, 3600); this.noise(0.03, 0.5, 8000); break;
      case 'barrel_clang': this.tone(240, 0.3, 'triangle', 0.34, 205); this.tone(655, 0.22, 'triangle', 0.14, 610); this.noise(0.06, 0.45, 2200); break;
      case 'barrel_whoosh': this.sweep(0.5, 0.8, 260, 1500); break;
      case 'barrel_boom': this.sweep(0.3, 0.9, 400, 2600); this.noise(1.1, 1, 520, 0.05); this.tone(75, 0.75, 'sine', 0.8, 26, 0.05); this.noise(0.25, 0.5, 3200, 0.05); [0.28, 0.41, 0.57].forEach((d, i) => this.tone(900 - i * 190, 0.12, 'triangle', 0.08, 700 - i * 170, d)); break;
      case 'meteor_rumble': this.noise(2.4, 1.1, 150); this.tone(46, 2.2, 'sawtooth', 0.35, 30); this.tone(62, 1.8, 'sine', 0.6, 38, 0.15); [0.3, 0.8, 1.25].forEach((d) => this.noise(0.6, 0.5, 260, d)); break;
      case 'meteor_whistle': { const f = 420 + Math.random() * 160; this.tone(f, 1.5, 'sine', 0.13, f * 3.6); this.tone(f * 1.01, 1.5, 'triangle', 0.06, f * 3.7); this.noise(1.4, 0.12, 1800, 0.1); break; }
      case 'meteor_boom': this.noise(1.2, 1.2, 420); this.tone(68, 0.95, 'sine', 0.95, 22); this.noise(0.18, 0.7, 3600); [0.22, 0.36, 0.55, 0.7].forEach((d) => this.noise(0.09, 0.28, 900 + Math.random() * 700, d)); break;
      case 'fire_crackle': this.noise(2.6, 0.22, 420, 0.5); for (let i = 0; i < 26; i++) this.noise(0.02 + Math.random() * 0.035, 0.2 + Math.random() * 0.35, 2500 + Math.random() * 4000, 0.5 + Math.random() * 2.3); break;
      case 'radio': this.noise(0.05, 0.35, 5200); [0.04, 0.17].forEach((d) => { this.tone(1480, 0.085, 'square', 0.13, 1470, d); this.tone(1110, 0.085, 'triangle', 0.1, 1105, d); }); this.noise(0.12, 0.25, 4200, 0.27); break;
      case 'planes': [92, 97, 139].forEach((f) => this.tone(f * 1.25, 2.6, 'sawtooth', 0.13, f * 0.8)); this.sweep(2.6, 0.5, 180, 700); break;
      case 'magnet_hum': this.tone(2350, 0.25, 'triangle', 0.2, 2250); this.tone(58, 1.05, 'sawtooth', 0.3, 118); this.tone(116, 1.05, 'square', 0.1, 236); this.tone(174, 1.05, 'sine', 0.3, 420); for (let i = 0; i < 12; i++) this.noise(0.02, 0.1 + i * 0.02, 5500, 0.05 + i * 0.078); break;
      case 'magnet_boom': this.noise(0.8, 1, 780); this.tone(105, 0.55, 'sine', 0.7, 32); this.tone(1320, 0.5, 'triangle', 0.12, 1180, 0.02); this.noise(0.15, 0.4, 5200); break;
      case 'swap_zwip': this.tone(260, 0.16, 'sawtooth', 0.16, 2600); this.tone(390, 0.16, 'sine', 0.3, 3100); this.tone(2400, 0.22, 'sine', 0.22, 480, 0.13); this.sweep(0.22, 0.3, 900, 5200); break;
      case 'swap_miss': this.tone(1500, 0.28, 'sawtooth', 0.12, 170); this.tone(900, 0.3, 'sine', 0.2, 120, 0.02); break;
      case 'titan_clunk': this.tone(88, 0.28, 'triangle', 0.85, 40); this.tone(196, 0.24, 'triangle', 0.3, 170); this.noise(0.08, 0.8, 620); break;
      case 'titan_tick': this.tone(980, 0.04, 'square', 0.09); this.tone(420, 0.07, 'triangle', 0.16, 380, 0.01); break;
      case 'titan_boom': this.noise(0.12, 0.9, 4200); this.noise(2, 1.3, 340); this.tone(58, 1.5, 'sine', 1, 18); this.tone(36, 1.9, 'triangle', 0.7, 20, 0.05); [0.35, 0.5, 0.68, 0.9, 1.15].forEach((d) => this.noise(0.1, 0.32, 700 + Math.random() * 700, d)); break;
      case 'key_turn': this.noise(0.04, 0.5, 5200); this.tone(820, 0.06, 'square', 0.1, 700); this.noise(0.05, 0.7, 3200, 0.16); this.tone(420, 0.12, 'triangle', 0.35, 240, 0.16); break;
      case 'chest_open': this.noise(0.5, 0.7, 900); this.tone(110, 0.4, 'sine', 0.6, 50); [659, 880, 1109, 1319, 1760].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16, undefined, 0.08 + i * 0.05)); this.sweep(0.6, 0.35, 900, 5200); break;
      case 'fanfare': ([[523, 0, 0.16], [523, 0.16, 0.16], [523, 0.32, 0.16], [698, 0.48, 0.5], [622, 0.9, 0.2], [784, 1.1, 1.1]] as const).forEach(([f, d, l]) => { this.tone(f, l + 0.12, 'sawtooth', 0.13, undefined, d); this.tone(f * 1.25, l + 0.12, 'triangle', 0.2, undefined, d); this.tone(f * 1.5, l + 0.12, 'triangle', 0.14, undefined, d); }); break;
      case 'bounce': this.tone(180, 0.06, 'sine', 0.15); break;
      case 'phase': this.tone(110, 0.8, 'sawtooth', 0.25, 55); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.25, undefined, i * 0.12)); break;
      case 'lose': [392, 330, 262].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.25, undefined, i * 0.18)); break;
    }
  }
}

export const synth = new Synth();
