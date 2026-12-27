/** The Meteor Shower's pictures around the fight: the target marker, the dark sky with red streaks, and the test level's metal block. */
import type { MeteorShower, MeteorSpot } from '../game/meteorShower';
import type { Camera } from './camera';

type G = CanvasRenderingContext2D;
const INK = '#2a1a2e';

/** The marked area: a glowing band down to the ground, arrows for the side they come from, a target on the ground. */
export function drawMeteorMark(g: G, spot: MeteorSpot, dir: 1 | -1, width: number, time: number): void {
  const main = spot.ok ? '#ff9a2a' : '#ff3b3b', half = width / 2, top = spot.y - 520, lean = -dir * 150, pulse = 0.5 + 0.5 * Math.sin(time * 5);
  g.save(); g.translate(spot.x, 0); g.lineJoin = 'round'; g.lineCap = 'round';
  // the band leans towards the side they come from
  const band = g.createLinearGradient(0, top, 0, spot.y);
  band.addColorStop(0, spot.ok ? 'rgba(255,140,40,0)' : 'rgba(255,40,40,0)'); band.addColorStop(1, spot.ok ? 'rgba(255,140,40,.34)' : 'rgba(255,40,40,.42)');
  g.fillStyle = band; g.beginPath(); g.moveTo(-half + lean, top); g.lineTo(half + lean, top); g.lineTo(half, spot.y); g.lineTo(-half, spot.y); g.closePath(); g.fill();
  const edge = (color: string, w: number) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * half + lean * 0.45, spot.y - 234); g.lineTo(s * half, spot.y); } g.stroke(); };
  g.setLineDash([14, 13]); g.lineDashOffset = -time * 46; edge(INK, 7); edge(main, 3.6); g.setLineDash([]);
  // the area on the ground
  const line = (color: string, w: number) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(-half, spot.y - 14); g.lineTo(-half, spot.y + 10); g.moveTo(half, spot.y - 14); g.lineTo(half, spot.y + 10); g.moveTo(-half, spot.y - 2); g.lineTo(half, spot.y - 2); g.stroke(); };
  line(INK, 10); line(main, 5);
  if (spot.ok) for (let i = 0; i < 3; i++) {
    const go = (time * 0.8 + i / 3) % 1, x = (i - 1) * width * 0.3 + lean * 0.62 * (1 - go), y = spot.y - 330 + 215 * go;
    g.save(); g.translate(x, y); g.rotate(Math.atan2(215, -lean * 0.62)); g.globalAlpha = Math.sin(go * Math.PI);
    g.beginPath(); for (const [px, py] of [[-26, -7], [2, -7], [2, -17], [26, 0], [2, 17], [2, 7], [-26, 7]]) g.lineTo(px, py);
    g.closePath(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.fillStyle = i % 2 ? '#ffd83a' : main; g.fill(); g.restore();
  } else {
    // no entry
    g.translate(0, spot.y - 52); const k = 1 + pulse * 0.06; g.scale(k, k);
    g.beginPath(); g.arc(0, 0, 25, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.fillStyle = '#e0343c'; g.fill();
    for (const [c, w] of [[INK, 14], ['#fff', 8]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-9, -9); g.lineTo(9, 9); g.moveTo(9, -9); g.lineTo(-9, 9); g.stroke(); }
  }
  g.restore();
}

/** The sky darkens while a shower is on its way, and red streaks glow high up until the first meteors arrive. */
export class MeteorSky {
  private dark = 0;
  private streaks = 0;
  private dir = 1;
  private time = 0;

  update(s: MeteorShower | null, dt: number): void {
    this.time += dt;
    const to = (v: number, goal: number, rate: number) => v + (goal - v) * (1 - Math.exp(-dt * rate));
    if (s) this.dir = s.dir;
    this.dark = to(this.dark, s ? 1 : 0, s ? 4 : 1.6);
    this.streaks = to(this.streaks, s && s.drops.length ? 1 : 0, 5);
  }

  /** On the screen, behind the ground. */
  drawSky(g: G, cam: Camera): void {
    if (this.dark < 0.01) return;
    const W = cam.viewW, H = cam.viewH;
    g.save();
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, 'rgba(38,8,30,.9)'); sky.addColorStop(0.45, 'rgba(74,16,34,.72)'); sky.addColorStop(1, 'rgba(120,40,30,.4)');
    g.globalAlpha = this.dark; g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (this.streaks > 0.01) {
      g.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const go = (this.time * (0.42 + (i % 4) * 0.1) + i * 0.377) % 1, long = 90 + (i % 3) * 55;
        const x = W * (((i * 0.618) % 1) * 1.1 - 0.05) + this.dir * (go - 0.5) * 240, y = -20 + go * H * 0.3 + (i % 3) * 14;
        g.globalAlpha = this.streaks * Math.sin(go * Math.PI);
        const tx = x - this.dir * long * 0.55, ty = y - long * 0.85, fade = g.createLinearGradient(tx, ty, x, y);
        fade.addColorStop(0, 'rgba(255,50,40,0)'); fade.addColorStop(1, 'rgba(255,70,40,.95)');
        g.strokeStyle = fade; g.lineWidth = 11; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y); g.stroke();
        g.strokeStyle = '#ffd890'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - this.dir * 9, y - 14); g.lineTo(x, y); g.stroke();
      }
    }
    g.restore();
  }
}

/** Riveted steel, so it is clear what can't be destroyed. */
export function drawMetal(g: G, m: { x: number; y: number; w: number; h: number }): void {
  g.save(); g.translate(m.x, m.y); g.lineJoin = 'round';
  const steel = g.createLinearGradient(0, 0, m.w * 0.4, m.h); steel.addColorStop(0, '#d5dcee'); steel.addColorStop(0.5, '#929cbd'); steel.addColorStop(1, '#666b93');
  g.fillStyle = steel; g.fillRect(0, 0, m.w, m.h);
  g.fillStyle = '#565483'; g.fillRect(0, m.h - 16, m.w, 16); g.fillRect(m.w - 12, 0, 12, m.h);
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(8, m.h - 26); g.lineTo(8, 8); g.lineTo(m.w - 24, 8); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(m.w / 2, 0); g.lineTo(m.w / 2, m.h); g.stroke();
  for (const x of [20, m.w / 2 - 16, m.w / 2 + 16, m.w - 22]) for (const y of [22, m.h - 28]) {
    g.beginPath(); g.arc(x, y, 5.5, 0, Math.PI * 2); g.fillStyle = '#eef2fb'; g.fill(); g.lineWidth = 3; g.stroke();
  }
  g.lineWidth = 6; g.strokeRect(1, 1, m.w - 2, m.h - 2);
  g.restore();
}
