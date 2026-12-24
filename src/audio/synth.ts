/** Tiny Web Audio synth: every sound is generated, no audio files. */
import type { SoundEvent } from '../game/battle';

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
      case 'bounce': this.tone(180, 0.06, 'sine', 0.15); break;
      case 'phase': this.tone(110, 0.8, 'sawtooth', 0.25, 55); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.25, undefined, i * 0.12)); break;
      case 'lose': [392, 330, 262].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.25, undefined, i * 0.18)); break;
    }
  }
}

export const synth = new Synth();
