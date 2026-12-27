/** The warm light under a desk lamp of a map. A picture only: it goes out when the shade is blown away. */
import type { GameMap } from '../maps';

type Pt = [number, number];

export function drawLampLight(g: CanvasRenderingContext2D, map: GameMap, isSolid?: (x: number, y: number) => boolean): void {
  const l = map.lampLight;
  if (!l || (isSolid && !isSolid(l.x, l.y))) return;
  const t = (l.tilt * Math.PI) / 180;
  const p = (x: number, y: number): Pt => [l.x + x * Math.cos(t) - y * Math.sin(t), l.y + x * Math.sin(t) + y * Math.cos(t)];
  const a = p(-96, 112), b = p(96, 112), m = p(0, 112);
  const x0 = a[0] - 70, x1 = b[0] + 26;
  g.save();
  const beam = g.createLinearGradient(0, m[1], 0, l.floor);
  beam.addColorStop(0, 'rgba(255,228,140,.5)'); beam.addColorStop(1, 'rgba(255,214,120,.2)');
  g.fillStyle = beam; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(x1, l.floor); g.lineTo(x0, l.floor); g.closePath(); g.fill();
  const glow = g.createRadialGradient(m[0], m[1] + 30, 20, m[0], m[1] + 30, 330);
  glow.addColorStop(0, 'rgba(255,214,120,.34)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(m[0], m[1] + 30, 330, 0, Math.PI * 2); g.fill();
  g.restore();
}
