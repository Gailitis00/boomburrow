/** Explosive barrels and mines, in the style of the maps. (x, y) is where they stand. */
import type { Hazard } from '../game/battle';

const INK = '#2a1a2e';

export function drawHazard(g: CanvasRenderingContext2D, h: Hazard, time: number): void {
  const lit = h.fuse > 0 && Math.floor(time * 16) % 2 === 0;
  g.save();
  g.translate(h.x, h.y);
  g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = 2.6;
  if (h.kind === 'barrel') {
    const body = new Path2D('M-10 0Q-14 -14 -10 -28H10Q14 -14 10 0Z');
    g.fillStyle = lit ? '#fff3c0' : '#ff3b36'; g.fill(body);
    g.save(); g.clip(body);
    g.fillStyle = 'rgba(110,14,60,0.45)'; g.fillRect(4, -30, 12, 32);
    g.fillStyle = 'rgba(255,205,185,0.85)'; g.fillRect(-9, -30, 4, 32);
    g.fillStyle = '#5a4a78'; g.fillRect(-15, -25, 30, 4); g.fillRect(-15, -7, 30, 4);
    g.restore(); g.stroke(body);
    // flame sign
    g.fillStyle = '#ffdf3a'; g.lineWidth = 1.6;
    const f = new Path2D('M0 -20Q6 -15 4 -11Q3 -8 0 -8Q-4 -8 -4 -12Q-4 -14 -2 -15Q-1 -17 0 -20Z'); g.fill(f); g.stroke(f);
  } else {
    g.fillStyle = '#aab3e6';
    for (const a of [-2.5, -1.57, -0.64]) { g.beginPath(); g.moveTo(Math.cos(a) * 7, -4 + Math.sin(a) * 6); g.lineTo(Math.cos(a) * 14, -4 + Math.sin(a) * 12); g.lineWidth = 5; g.stroke(); }
    g.lineWidth = 2.6;
    const body = new Path2D('M-12 0Q-12 -11 0 -11Q12 -11 12 0Z'); g.fill(body);
    g.fillStyle = 'rgba(42,26,46,0.35)'; g.fill(new Path2D('M3 -11Q12 -10 12 0H4Z')); g.stroke(body);
    g.fillStyle = lit || Math.sin(time * 4 + h.x) > 0.2 ? '#ff3b30' : '#a81f3c';
    g.lineWidth = 1.6; g.beginPath(); g.arc(0, -6, 3.6, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  g.restore();
}
